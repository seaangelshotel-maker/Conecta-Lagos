/**
 * Entrega única de notificações: TODO caminho de envio (lembretes, aviso manual, fila) passa por aqui.
 *
 * Ordem segura:
 *  1. portão (services/notifGate) escolhe quem pode receber;
 *  2. RESERVA dentro de uma transação por lote: relê o aparelho, confere o portão de novo e grava o envio no histórico dele
 *     (por isso dois envios ao mesmo tempo nunca passam do teto, e uma repetição da rotina encontra a chave e pula);
 *  3. só então manda pelo FCM;
 *  4. falha que não é aparelho morto devolve a vaga (desfaz a reserva); aparelho morto é apagado.
 * Se a função morrer entre a reserva e o envio, o aviso daquele aparelho não sai (nunca duplica); a rotina seguinte segue.
 */
import { getMessaging } from 'firebase-admin/messaging';
import type { Firestore } from 'firebase-admin/firestore';
import {
  DeviceInfo, GateNotice, ExcludeReason, selectTargets, gateReason, afterSend, undoSend,
} from '../services/notifGate.js';
import { NotifSettings, sanitizeSettings, switchBlock, SwitchBlock } from '../services/notifSettings.js';

export const DEAD = ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token', 'messaging/invalid-argument'];
const TX_CHUNK = 200;
const FCM_CHUNK = 500;

export interface Outgoing { title: string; body: string; link: string; data?: Record<string, string> }
export interface SendResponse { success: boolean; error?: { code?: string } }
export type Sender = (tokens: string[], m: Outgoing) => Promise<{ responses: SendResponse[] }>;

export const fcmSender: Sender = (tokens, m) => getMessaging().sendEachForMulticast({
  tokens,
  notification: { title: m.title, body: m.body },
  data: { link: m.link, title: m.title, body: m.body, ...(m.data || {}) },
  webpush: { fcmOptions: { link: m.link }, notification: { icon: '/icons/icon-192.png', badge: '/icons/icon-192.png' } },
  android: { priority: 'high', notification: { clickAction: 'FCM_PLUGIN_ACTIVITY' } },
  apns: { payload: { aps: { sound: 'default' } } },
});

export interface DeliverResult {
  total: number; eligible: number; reserved: number; sent: number; failed: number; removed: number;
  excluded: Partial<Record<ExcludeReason, number>>;
  /** Se um interruptor de segurança barrou o envio inteiro. */
  blocked?: SwitchBlock;
}

/** Erro no meio da entrega, com o que já tinha saído (para registrar e retomar sem duplicar). */
export class DeliverError extends Error { constructor(msg: string, public partial: DeliverResult) { super(msg); } }

const bump = (o: Partial<Record<ExcludeReason, number>>, k: ExcludeReason) => { o[k] = (o[k] || 0) + 1; };
const entry = (n: GateNotice) => ({ kind: n.kind, cls: n.cls, key: n.key, subject: n.subject, title: n.title });

/** Lê os aparelhos (documentos de push_tokens). `topic` filtra na leitura para gastar menos. */
export const loadDevices = async (db: Firestore, topic?: string): Promise<DeviceInfo[]> => {
  const col = db.collection('push_tokens');
  const snap = await (topic && topic !== 'todos' ? col.where('topics', 'array-contains', topic) : col).get();
  return snap.docs.map(d => ({ id: d.id, ...(d.data() as object) }) as DeviceInfo);
};

const reserve = async (db: Firestore, n: GateNotice, chunk: DeviceInfo[], now: number) => {
  const col = db.collection('push_tokens');
  return db.runTransaction(async (tx) => {
    const refs = chunk.map(d => col.doc(d.id));
    const snaps = await tx.getAll(...refs);
    const ok: DeviceInfo[] = []; const excluded: Partial<Record<ExcludeReason, number>> = {};
    snaps.forEach((s, i) => {
      if (!s.exists) return;
      const fresh = { id: chunk[i].id, ...(s.data() as object) } as DeviceInfo;
      const r = gateReason(n, fresh, now);
      if (r) { bump(excluded, r); return; }
      tx.set(refs[i], afterSend(fresh, entry(n), now), { merge: true });
      ok.push(fresh);
    });
    return { ok, excluded };
  });
};

