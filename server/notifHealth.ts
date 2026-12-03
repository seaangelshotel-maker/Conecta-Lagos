/**
 * Higiene diária da base de aparelhos (Etapa 6): pausa por cansaço e limpeza de aparelhos parados.
 * Roda no máximo uma vez por dia (o relógio chama; marcar o dia no registro impede repetir). Regras em services/notifHealth.
 * Lê todos os aparelhos e as aberturas dos últimos dias; só escreve em quem muda de estado.
 */
import { createHash } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { DeviceInfo } from '../services/notifGate.js';
import { FATIGUE_WINDOW_DAYS, fatigueVerdict, isInactive } from '../services/notifHealth.js';
import { dateBRT } from '../services/reminderRules.js';

/** Igual ao do app (services/notifOpens.deviceKeyOf): 16 primeiros hex do SHA-256 do token. */
export const deviceKeyOf = (token: string) => createHash('sha256').update(token).digest('hex').slice(0, 16);

export interface HygieneLog { id: string; kind: 'higiene'; at: string; day: string; devices: number; fatigued: number; cleaned: number; opensRead: number; ms: number }

export const runHygiene = async (db: Firestore, now: number = Date.now()): Promise<HygieneLog | null> => {
  const t0 = Date.now();
  const day = dateBRT(now);
  const logRef = db.collection('notif_runs').doc(`hyg_${day}`);
  if ((await logRef.get()).exists) return null; // já rodou hoje

  const since = new Date(now - FATIGUE_WINDOW_DAYS * 86400000).toISOString();
  const [tk, op] = await Promise.all([
    db.collection('push_tokens').get(),
    db.collection('notif_opens').where('at', '>=', since).get(),
  ]);
  const opens = new Map<string, number[]>();
  op.docs.forEach(d => { const x = d.data() as any; const t = Date.parse(x.at); if (x.deviceKey && !Number.isNaN(t)) opens.set(x.deviceKey, [...(opens.get(x.deviceKey) || []), t]); });

  let fatigued = 0, cleaned = 0;
  for (const doc of tk.docs) {
    const d = { id: doc.id, ...(doc.data() as object) } as DeviceInfo & { updatedAt?: string; token?: string };
    try {
      if (isInactive(d, now)) { await db.collection('push_tokens').doc(doc.id).delete(); cleaned++; continue; }
      const until = fatigueVerdict(d, opens.get(deviceKeyOf(doc.id)) || [], now);
      if (until) { await db.collection('push_tokens').doc(doc.id).set({ fatigueUntil: until }, { merge: true }); fatigued++; }
    } catch (e: any) { console.error('[higiene] aparelho falhou:', String(e?.message || e).slice(0, 120)); }
  }
  const log: HygieneLog = { id: `hyg_${day}`, kind: 'higiene', at: new Date(now).toISOString(), day, devices: tk.size, fatigued, cleaned, opensRead: op.size, ms: Date.now() - t0 };
  await logRef.set(log);
  return log;
};
