import type { Req, Res } from './http.js';
import { sendJson, readJsonBody } from './http.js';
import { adminDb } from './firebaseAdmin.js';
import { timingSafeEqual } from 'crypto';
import { validateEvent, todayISO, eventMissing } from '../services/eventRules.js';

/**
 * Ponte Execute Studio -> Lagos GO.
 * (Roteada por /api/email?action=studio-import e ?action=studio-status: a Vercel gratuita limita 12 funções.)
 *
 * Protegida por STUDIO_TOKEN (Vercel). Regras:
 * - Matéria do guia entra em blog_posts (kind 'guia') como RASCUNHO; se vier com scheduledFor (AAAA-MM-DD) fica AGENDADA
 *   (continua rascunho para o público e é publicada sozinha na data pela rotina diária).
 * - Evento entra em events como PENDENTE; com scheduledFor fica AGENDADO e é aprovado sozinho na data.
 * - Exige 3+ fontes conferidas, ao menos 1 oficial no evento.
 * - Nunca altera o que já está publicado: correção de publicado é feita no painel.
 * - studio-status devolve a situação atual de cada id (rascunho, publicada, pendente...).
 */
const same = (a: string, b: string) => {
    const x = Buffer.from(a), y = Buffer.from(b);
    return x.length === y.length && timingSafeEqual(x, y);
};

const goodSources = (s: unknown): string[] =>
    Array.isArray(s) ? s.filter((x): x is string => typeof x === 'string' && x.trim().length > 8).map(x => x.trim()).slice(0, 20) : [];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Data de publicação agendada válida (AAAA-MM-DD) ou ''. */
export const scheduleDay = (v: unknown): string => (typeof v === 'string' && DAY.test(v) && !Number.isNaN(Date.parse(v)) ? v : '');
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Hora de publicação agendada válida (HH:MM) ou ''. */
export const scheduleTime = (v: unknown): string => (typeof v === 'string' && HM.test(v) ? v : '');
/** Hora atual no Brasil (HH:MM). */
export const nowHM = (): string => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).replace(/^24/, '00');
const OFFICIAL = /oficial|prefeitura|\.gov\.br|organizador|organização/i;

export const validateStudioArticle = (a: any): string | null => {
    if (!a || typeof a !== 'object') return 'Matéria inválida.';
    if (!/^guia_[a-z0-9-]{3,80}$/.test(String(a.id || ''))) return 'id inválido (use guia_<slug>).';
    if (!String(a.title || '').trim() || !String(a.content || '').trim()) return `"${a.title || a.id}": faltam título ou texto.`;
    if (goodSources(a.sources).length < 3) return `"${a.title}": menos de 3 fontes conferidas.`;
    if (/\[CONFIRMAR\]/i.test(`${a.title} ${a.content} ${a.excerpt || ''}`)) return `"${a.title}": ainda tem [CONFIRMAR] no texto.`;
    if (a.imageUrl && !/^https:\/\//.test(String(a.imageUrl))) return `"${a.title}": a foto de capa precisa ser um link https.`;
    return null;
};

export const validateStudioEvent = (e: any, today = todayISO()): string | null => {
    if (!e || typeof e !== 'object') return 'Evento inválido.';
    if (!/^studio_[a-z0-9-]{3,90}$/.test(String(e.id || ''))) return 'id de evento inválido (use studio_<slug>).';
    const errs = validateEvent({
        title: e.title, description: e.description, category: e.category, startDate: e.startDate, endDate: e.endDate,
        startTime: e.startTime, endTime: e.endTime, cityId: e.cityId, locationName: e.locationName, address: e.address,
        infoUrl: e.infoUrl, ticketUrl: e.ticketUrl, priceText: e.priceText, isFree: e.isFree,
    }, today, false);
    const first = Object.values(errs)[0];
    if (first) return `"${e.title || e.id}": ${first}`;
    const src = goodSources(e.sources);
    if (src.length < 3) return `"${e.title}": menos de 3 fontes conferidas.`;
    if (!src.some(s => OFFICIAL.test(s))) return `"${e.title}": falta uma fonte oficial (prefeitura, organizador ou perfil oficial).`;
    if (!e.startTime && !e.detailsTentative) return `"${e.title}": sem horário. Informe o horário ou marque "sem horário divulgado".`;
    if (/\[CONFIRMAR\]/i.test(`${e.title} ${e.description || ''} ${e.locationName || ''} ${e.priceText || ''}`)) return `"${e.title}": ainda tem [CONFIRMAR].`;
    return null;
};

const auth = (req: Req, res: Res): boolean => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return false; }
    if (req.method !== 'POST') { sendJson(res, 405, { error: 'Use POST.' }); return false; }
    const secret = process.env.STUDIO_TOKEN;
    if (!secret) { sendJson(res, 503, { error: 'STUDIO_TOKEN não configurado na Vercel.' }); return false; }
    const h = String(req.headers.authorization || '');
    if (!h.startsWith('Bearer ') || !same(h.slice(7), secret)) { sendJson(res, 401, { error: 'Não autorizado.' }); return false; }
    return true;
};

