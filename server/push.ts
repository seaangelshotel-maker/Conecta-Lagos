/**
 * Envio de notificações push pelo admin (Firebase Cloud Messaging via Firebase Admin).
 * Exige FIREBASE_SERVICE_ACCOUNT na Vercel. Remove tokens que deixaram de existir.
 */
import { adminDb, getAdminApp, isAdminToken, verifyRequestUser } from './firebaseAdmin.js';
import { Req, Res, sendJson, readJsonBody, methodNotAllowed } from './http.js';
import { safeLink, withRef } from './pushLink.js';
import { addBroadcastToInbox } from './inbox.js';
import { sendQueueItem, QueueError } from './notifQueue.js';
import { MAX_PUSH_PER_DAY, limitReached, startOfDayBRT } from './pushLimit.js';
import { deliver, loadDevices, loadNotifSettings, preview, DeliverError } from './notifDeliver.js';
import { switchBlock, SWITCH_MESSAGE } from '../services/notifSettings.js';
import { GateNotice, subjectFromLink } from '../services/notifGate.js';
import { simulateAuto, runAuto } from './notifAuto.js';

const TOPICS = ['cupons', 'materias', 'eventos', 'ajuda', 'todos'];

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
  if (body.action === 'auto-simulate') {
    // Simulação da automação orgânica: só leitura. Não envia, não reserva e não grava nada.
    try {
      getAdminApp();
      return sendJson(res, 200, await simulateAuto(adminDb()));
    } catch (e: any) {
      console.error('[auto-simulate] falha:', String(e?.code || ''), String(e?.message || e).slice(0, 300));
      return sendJson(res, 500, { error: 'Não consegui simular agora. Confira as credenciais do Firebase na Vercel.' });
    }
  }
  if (body.action === 'auto-run') {
    // Rodada manual da automação em modo REVISAR: só coloca propostas na fila (aguardando). Não envia.
    try {
      getAdminApp();
      return sendJson(res, 200, await runAuto(adminDb(), { trigger: 'manual', by: token.uid }));
    } catch (e: any) {
      console.error('[auto-run] falha:', String(e?.code || ''), String(e?.message || e).slice(0, 300));
      return sendJson(res, 500, { error: 'Não consegui gerar as propostas agora. Confira as credenciais do Firebase na Vercel.' });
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
    // Aviso manual passa pelo mesmo portão de frequência de todos os envios. "force" = urgente (essencial):
    // não tem cota de informativos, mas continua valendo o teto de 2 por aparelho por dia e o horário de silêncio.
    const notice: GateNotice = { cls: body.force ? 'essencial' : 'informativo', kind: 'manual', key: `m:${campaignDoc.id}`, subject: subjectFromLink(link), title, topic };
    const why = switchBlock(await loadNotifSettings(db), notice.cls);
    if (why && !body.dryRun) return sendJson(res, 409, { error: SWITCH_MESSAGE[why] });
    const devices = await loadDevices(db, topic);
    const sentToday = (await db.collection('push_campaigns').where('at', '>=', startOfDayBRT()).get()).size;
    if (body.dryRun) { const p = preview(notice, devices); return sendJson(res, 200, { total: p.total, recipients: p.targets.length, excluded: p.excluded, sentToday, limit: MAX_PUSH_PER_DAY }); }
    if (limitReached(sentToday) && !body.force) {
      return sendJson(res, 429, { error: `Hoje já foram ${MAX_PUSH_PER_DAY} campanhas (para ninguém desinstalar o app por excesso). Se for urgente, envie de novo e confirme como urgente.`, limitReached: true, sentToday, limit: MAX_PUSH_PER_DAY });
    }
    if (!devices.length) return sendJson(res, 200, { total: 0, recipients: 0, sent: 0, failed: 0, removed: 0 });

    let r;
    try { r = await deliver(db, notice, { title, body: text, link: trackedLink, data: { campaignId: campaignDoc.id } }, devices); }
    catch (e) { if (e instanceof DeliverError && e.partial.sent > 0) r = e.partial; else throw e; }
    const at = new Date().toISOString();
    if (r.sent > 0) {
      await campaignDoc.set({ title, body: text, link, ref: `n_${campaignDoc.id}`, topic, sent: r.sent, failed: r.failed, removed: r.removed, excluded: r.excluded, by: token.uid, at });
      // Cópia para o sininho do app; se falhar, o envio já foi feito e segue valendo.
      await addBroadcastToInbox(db, { title, body: text, link: trackedLink, at }).catch(e => console.error('[push-send] sininho:', String(e?.message || e).slice(0, 200)));
    }
    return sendJson(res, 200, { total: r.total, recipients: r.eligible, sent: r.sent, failed: r.failed, removed: r.removed, excluded: r.excluded });
  } catch (e: any) {
    const code = String(e?.code || e?.errorInfo?.code || 'desconhecido');
    console.error('[push-send] falha:', code, String(e?.message || e).slice(0, 300));
    return sendJson(res, 500, { error: `Falha ao enviar (${code}). Confira as credenciais do Firebase na Vercel.` });
  }
};
