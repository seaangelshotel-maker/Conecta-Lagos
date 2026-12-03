/**
 * Envio de um item aprovado da fila notif_queue (só admin, via /api/push-send com action "queue-send").
 * O item é reservado com uma trava de tempo (lease): duas chamadas ao mesmo tempo não enviam duas vezes,
 * e se a função morrer no meio, depois que a trava vence o envio é RETOMADO — e quem já recebeu é pulado
 * (a chave do aviso fica no histórico do aparelho). A entrega em si (portão, reserva, FCM) é de ./notifDeliver.
 * Sem créditos, sem cobrança: a patrocinada é bonificação do beta.
 */
import { FieldValue } from 'firebase-admin/firestore';
import type { Firestore } from 'firebase-admin/firestore';
import { adminDb } from './firebaseAdmin.js';
import { safeLink, withRef } from './pushLink.js';
import { enrichAffinity } from './notifBehavior.js';
import { deliver, loadDevices, loadNotifSettings, DeliverError, Sender, fcmSender } from './notifDeliver.js';
import { switchBlock, SWITCH_MESSAGE } from '../services/notifSettings.js';
import { REGION_MUNICIPALITIES } from '../services/regionGeo.js';
import { QueueItem, validateDraft, renderPush, queueNotice } from '../services/notifQueue.js';
import { AutoMeta, SCORE_THRESHOLD, candidateOf, scoreFor } from '../services/notifCandidates.js';
import type { DeviceInfo } from '../services/notifGate.js';

export class QueueError extends Error { constructor(public status: number, msg: string) { super(msg); } }

/** Por quanto tempo uma chamada "dona" do envio. Passou disso sem terminar = considerada morta e o envio pode ser retomado. */
export const LEASE_MS = 5 * 60000;

export const sendQueueItem = async (
  queueId: string, adminUid: string, deps: { db?: Firestore; now?: number; send?: Sender } = {},
) => {
  const db = deps.db ?? adminDb();
  const now = deps.now ?? Date.now();
  const ref = db.collection('notif_queue').doc(queueId);

  // 0) Interruptores de segurança: desligado = recusa com motivo claro, e o item continua aprovado (nada se perde).
  const preSnap = await ref.get();
  if (preSnap.exists) {
    const kind = (preSnap.data() as any).kind;
    const why = switchBlock(await loadNotifSettings(db), kind === 'patrocinada' ? 'promocional' : 'informativo');
    if (why) throw new QueueError(409, SWITCH_MESSAGE[why]);
  }

  // 1) Reserva o envio: só passa uma chamada por vez; trava vencida permite retomar.
  const { item, resumed } = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new QueueError(404, 'Aviso não encontrado na fila.');
    const it = { id: snap.id, ...(snap.data() as Omit<QueueItem, 'id'>) } as QueueItem & { lease?: { until: number }; progress?: { sent: number; failed: number } };
    const auto = (it as any).auto as AutoMeta | undefined;
    if (auto && auto.expiresAt < now) throw new QueueError(409, 'Esta proposta automática venceu (o assunto era do dia). Descarte e gere de novo se ainda fizer sentido.');
    const liveLease = it.status === 'enviando' && (it.lease?.until || 0) > now;
    if (liveLease) throw new QueueError(409, 'Este aviso já está sendo enviado agora. Aguarde terminar.');
    if (it.status !== 'aprovado' && it.status !== 'enviando') throw new QueueError(409, `Este aviso está "${it.status}". Só dá para enviar o que está aprovado.`);
    const errs = validateDraft(it, REGION_MUNICIPALITIES.map(m => m.id));
    if (errs.length) throw new QueueError(422, errs.join(' '));
    tx.update(ref, { status: 'enviando', lease: { by: adminUid, until: now + LEASE_MS } });
    return { item: it, resumed: it.status === 'enviando' };
  });

  const before = item.progress || { sent: 0, failed: 0 };
  try {
    const loaded = await loadDevices(db, item.kind === 'patrocinada' ? undefined : item.audience.topic);
    // Etapa 7: só propostas automáticas usam afinidade, e só se o admin habilitou e a pessoa consentiu.
    const devices = (item as any).auto ? await enrichAffinity(db, loaded, (await loadNotifSettings(db)).behavior, now) : loaded;
    const { title, body } = renderPush(item);
    const link = withRef(safeLink(item.link), item.ref);
    const auto = (item as any).auto as AutoMeta | undefined;
    // Proposta automática só vai a quem passa da nota mínima de relevância (a mesma da simulação).
    const accept = auto ? (d: DeviceInfo) => scoreFor(candidateOf(auto, item), d, now).score >= SCORE_THRESHOLD : undefined;
    const r = await deliver(db, queueNotice(item), { title, body, link, data: { campaignId: item.id, kind: item.kind } }, devices, now, deps.send ?? fcmSender, accept);
    const result = { sent: before.sent + r.sent, failed: r.failed, removed: r.removed, eligible: r.eligible, excluded: r.excluded, at: new Date().toISOString(), ...(resumed ? { resumed: true } : {}) };
    await ref.update({ status: 'enviado', result, sentBy: adminUid, lease: FieldValue.delete(), progress: FieldValue.delete() });
    return result;
  } catch (e: any) {
    // Volta para aprovado guardando o que já saiu; tentar de novo é seguro (quem recebeu é pulado).
    const p = e instanceof DeliverError ? e.partial : null;
    await ref.update({ status: 'aprovado', lease: FieldValue.delete(), progress: { sent: before.sent + (p?.sent || 0), failed: p?.failed || 0 } }).catch(() => undefined);
    throw e;
  }
};