const pick = (o: any, keys: string[]) => Object.fromEntries(keys.filter(k => o[k] !== undefined && o[k] !== null).map(k => [k, o[k]]));
const EVENT_KEYS = ['title', 'description', 'category', 'startDate', 'endDate', 'startTime', 'endTime', 'scheduleNote', 'cityId',
    'locationName', 'address', 'priceText', 'isFree', 'infoUrl', 'ticketUrl', 'detailsTentative', 'sourceLabel', 'sourceUrl', 'coverImage'];

export async function handleStudioImport(req: Req, res: Res) {
    if (!auth(req, res)) return;
    try {
        const body = await readJsonBody<{ articles?: any[]; events?: any[] }>(req);
        const arts = Array.isArray(body.articles) ? body.articles.slice(0, 20) : [];
        const evs = Array.isArray(body.events) ? body.events.slice(0, 30) : [];
        if (!arts.length && !evs.length) return sendJson(res, 400, { error: 'Envie { articles: [...] } e/ou { events: [...] }.' });
        for (const a of arts) { const err = validateStudioArticle(a); if (err) return sendJson(res, 422, { error: err }); }
        for (const e of evs) { const err = validateStudioEvent(e); if (err) return sendJson(res, 422, { error: err }); }
        const db = adminDb();
        const saved: string[] = [], savedEvents: string[] = [];
        for (const a of arts) {
            const ref = db.collection('blog_posts').doc(a.id);
            const prev = await ref.get();
            const jaNoAr = prev.exists && (prev.data() as any)?.status === 'published';
            // Matéria publicada só é atualizada quando o Studio pede (refresh): mantém publicada e a data original.
            if (jaNoAr && a.refresh !== true) return sendJson(res, 409, { error: `"${a.title}" já está publicada no site; correção de publicada é feita no painel.` });
            const { refresh: _r, scheduledFor: _s, scheduledTime: _t, publishNow: _p, ...resto } = a;
            const agora = !jaNoAr && a.publishNow === true;
            const when = jaNoAr || agora ? '' : scheduleDay(a.scheduledFor);
            const hora = when ? scheduleTime(a.scheduledTime) : '';
            const clean = JSON.parse(JSON.stringify({
                ...resto, sources: goodSources(a.sources), kind: 'guia', status: jaNoAr || agora ? 'published' : 'draft', scheduledFor: when, scheduledTime: hora,
                ...(jaNoAr ? { date: (prev.data() as any)?.date || a.date } : {}),
                ...(agora ? { date: todayISO(), publishedAt: new Date().toISOString(), updatedAt: todayISO() } : {}),
                authorId: 'execute-studio', importBatch: a.importBatch || 'studio',
            }));
            await ref.set(clean, { merge: true });
            saved.push(a.id);
        }
        const now = new Date().toISOString();
        for (const e of evs) {
            const ref = db.collection('events').doc(e.id);
            const prev = await ref.get();
            const p = prev.exists ? (prev.data() as any) : null;
            if (p && p.status === 'published') return sendJson(res, 409, { error: `"${e.title}" já está publicado na agenda; correção de publicado é feita no painel.` });
            const agora = e.publishNow === true;
            const when = agora ? '' : scheduleDay(e.scheduledFor);
            const ev = JSON.parse(JSON.stringify({
                ...pick(e, EVENT_KEYS), id: e.id, sources: goodSources(e.sources),
                isFree: !!e.isFree, detailsTentative: !!e.detailsTentative,
                source: 'admin', status: agora ? 'published' : 'pending', scheduledFor: when, scheduledTime: when ? scheduleTime(e.scheduledTime) : '', isFeatured: false, ownerId: 'execute-studio',
                ...(agora ? { approvedAt: now, approvedBy: 'execute-studio', rejectionReason: '' } : {}),
                createdAt: p?.createdAt || now, updatedAt: now,
            }));
            await ref.set(ev);
            savedEvents.push(e.id);
        }
        return sendJson(res, 200, { ok: true, saved, savedEvents });
    } catch (e: any) {
        return sendJson(res, 500, { error: e?.message || 'Erro ao gravar.' });
    }
}

