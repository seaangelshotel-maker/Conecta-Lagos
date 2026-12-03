/**
 * Envio de notificações push pelo admin (Firebase Cloud Messaging via Firebase Admin).
 * Exige FIREBASE_SERVICE_ACCOUNT na Vercel. Remove tokens que deixaram de existir.
 */
import { getMessaging } from 'firebase-admin/messaging';
import { adminDb, getAdminApp, isAdminToken, verifyRequestUser } from './firebaseAdmin.js';
import { Req, Res, sendJson, readJsonBody, methodNotAllowed } from './http.js';
import { safeLink, withRef } from './pushLink.js';
import { addBroadcastToInbox } from './inbox.js';
import { sendQueueItem, QueueError } from './notifQueue.js';
import { MAX_PUSH_PER_DAY, limitReached, startOfDayBRT } from './pushLimit.js';

const TOPICS = ['cupons', 'materias', 'eventos', 'ajuda', 'todos'];
const DEAD = ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token', 'messaging/invalid-argument'];

export const pushConfigured = () => !!process.env.FIREBASE_SERVICE_ACCOUNT;

export const handlePushSend = async (req: Req, res: Res) => {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  const token = await verifyRequestUser(req.headers.authorization);
  if (!token || !(await isAdminToken(token).catch(() => false))) return sendJson(res, 403, { error: 'Apenas o administrador pode enviar notificações.' });
  if (!pushConfigured()) return sendJson(res, 503, { error: 'Envio ainda não configurado: falta a variável FIREBASE_SERVICE_ACCOUNT na Vercel.' });

  const body = await readJsonBody<{ title?: string; body?: string; link?: string; topic?: string; dryRun?: boolean; force?: boolean; action?: string; queueId?: string }>(req).catch(() => ({} as any));
  if (body.action === 'queue-send') {
    try {
      return sendJson(res, 200, await sendQueueItem(String(body.queueId || ''), token.uid));
    } catch (e: any) {
      if (e instanceof QueueError) return sendJson(res, e.status, { error: e.message });
      console.error('[queue-send] falha:', String(e?.code || ''), String(e?.message || e).slice(0, 300));
      return sendJson(res, 500, { error: 'Falha ao enviar o aviso da fila. Confira o resultado no painel e as credenciais do Firebase.' });
    }
  }
  const title = String(body.title || '').trim().slice(0, 80);
  const text = String(body.body || '').trim().slice(0, 240);
  const topic = TOPICS.includes(String(body.topic)) ? String(body.topic) : 'todos';
  if (!title || !text) return sendJson(res, 400, { error: 'Título e texto são obrigatórios.' });
  const link = safeLink(body.link);

  try {
    getAdminApp();
    const db = adminDb();
    const campaignDoc = db.collection('push_campaigns').doc();
    const trackedLink = withRef(link, `n_${campaignDoc.id}`);
    const q = topic === 'todos' ? db.collection('push_tokens') : db.collection('push_tokens').where('topics', 'array-contains', topic);
    const snap = await q.get();
    const tokens = snap.docs.map(d => d.id);
    const sentToday = (await db.collection('push_campaigns').where('at', '>=', startOfDayBRT()).get()).size;
    if (body.dryRun) return sendJson(res, 200, { recipients: tokens.length, sentToday, limit: MAX_PUSH_PER_DAY });
    if (limitReached(sentToday) && !body.force) {
      return sendJson(res, 429, { error: `Limite de ${MAX_PUSH_PER_DAY} avisos por dia atingido (para ninguém desinstalar o app por excesso). Se for urgente, envie de novo e confirme o envio extra.`, limitReached: true, sentToday, limit: MAX_PUSH_PER_DAY });
    }
    if (!tokens.length) return sendJson(res, 200, { recipients: 0, sent: 0, failed: 0, removed: 0 });

    let sent = 0, failed = 0; const dead: string[] = [];
    for (let i = 0; i < tokens.length; i += 500) {
      const chunk = tokens.slice(i, i + 500);
      const r = await getMessaging().sendEachForMulticast({
        tokens: chunk,
        notification: { title, body: text },
        data: { link: trackedLink, title, body: text, campaignId: campaignDoc.id },
        webpush: { fcmOptions: { link: trackedLink }, notification: { icon: '/icons/icon-192.png', badge: '/icons/icon-192.png' } },
        android: { priority: 'high', notification: { clickAction: 'FCM_PLUGIN_ACTIVITY' } },
        apns: { payload: { aps: { sound: 'default' } } },
      });
      sent += r.successCount; failed += r.failureCount;
      r.responses.forEach((x, k) => { if (!x.success && x.error && DEAD.includes(x.error.code)) dead.push(chunk[k]); });
    }
    await Promise.all(dead.map(t => db.collection('push_tokens').doc(t).delete().catch(() => undefined)));
    const at = new Date().toISOString();
    await campaignDoc.set({ title, body: text, link, ref: `n_${campaignDoc.id}`, topic, sent, failed, removed: dead.length, by: token.uid, at });
    // Cópia para o sininho do app; se falhar, o envio já foi feito e segue valendo.
    await addBroadcastToInbox(db, { title, body: text, link: trackedLink, at }).catch(e => console.error('[push-send] sininho:', String(e?.message || e).slice(0, 200)));
    return sendJson(res, 200, { recipients: tokens.length, sent, failed, removed: dead.length });
  } catch (e: any) {
    const code = String(e?.code || e?.errorInfo?.code || 'desconhecido');
    console.error('[push-send] falha:', code, String(e?.message || e).slice(0, 300));
    return sendJson(res, 500, { error: `Falha ao enviar (${code}). Confira as credenciais do Firebase na Vercel.` });
  }
};
