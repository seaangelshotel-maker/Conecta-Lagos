/**
 * Envio de um item aprovado da fila notif_queue (só admin, via /api/push-send com action "queue-send").
 * Garante envio único (aprovado → enviando em transação), aplica as regras por aparelho
 * (consentimento, cidade, tema, silêncio, limites) e grava o resultado real.
 * Sem créditos, sem cobrança: a patrocinada é bonificação do beta.
 */
import { getMessaging } from 'firebase-admin/messaging';
import { adminDb } from './firebaseAdmin.js';
import { safeLink, withRef } from './pushLink.js';
import { REGION_MUNICIPALITIES } from '../services/regionGeo.js';
import {
  QueueItem, DeviceInfo, validateDraft, renderPush, excludeReason, afterSend, ExcludeReason,
} from '../services/notifQueue.js';

const DEAD = ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token', 'messaging/invalid-argument'];

export class QueueError extends Error { constructor(public status: number, msg: string) { super(msg); } }

export const sendQueueItem = async (queueId: string, adminUid: string) => {
  const db = adminDb();
  const ref = db.collection('notif_queue').doc(queueId);
  const now = Date.now();

  // 1) Reserva o envio: só passa uma vez.
  const item = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new QueueError(404, 'Aviso não encontrado na fila.');
    const it = { id: snap.id, ...(snap.data() as Omit<QueueItem, 'id'>) } as QueueItem;
    if (it.status !== 'aprovado') throw new QueueError(409, `Este aviso está "${it.status}". Só dá para enviar o que está aprovado.`);
    const errs = validateDraft(it, REGION_MUNICIPALITIES.map(m => m.id));
    if (errs.length) throw new QueueError(422, errs.join(' '));
    tx.update(ref, { status: 'enviando' });
    return it;
  });

  let sent = 0, failed = 0, eligible = 0; const dead: string[] = []; const excluded: Partial<Record<ExcludeReason, number>> = {};
  try {
    const snap = await db.collection('push_tokens').get();
    const devices = snap.docs.map(d => ({ id: d.id, ...(d.data() as object) }) as DeviceInfo);
    const targets: DeviceInfo[] = [];
    for (const d of devices) {
      const r = excludeReason(item, d, now);
      if (r) excluded[r] = (excluded[r] || 0) + 1; else targets.push(d);
    }
    eligible = targets.length;
    const { title, body } = renderPush(item);
    const link = withRef(safeLink(item.link), item.ref);
    const okIds: DeviceInfo[] = [];
    for (let i = 0; i < targets.length; i += 500) {
      const chunk = targets.slice(i, i + 500);
      const r = await getMessaging().sendEachForMulticast({
        tokens: chunk.map(c => c.id),
        notification: { title, body },
        data: { link, title, body, campaignId: item.id, kind: item.kind },
        webpush: { fcmOptions: { link }, notification: { icon: '/icons/icon-192.png', badge: '/icons/icon-192.png' } },
        android: { priority: 'high', notification: { clickAction: 'FCM_PLUGIN_ACTIVITY' } },
        apns: { payload: { aps: { sound: 'default' } } },
      });
      sent += r.successCount; failed += r.failureCount;
      r.responses.forEach((x, k) => {
        if (x.success) okIds.push(chunk[k]);
        else if (x.error && DEAD.includes(x.error.code)) dead.push(chunk[k].id);
      });
    }
    // Contadores do aparelho (servidor) e limpeza de aparelhos mortos.
    for (let i = 0; i < okIds.length; i += 400) {
      const b = db.batch();
      okIds.slice(i, i + 400).forEach(d => b.set(db.collection('push_tokens').doc(d.id), afterSend(d, item.kind, now), { merge: true }));
      await b.commit();
    }
    await Promise.all(dead.map(t => db.collection('push_tokens').doc(t).delete().catch(() => undefined)));
    const result = { sent, failed, removed: dead.length, eligible, excluded, at: new Date().toISOString() };
    await ref.update({ status: 'enviado', result, sentBy: adminUid });
    return result;
  } catch (e) {
    // Se nada saiu, volta para aprovado (dá para tentar de novo). Se algo saiu, fecha como enviado parcial para não duplicar.
    if (sent === 0) await ref.update({ status: 'aprovado' }).catch(() => undefined);
    else await ref.update({ status: 'enviado', result: { sent, failed, removed: dead.length, eligible, excluded, at: new Date().toISOString(), partial: true }, sentBy: adminUid }).catch(() => undefined);
    throw e;
  }
};