/** Situação no site de cada matéria/evento enviados pelo Studio. */
export async function handleStudioStatus(req: Req, res: Res) {
    if (!auth(req, res)) return;
    try {
        const body = await readJsonBody<{ articles?: string[]; events?: string[] }>(req);
        const ids = (x: unknown, re: RegExp) => (Array.isArray(x) ? x.filter((i): i is string => typeof i === 'string' && re.test(i)).slice(0, 100) : []);
        const db = adminDb();
        const read = async (col: string, list: string[]) => {
            const out: Record<string, string | null> = {};
            await Promise.all(list.map(async id => {
                const s = await db.collection(col).doc(id).get();
                const d = s.exists ? (s.data() as any) : null;
                const st = d ? String(d.status || 'draft') : null;
                out[id] = st && (st === 'draft' || st === 'pending') && scheduleDay(d.scheduledFor) ? 'scheduled' : st;
            }));
            return out;
        };
        return sendJson(res, 200, {
            ok: true,
            articles: await read('blog_posts', ids(body.articles, /^guia_[a-z0-9-]{3,80}$/)),
            events: await read('events', ids(body.events, /^studio_[a-z0-9-]{3,90}$/)),
            checkedAt: new Date().toISOString(),
        });
    } catch (e: any) {
        return sendJson(res, 500, { error: e?.message || 'Erro ao ler.' });
    }
}

/** Lista os eventos do site (todas as situações) com o que falta em cada um. */
export async function handleStudioEvents(req: Req, res: Res) {
    if (!auth(req, res)) return;
    try {
        const snap = await adminDb().collection('events').limit(600).get();
        const events = snap.docs.map(d => {
            const e = { ...(d.data() as any), id: d.id };
            return { ...e, missing: eventMissing(e) };
        });
        return sendJson(res, 200, { ok: true, events, checkedAt: new Date().toISOString() });
    } catch (e: any) {
        return sendJson(res, 500, { error: e?.message || 'Erro ao ler eventos.' });
    }
}

const UPDATE_KEYS = [...EVENT_KEYS, 'imageSource'];
const isHttps = (u: unknown) => typeof u === 'string' && /^https:\/\//.test(u);

/**
 * Edita um evento já cadastrado (inclusive publicado). Ação feita pelo Yuri dentro do Studio, então vale como aprovação dele.
 * Não muda a situação (publicado continua publicado). Grava quem editou e quando, e o que ainda falta ("em análise").
 */