const release = async (db: Firestore, key: string, ids: string[]) => {
  const col = db.collection('push_tokens');
  for (let i = 0; i < ids.length; i += TX_CHUNK) {
    const part = ids.slice(i, i + TX_CHUNK);
    await db.runTransaction(async (tx) => {
      const refs = part.map(id => col.doc(id));
      const snaps = await tx.getAll(...refs);
      snaps.forEach((s, k) => { if (s.exists) tx.set(refs[k], undoSend({ id: part[k], ...(s.data() as object) } as DeviceInfo, key), { merge: true }); });
    }).catch(e => console.error('[deliver] devolver vaga falhou:', String(e?.message || e).slice(0, 160)));
  }
};

/** Quantos receberiam agora, sem reservar nem enviar. */
export const preview = (n: GateNotice, devices: DeviceInfo[], now: number = Date.now()) => selectTargets(n, devices, now);

export const deliver = async (
  db: Firestore, n: GateNotice, msg: Outgoing, devices: DeviceInfo[], now: number = Date.now(), send: Sender = fcmSender, accept?: (d: DeviceInfo) => boolean,
): Promise<DeliverResult> => {
  // Rede de segurança: mesmo que quem chamou esqueça de checar, interruptor desligado = nada sai.
  const blocked = switchBlock(await loadNotifSettings(db), n.cls);
  if (blocked) return { total: devices.length, eligible: 0, reserved: 0, sent: 0, failed: 0, removed: 0, excluded: {}, blocked };
  const sel = selectTargets(n, devices, now);
  // `accept` = filtro extra de quem chama (ex.: nota de relevância mínima). Roda DEPOIS do portão, para que a cota por conta
  // continue vendo todos os aparelhos da pessoa.
  const targets = accept ? sel.targets.filter(accept) : sel.targets;
  const out: DeliverResult = { total: sel.total, eligible: targets.length, reserved: 0, sent: 0, failed: 0, removed: 0, excluded: { ...sel.excluded } };
  if (targets.length < sel.targets.length) (out.excluded as Record<string, number>).nota_baixa = sel.targets.length - targets.length;

  const reserved: DeviceInfo[] = [];
  for (let i = 0; i < targets.length; i += TX_CHUNK) {
    const r = await reserve(db, n, targets.slice(i, i + TX_CHUNK), now);
    reserved.push(...r.ok);
    for (const [k, v] of Object.entries(r.excluded)) out.excluded[k as ExcludeReason] = (out.excluded[k as ExcludeReason] || 0) + (v as number);
  }
  out.reserved = reserved.length;

  let done = 0;
  try {
    for (let i = 0; i < reserved.length; i += FCM_CHUNK) {
      const chunk = reserved.slice(i, i + FCM_CHUNK);
      const r = await send(chunk.map(c => c.id), msg);
      const back: string[] = []; const dead: string[] = [];
      r.responses.forEach((x, k) => {
        if (x.success) out.sent++;
        else if (x.error?.code && DEAD.includes(x.error.code)) dead.push(chunk[k].id);
        else { out.failed++; back.push(chunk[k].id); }
      });
      done = i + chunk.length;
      if (back.length) await release(db, n.key, back);
      await Promise.all(dead.map(t => db.collection('push_tokens').doc(t).delete().catch(() => undefined)));
      out.removed += dead.length;
    }
  } catch (e: any) {
    await release(db, n.key, reserved.slice(done).map(d => d.id));
    throw new DeliverError(String(e?.message || e).slice(0, 200), out);
  }
  return out;
};

/** Interruptores de segurança (settings/notif). Se a leitura falhar, o erro sobe e nada é enviado (mais seguro que enviar sem saber). */
export const loadNotifSettings = async (db: Firestore): Promise<NotifSettings> => {
  const s = await db.collection('settings').doc('notif').get();
  return sanitizeSettings(s.exists ? s.data() : undefined);
};
