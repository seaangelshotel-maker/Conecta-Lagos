/** Registro de erros do servidor (aparece em Admin → Logs do servidor). Nunca derruba quem chamou. */
import type { Firestore } from 'firebase-admin/firestore';

export interface ServerLogRow { at: string; scope: string; message: string; detail?: string; ms?: number }

const COL = 'server_logs';
const MAX_MEM = 100;
const mem: ServerLogRow[] = [];

const clip = (s: unknown, n: number) => String(s ?? '').slice(0, n);

export const logServerError = async (db: Firestore | null, scope: string, err: unknown, extra?: { detail?: string; ms?: number }) => {
  const e: any = err;
  const row: ServerLogRow = {
    at: new Date().toISOString(),
    scope: clip(scope, 60),
    message: clip(e?.message || e, 300),
    ...(extra?.detail || e?.code ? { detail: clip([e?.code, extra?.detail].filter(Boolean).join(' · '), 300) } : {}),
    ...(typeof extra?.ms === 'number' ? { ms: extra.ms } : {}),
  };
  mem.unshift(row); if (mem.length > MAX_MEM) mem.length = MAX_MEM;
  console.error(`[${row.scope}]`, row.message, row.detail || '');
  if (!db) return;
  try { await db.collection(COL).add(row); } catch { /* se o Firestore é o problema, fica só na memória */ }
};

export const listServerLogs = async (db: Firestore, limit = 100) => {
  let rows: ServerLogRow[] = []; let dbError = '';
  try {
    const snap = await db.collection(COL).orderBy('at', 'desc').limit(limit).get();
    rows = snap.docs.map(d => ({ id: d.id, ...(d.data() as any) }));
  } catch (e: any) { dbError = clip(e?.message || e, 200); }
  return { rows, memory: mem.slice(0, 30), dbError };
};

export const clearServerLogs = async (db: Firestore) => {
  mem.length = 0;
  let n = 0;
  for (;;) {
    const snap = await db.collection(COL).limit(300).get();
    if (snap.empty) break;
    const b = db.batch(); snap.docs.forEach(d => b.delete(d.ref)); await b.commit(); n += snap.size;
    if (snap.size < 300) break;
  }
  return n;
};