export async function handleStudioEventUpdate(req: Req, res: Res) {
    if (!auth(req, res)) return;
    try {
        const body = await readJsonBody<{ id?: string; patch?: any }>(req);
        const id = String(body.id || '');
        if (!/^[A-Za-z0-9_-]{3,120}$/.test(id)) return sendJson(res, 400, { error: 'id de evento inválido.' });
        const patch = pick(body.patch || {}, UPDATE_KEYS);
        for (const k of ['coverImage', 'infoUrl', 'ticketUrl', 'sourceUrl']) {
            if ((patch as any)[k] && !(k === 'coverImage' ? (isHttps((patch as any)[k]) || /^\/eventos\//.test((patch as any)[k])) : isHttps((patch as any)[k])))
                return sendJson(res, 400, { error: `${k}: use um link https.` });
        }
        const ref = adminDb().collection('events').doc(id);
        const prev = await ref.get();
        if (!prev.exists) return sendJson(res, 404, { error: 'Evento não encontrado.' });
        const merged = { ...(prev.data() as any), ...patch };
        const errs = validateEvent({
            title: merged.title, description: merged.description, category: merged.category, startDate: merged.startDate, endDate: merged.endDate,
            startTime: merged.startTime, endTime: merged.endTime, cityId: merged.cityId, locationName: merged.locationName, address: merged.address,
            infoUrl: merged.infoUrl, ticketUrl: merged.ticketUrl, priceText: merged.priceText, isFree: merged.isFree,
        }, todayISO(), true);
        const first = Object.values(errs)[0];
        if (first) return sendJson(res, 400, { error: String(first) });
        const missing = eventMissing(merged);
        const upd = JSON.parse(JSON.stringify({ ...patch, needsReview: missing, updatedAt: new Date().toISOString(), editedBy: 'execute-studio' }));
        await ref.set(upd, { merge: true });
        return sendJson(res, 200, { ok: true, id, missing });
    } catch (e: any) {
        return sendJson(res, 500, { error: e?.message || 'Erro ao gravar.' });
    }
}

/** Chegou a hora? Dia anterior sempre vale; no próprio dia, só depois da hora marcada (sem hora = o dia todo). */
const dueTime = (x: any, today: string, hm: string) => x.scheduledFor < today || !scheduleTime(x.scheduledTime) || x.scheduledTime <= hm;

/**
 * Publica o que está agendado e já chegou na data (hoje no horário do Brasil ou antes).
 * Matéria: rascunho com scheduledFor -> publicada (data da matéria = dia agendado).
 * Evento do Studio: pendente com scheduledFor -> publicado, desde que ainda não tenha acabado e continue válido.
 * Chamada pela rotina diária (api/expire-plans) e por /api/email?action=cron-publish.
 */
export async function publishScheduled(db = adminDb(), today = todayISO(), hm = nowHM()) {
    const now = new Date().toISOString();
    const out = { articles: [] as string[], events: [] as string[], skipped: [] as string[] };
    const arts = await db.collection('blog_posts').where('scheduledFor', '>=', '2000-01-01').where('scheduledFor', '<=', today).get();
    for (const d of arts.docs) {
        const a = d.data() as any;
        if (a.status !== 'draft' || !scheduleDay(a.scheduledFor) || a.scheduledFor > today || !dueTime(a, today, hm)) continue;
        const err = validateStudioArticle({ ...a, id: d.id });
        if (err) { out.skipped.push(`${d.id}: ${err}`); continue; }
        await d.ref.set({ status: 'published', date: a.scheduledFor, publishedAt: now, updatedAt: a.scheduledFor, scheduledFor: '', scheduledTime: '' }, { merge: true });
        out.articles.push(d.id);
    }
    const evs = await db.collection('events').where('scheduledFor', '>=', '2000-01-01').where('scheduledFor', '<=', today).get();
    for (const d of evs.docs) {
        const e = d.data() as any;
        if (e.status !== 'pending' || !scheduleDay(e.scheduledFor) || e.scheduledFor > today || !dueTime(e, today, hm)) continue;
        const err = validateStudioEvent({ ...e, id: d.id }, today);
        if (err) { out.skipped.push(`${d.id}: ${err}`); continue; }
        await d.ref.set({ status: 'published', approvedAt: now, approvedBy: 'execute-studio-agendado', rejectionReason: '', scheduledFor: '', scheduledTime: '', updatedAt: now }, { merge: true });
        out.events.push(d.id);
    }
    return out;
}

/** Rotina manual/externa: POST ou GET com Bearer CRON_SECRET. */
export async function handleCronPublish(req: Req, res: Res) {
    const secret = process.env.CRON_SECRET;
    if (!secret) return sendJson(res, 503, { error: 'CRON_SECRET não configurado.' });
    if (req.headers.authorization !== `Bearer ${secret}`) return sendJson(res, 401, { error: 'Não autorizado.' });
    try { return sendJson(res, 200, { ok: true, ...(await publishScheduled()) }); }
    catch (e: any) { return sendJson(res, 500, { error: e?.message || 'Erro ao publicar agendados.' }); }
}

/**
 * Publica o que está vencido. Sem senha de propósito: só publica o que o próprio dono já agendou e que passou na validação
 * ao entrar; quem chama não escolhe nada. É chamada a cada 30 minutos pelo GitHub Actions (hora exata do agendamento).
 */
export async function handlePublishDue(req: Req, res: Res) {
    try { return sendJson(res, 200, { ok: true, ...(await publishScheduled()) }); }
    catch (e: any) { return sendJson(res, 500, { error: e?.message || 'Erro ao publicar agendados.' }); }
}
