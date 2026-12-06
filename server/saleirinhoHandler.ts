/** Rotas do Saleirinho dentro do roteador /api/email (ver emailHandler). */
import { adminDb } from './firebaseAdmin.js';
import { clientInfo } from './access.js';
import { methodNotAllowed, readJsonBody, sendJson, type Req, type Res } from './http.js';
import { siteUrl } from './mail.js';
import { adminOverview, answer, loadConfig, keyStatus, resetCache, sanitizeConfig, saveKey, testConnection, type Fetch } from './saleirinho.js';

const realFetch: Fetch = (url, init) => fetch(url, init) as any;

/** Público: o botão só aparece se o Saleirinho estiver ligado e com chave. */
export async function handleSaleirinhoStatus(_req: Req, res: Res) {
  try {
    const db = adminDb();
    const cfg = await loadConfig(db);
    res.setHeader('Cache-Control', 'public, max-age=15');
    return sendJson(res, 200, { enabled: cfg.enabled });
  } catch {
    // Firestore fora do ar (ex.: cota): não esconder o Saleirinho; a conversa responde com aviso amigável.
    res.setHeader('Cache-Control', 'no-store');
    return sendJson(res, 200, { enabled: true, degraded: true });
  }
}

/** Público: conversa do usuário final. */
export async function handleSaleirinhoChat(req: Req, res: Res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  const body = await readJsonBody<any>(req).catch(() => ({}));
  const out = await answer(adminDb(), { question: body.question, history: body.history, loc: body.loc, ip: clientInfo(req).ip, source: 'app', site: siteUrl() }, { fetch: realFetch });
  res.setHeader('Cache-Control', 'no-store');
  return sendJson(res, out.status, out.ok ? { reply: out.reply, cards: out.cards, more: out.more } : { error: out.error });
}

/** Só admin (o roteador já conferiu o login e o papel). */
export async function handleSaleirinhoAdmin(req: Req, res: Res, adminUid: string) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  const db = adminDb();
  const body = await readJsonBody<any>(req).catch(() => ({}));
  const op = String(body.op || '');
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (op === 'overview') return sendJson(res, 200, await adminOverview(db));
    if (op === 'save-config') {
      const cfg = { ...sanitizeConfig(body.config), updatedAt: new Date().toISOString(), updatedBy: adminUid };
      await db.collection('saleirinho_config').doc('main').set(cfg);
      resetCache();
      return sendJson(res, 200, { ok: true, config: cfg });
    }
    if (op === 'save-key') { await saveKey(db, String(body.key || ''), adminUid); return sendJson(res, 200, { ok: true, key: await keyStatus(db) }); }
    if (op === 'test') return sendJson(res, 200, await testConnection(db, { fetch: realFetch }, typeof body.model === 'string' ? body.model : undefined));
    if (op === 'chat') {
      const out = await answer(db, { question: body.question, history: body.history, loc: body.loc, ip: 'admin', source: 'admin', site: siteUrl() }, { fetch: realFetch });
      return sendJson(res, out.ok ? 200 : out.status, out);
    }
    if (op === 'refresh-data') { resetCache(); return sendJson(res, 200, { ok: true }); }
    return sendJson(res, 400, { error: 'Operação desconhecida.' });
  } catch (e: any) { return sendJson(res, 400, { error: String(e?.message || e).slice(0, 200) }); }
}
