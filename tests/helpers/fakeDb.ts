/** Firestore de mentira para testar o envio: coleções em memória, consultas simples e transações em fila (uma por vez). */
import { FieldValue } from 'firebase-admin/firestore';

const isDelete = (v: any) => v && typeof v === 'object' && typeof v.isEqual === 'function' && (() => { try { return v.isEqual(FieldValue.delete()); } catch { return false; } })();
const apply = (old: any, v: any, merge: boolean) => {
  const base = merge ? { ...(old || {}) } : {};
  for (const [k, x] of Object.entries(v)) { if (isDelete(x)) delete base[k]; else base[k] = JSON.parse(JSON.stringify(x)); }
  return base;
};

export const makeFakeDb = (seed: Record<string, Record<string, any>> = {}) => {
  const data: Record<string, Record<string, any>> = JSON.parse(JSON.stringify(seed));
  const store = (n: string) => (data[n] = data[n] || {});
  let auto = 0;
  const snap = (n: string, id: string) => ({ exists: id in store(n), id, data: () => (id in store(n) ? JSON.parse(JSON.stringify(store(n)[id])) : undefined) });
  const ref = (n: string, id: string): any => ({
    id, col: n,
    get: async () => snap(n, id),
    set: async (v: any, o?: { merge?: boolean }) => { store(n)[id] = apply(store(n)[id], v, !!o?.merge); },
    update: async (v: any) => { if (!(id in store(n))) throw new Error('not-found'); store(n)[id] = apply(store(n)[id], v, true); },
    delete: async () => { delete store(n)[id]; },
  });
  const query = (n: string, filters: Array<[string, string, any]>): any => ({
    where: (f: string, op: string, v: any) => query(n, [...filters, [f, op, v]]),
    get: async () => {
      const docs = Object.keys(store(n)).filter(id => filters.every(([f, op, v]) => {
        const x = store(n)[id][f];
        return op === '==' ? x === v : op === 'array-contains' ? Array.isArray(x) && x.includes(v) : op === '>=' ? x >= v : op === '<' ? x < v : false;
      })).map(id => snap(n, id));
      return { empty: !docs.length, size: docs.length, docs };
    },
  });
  let chain: Promise<any> = Promise.resolve();
  const db: any = {
    collection: (n: string) => ({ ...query(n, []), doc: (id?: string) => ref(n, id || `auto${++auto}`), add: async (v: any) => { const id = `auto${++auto}`; await ref(n, id).set(v); return ref(n, id); } }),
    runTransaction: (fn: (tx: any) => Promise<any>) => {
      const run = async () => {
        const writes: Array<() => Promise<void>> = [];
        const tx = {
          get: async (r: any) => r.get(),
          getAll: async (...rs: any[]) => Promise.all(rs.map(r => r.get())),
          set: (r: any, v: any, o?: any) => { writes.push(() => r.set(v, o)); },
          update: (r: any, v: any) => { writes.push(() => r.update(v)); },
        };
        const out = await fn(tx);
        for (const w of writes) await w();
        return out;
      };
      const p = chain.then(run, run);
      chain = p.catch(() => undefined);
      return p;
    },
  };
  return { db, data };
};
