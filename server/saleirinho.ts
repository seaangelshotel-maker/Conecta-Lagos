/**
 * Saleirinho — assistente do usuário final (piloto). Roteado por /api/email?action=saleirinho-* (limite de 12 funções da Vercel).
 *
 * - A IA nunca toca o Firestore: ela chama FERRAMENTAS (services/saleirinhoRules.ts) que só devolvem campos públicos.
 * - Só OpenRouter. A chave fica em saleirinho_secret/openrouter (coleção sem regra: só o servidor lê; o app e o painel nunca recebem a chave).
 * - Coleções (todas só do servidor): saleirinho_config/main, saleirinho_secret/openrouter, saleirinho_usage/{dia}, saleirinho_logs, saleirinho_limits.
 * - Nenhum dado de usuário é gravado: o log guarda a pergunta (160 caracteres), o modelo, tokens, custo e erros, sem identificar a pessoa.
 */
import { logServerError } from './serverLog.js';
import type { Firestore } from 'firebase-admin/firestore';
import { createHash } from 'crypto';
import {
  buildSystemPrompt, cleanHistory, externalCard, parseWebContact, WEB_LOOKUP_PROMPT, cleanLoc, cleanReply, DEFAULT_MODEL, MAX_INSTRUCTIONS, MAX_QUESTION, mergeCards, runTool, TOOLS,
  type Card, type ChatMsg, type More, type Dataset, type Loc,
} from '../services/saleirinhoRules.js';

export interface SaleirinhoConfig { enabled: boolean; model: string; instructions: string; dailyLimit: number; ipHourly: number; updatedAt?: string; updatedBy?: string }
export const DEFAULT_CONFIG: SaleirinhoConfig = { enabled: false, model: DEFAULT_MODEL, instructions: '', dailyLimit: 300, ipHourly: 20 };

const CFG = (db: Firestore) => db.collection('saleirinho_config').doc('main');
const SECRET = (db: Firestore) => db.collection('saleirinho_secret').doc('openrouter');
const dayOf = (now: number) => new Date(now - 3 * 3600000).toISOString().slice(0, 10); // dia de Brasília

export const sanitizeConfig = (raw: any): SaleirinhoConfig => ({
  enabled: raw?.enabled === true,
  model: typeof raw?.model === 'string' && /^[\w.\-]+\/[\w.\-:]+$/.test(raw.model.trim()) ? raw.model.trim().slice(0, 80) : DEFAULT_MODEL,
  instructions: typeof raw?.instructions === 'string' ? raw.instructions.slice(0, MAX_INSTRUCTIONS) : '',
  dailyLimit: Math.min(Math.max(Math.floor(Number(raw?.dailyLimit) || DEFAULT_CONFIG.dailyLimit), 1), 5000),
  ipHourly: Math.min(Math.max(Math.floor(Number(raw?.ipHourly) || DEFAULT_CONFIG.ipHourly), 1), 200),
  ...(typeof raw?.updatedAt === 'string' ? { updatedAt: raw.updatedAt } : {}), ...(typeof raw?.updatedBy === 'string' ? { updatedBy: raw.updatedBy } : {}),
});

export const loadConfig = async (db: Firestore): Promise<SaleirinhoConfig> => {
  const s = await CFG(db).get();
  return sanitizeConfig(s.exists ? s.data() : {});
};

/** Chave: do documento do servidor, ou da variável OPENROUTER_API_KEY da Vercel. Nunca devolvida a ninguém. */
export const loadKey = async (db: Firestore, env: NodeJS.ProcessEnv = process.env): Promise<string> => {
  const s = await SECRET(db).get();
  const k = s.exists ? String((s.data() as any)?.key || '') : '';
  return (k || env.OPENROUTER_API_KEY || '').trim();
};

export const keyStatus = async (db: Firestore, env: NodeJS.ProcessEnv = process.env) => {
  const s = await SECRET(db).get();
  const d = s.exists ? (s.data() as any) : null;
  if (d?.key) return { hasKey: true, source: 'painel' as const, last4: String(d.key).slice(-4), updatedAt: d.updatedAt as string | undefined };
  if (env.OPENROUTER_API_KEY) return { hasKey: true, source: 'vercel' as const, last4: env.OPENROUTER_API_KEY.slice(-4) };
  return { hasKey: false as const };
};

export const saveKey = async (db: Firestore, key: string, by: string) => {
  const k = key.trim();
  if (!/^sk-or-[A-Za-z0-9_\-]{10,200}$/.test(k)) throw new Error('A chave do OpenRouter começa com "sk-or-". Confira se copiou inteira.');
  await SECRET(db).set({ key: k, updatedAt: new Date().toISOString(), updatedBy: by });
};

// ───────── Dados (pouquíssimas leituras do Firestore) ─────────
// Ler as 5 coleções inteiras custa ~700 leituras. Para a cota do Firestore não acabar com o uso do guia:
//  1) cache na memória da instância por 30 min;
//  2) "retrato" compacto em saleirinho_snapshot/main (1 leitura) válido por 6 h: só ele é reconstruído, não o chat;
//  3) se a leitura falhar (cota, rede), usa o último retrato conhecido, mesmo velho, em vez de derrubar a conversa.
const MEM_TTL = 30 * 60000;
const SNAP_TTL = 6 * 3600000;
const SNAP_MAX_CHARS = 900000;
let cache: { at: number; ds: Dataset } | null = null;
let forceRebuild = false;
export const resetCache = () => { cache = null; forceRebuild = true; };

/** Tira o que o assistente nunca usa e pesa muito: imagens embutidas (data:) e textos enormes. */
export const trimRow = (v: any, depth = 0): any => {
  if (typeof v === 'string') return v.startsWith('data:') ? undefined : v.slice(0, 1200);
  if (Array.isArray(v)) return depth > 3 ? undefined : v.slice(0, 12).map(x => trimRow(x, depth + 1)).filter(x => x !== undefined);
  if (v && typeof v === 'object') {
    if (typeof (v as any).toDate === 'function') return (v as any).toDate().toISOString();
    if (depth > 3) return undefined;
    const o: any = {};
    for (const [k, x] of Object.entries(v)) { const t = trimRow(x, depth + 1); if (t !== undefined) o[k] = t; }
    return o;
  }
  return v;
};

const toDataset = (p: { businesses: any[]; tours: any[]; coupons: any[]; events: any[]; cities: [string, string][] }): Dataset =>
  ({ businesses: p.businesses, tours: p.tours, coupons: p.coupons, events: p.events, cities: new Map(p.cities) });

export const isQuotaError = (e: any) => e?.code === 8 || /RESOURCE_EXHAUSTED|Quota exceeded|quota/i.test(String(e?.message || e));

export const loadDataset = async (db: Firestore, now = Date.now()): Promise<Dataset> => {
  if (cache && now - cache.at < MEM_TTL && !forceRebuild) return cache.ds;
  const snapRef = db.collection('saleirinho_snapshot').doc('main');
  let stale: { at: number; ds: Dataset } | null = cache;
  if (!forceRebuild) {
    try {
      const s = await snapRef.get();
      const d: any = s.exists ? s.data() : null;
      if (d?.payload) {
        const ds = toDataset(JSON.parse(d.payload));
        const at = Number(d.at) || 0;
        if (now - at < SNAP_TTL) { cache = { at: now, ds }; return ds; }
        stale = stale || { at, ds };
      }
    } catch { /* sem retrato: reconstrói abaixo */ }
  }
  try {
    const rows = async (c: string) => (await db.collection(c).get()).docs.map(d => trimRow({ id: d.id, ...(d.data() as object) }));
    const [businesses, tours, coupons, events, cities] = await Promise.all([rows('businesses'), rows('tours'), rows('coupons'), rows('events'), rows('cities')]);
    const payload = { businesses, tours, coupons, events, cities: cities.map((c: any) => [c.id, String(c.name || '')] as [string, string]) };
    const ds = toDataset(payload);
    cache = { at: now, ds }; forceRebuild = false;
    const text = JSON.stringify(payload);
    if (text.length < SNAP_MAX_CHARS) await snapRef.set({ at: now, payload: text, size: text.length }).catch(() => undefined);
    return ds;
  } catch (e) {
    if (stale) { cache = { at: now - MEM_TTL + 5 * 60000, ds: stale.ds }; return stale.ds; } // tenta de novo em 5 min
    throw e;
  }
};

// ───────── OpenRouter ─────────
export type Fetch = (url: string, init?: any) => Promise<{ ok: boolean; status: number; json: () => Promise<any>; text: () => Promise<string> }>;
const OR = 'https://openrouter.ai/api/v1';
const headers = (key: string, site: string) => ({ Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'HTTP-Referer': site, 'X-Title': 'Lagos GO - Saleirinho' });

export const orError = (status: number, body: any): string => {
  const m = String(body?.error?.message || '').slice(0, 160);
  if (status === 401) return 'OpenRouter recusou a chave (401). Confira se ela está correta e ativa.';
  if (status === 402) return 'Sem créditos no OpenRouter (402). Adicione saldo na conta.';
  if (status === 404) return `Modelo não encontrado ou sem suporte a ferramentas (404). ${m}`.trim();
  if (status === 429) return 'Limite de uso do OpenRouter atingido (429). Tente de novo em instantes.';
  return `Erro do OpenRouter (${status}). ${m}`.trim();
};

interface ORResult { message: any; promptTokens: number; completionTokens: number; cost: number }
export const callOpenRouter = async (f: Fetch, key: string, site: string, body: Record<string, unknown>): Promise<ORResult> => {
  const r = await f(`${OR}/chat/completions`, { method: 'POST', headers: headers(key, site), body: JSON.stringify({ ...body, usage: { include: true } }) });
  let j: any = null; try { j = await r.json(); } catch { /* resposta sem JSON */ }
  if (!r.ok) throw new Error(orError(r.status, j));
  const msg = j?.choices?.[0]?.message;
  if (!msg) throw new Error('O OpenRouter respondeu sem conteúdo. Tente outro modelo.');
  return { message: msg, promptTokens: Number(j?.usage?.prompt_tokens) || 0, completionTokens: Number(j?.usage?.completion_tokens) || 0, cost: Number(j?.usage?.cost) || 0 };
};

/** Procura na web (plugin de busca do OpenRouter) um lugar que não está no guia. O número NUNCA volta para o modelo: só vira o botão do cartão. */
export const webLookup = async (f: Fetch, key: string, site: string, model: string, args: any, addUsage: (u: { promptTokens: number; completionTokens: number; cost: number }) => void): Promise<{ result: unknown; card: Card | null }> => {
  const nome = String(args?.nome || '').trim().slice(0, 80), cidade = String(args?.cidade || '').trim().slice(0, 60);
  if (!nome) return { result: { encontrado: false, aviso: 'Informe o nome do lugar.' }, card: null };
  try {
    const r = await callOpenRouter(f, key, site, { model, messages: [{ role: 'user', content: WEB_LOOKUP_PROMPT(nome, cidade) }], plugins: [{ id: 'web', max_results: 5 }], max_tokens: 300, temperature: 0 });
    addUsage(r);
    const c = parseWebContact(String(r.message.content || ''));
    if (!c) return { result: { encontrado: false, aviso: 'Não achei um contato confiável na internet.' }, card: null };
    return { result: { encontrado: true, nome: c.nome, cidade: c.cidade, tem_whatsapp: !!c.whatsapp, aviso: 'Contato da internet, fora do Lagos GO. O botão do cartão abre o WhatsApp. Não escreva o número.' }, card: externalCard(c) };
  } catch { return { result: { encontrado: false, aviso: 'A busca na internet falhou agora.' }, card: null }; }
};

// ───────── Limites ─────────
export const ipKey = (ip: string) => createHash('sha1').update(ip || 'sem-ip').digest('hex').slice(0, 16);

/** Conta uma mensagem do IP na hora atual. false = passou do limite. */
export const takeIpSlot = async (db: Firestore, ip: string, max: number, now: number): Promise<boolean> => {
  const ref = db.collection('saleirinho_limits').doc(`${ipKey(ip)}_${new Date(now).toISOString().slice(0, 13)}`);
  return db.runTransaction(async tx => {
    const s = await tx.get(ref); const n = s.exists ? Number((s.data() as any).n) || 0 : 0;
    if (n >= max) return false;
    tx.set(ref, { n: n + 1, at: new Date(now).toISOString() });
    return true;
  });
};

const USAGE = (db: Firestore, now: number) => db.collection('saleirinho_usage').doc(dayOf(now));
const addUsage = async (db: Firestore, now: number, u: { messages: number; promptTokens: number; completionTokens: number; cost: number; errors: number }) => {
  const ref = USAGE(db, now);
  await db.runTransaction(async tx => {
    const s = await tx.get(ref); const d: any = s.exists ? s.data() : {};
    tx.set(ref, { day: dayOf(now), messages: (d.messages || 0) + u.messages, promptTokens: (d.promptTokens || 0) + u.promptTokens, completionTokens: (d.completionTokens || 0) + u.completionTokens, cost: Math.round(((d.cost || 0) + u.cost) * 1e6) / 1e6, errors: (d.errors || 0) + u.errors });
  });
};

// ───────── Conversa ─────────
export interface AnswerOut { ok: boolean; status: number; reply?: string; cards?: Card[]; more?: More; error?: string; debug?: { tools: { name: string; args: unknown; found: number }[]; model: string; ms: number; tokens: number; cost: number } }
export interface AnswerIn { question: string; history?: unknown; loc?: unknown; ip: string; source: 'app' | 'admin'; site: string }
export interface Deps { fetch: Fetch; now?: number; env?: NodeJS.ProcessEnv }

const logRun = async (db: Firestore, row: Record<string, unknown>) => { try { await db.collection('saleirinho_logs').add(row); } catch { /* log nunca derruba a conversa */ } };

const answerInner = async (db: Firestore, inp: AnswerIn, deps: Deps): Promise<AnswerOut> => {
  const now = deps.now ?? Date.now();
  const t0 = Date.now();
  const question = String(inp.question || '').trim().slice(0, MAX_QUESTION);
  if (!question) return { ok: false, status: 400, error: 'Escreva sua pergunta.' };
  const cfg = await loadConfig(db);
  if (inp.source === 'app' && !cfg.enabled) return { ok: false, status: 503, error: 'O Saleirinho ainda não está disponível.' };
  const key = await loadKey(db, deps.env);
  if (!key) return { ok: false, status: 503, error: inp.source === 'admin' ? 'Falta a chave do OpenRouter. Salve a chave na aba de configuração.' : 'O Saleirinho está descansando. Tente mais tarde.' };

  if (inp.source === 'app') {
    const used = (await USAGE(db, now).get()).data() as any;
    if ((used?.messages || 0) >= cfg.dailyLimit) return { ok: false, status: 429, error: 'O Saleirinho já conversou muito hoje. Volte amanhã!' };
    if (!(await takeIpSlot(db, inp.ip, cfg.ipHourly, now))) return { ok: false, status: 429, error: 'Você fez muitas perguntas seguidas. Espere um pouco e tente de novo.' };
  }

  const loc: Loc | null = cleanLoc(inp.loc);
  const hist = cleanHistory(inp.history).filter((m, i, a) => !(i === a.length - 1 && m.role === 'user' && m.content === question));
  const today = dayOf(now);
  const messages: any[] = [{ role: 'system', content: buildSystemPrompt(cfg.instructions, loc, today) }, ...hist.map((m: ChatMsg) => ({ role: m.role, content: m.content })), { role: 'user', content: question }];
  const trace: { name: string; args: unknown; found: number }[] = [];
  const cards: Card[] = [];
  let more: More | undefined;
  let pt = 0, ct = 0, cost = 0;
  let webDone = false;

  try {
    const ds = await loadDataset(db, now);
    let reply = '';
    for (let round = 0; round < 4; round++) {
      const r = await callOpenRouter(deps.fetch, key, inp.site, { model: cfg.model, messages, tools: TOOLS, tool_choice: round === 3 ? 'none' : 'auto', max_tokens: 700, temperature: 0.3 });
      pt += r.promptTokens; ct += r.completionTokens; cost += r.cost;
      const calls = Array.isArray(r.message.tool_calls) ? r.message.tool_calls : [];
      if (!calls.length) { reply = String(r.message.content || '').trim(); break; }
      messages.push({ role: 'assistant', content: r.message.content || '', tool_calls: calls });
      for (const c of calls.slice(0, 4)) {
        let args: any = {}; try { args = JSON.parse(c.function?.arguments || '{}'); } catch { /* argumento inválido: ferramenta responde vazio */ }
        if (String(c.function?.name || '') === 'buscar_na_web') {
          const w = webDone ? { result: { aviso: 'Já foi feita uma busca na web nesta resposta.' }, card: null as Card | null } : await webLookup(deps.fetch, key, inp.site, cfg.model, args, u => { pt += u.promptTokens; ct += u.completionTokens; cost += u.cost; });
          webDone = true;
          if (w.card) cards.push(w.card);
          trace.push({ name: 'buscar_na_web', args, found: w.card ? 1 : 0 });
          messages.push({ role: 'tool', tool_call_id: c.id, content: JSON.stringify(w.result) });
          continue;
        }
        const out = runTool(String(c.function?.name || ''), args, ds, today, loc);
        cards.push(...out.cards);
        if (out.cards.length && out.more) more = out.more;
        trace.push({ name: String(c.function?.name || ''), args, found: out.cards.length });
        messages.push({ role: 'tool', tool_call_id: c.id, content: JSON.stringify(out.result).slice(0, 12000) });
      }
    }
    reply = cleanReply(reply);
    if (!reply) reply = 'Não consegui montar uma resposta agora. Pode reformular a pergunta?';
    const ms = Date.now() - t0;
    await Promise.all([
      addUsage(db, now, { messages: 1, promptTokens: pt, completionTokens: ct, cost, errors: 0 }),
      logRun(db, { at: new Date(now).toISOString(), source: inp.source, ok: true, q: question.slice(0, 160), model: cfg.model, ms, promptTokens: pt, completionTokens: ct, cost, tools: trace.map(t => t.name), found: cards.length }),
    ]);
    const merged = mergeCards(cards);
    return { ok: true, status: 200, reply, cards: merged, ...(more && merged.length > 1 ? { more } : {}), ...(inp.source === 'admin' ? { debug: { tools: trace, model: cfg.model, ms, tokens: pt + ct, cost } } : {}) };
  } catch (e: any) {
    const msg = String(e?.message || e).slice(0, 240);
    if (isQuotaError(e)) {
      await logServerError(db, 'saleirinho', e, { detail: 'cota de leituras do Firestore esgotada', ms: Date.now() - t0 }).catch(() => undefined);
      return { ok: false, status: 503, error: inp.source === 'admin' ? 'Cota diária de leituras do Firestore esgotada (plano Spark). Zera por volta das 5h da manhã ou ao ativar o Blaze.' : 'O guia está com muitas visitas hoje e o Saleirinho volta já já. Tente de novo mais tarde.' };
    }
    await logServerError(db, 'saleirinho', e, { detail: `q=${question.slice(0, 80)}`, ms: Date.now() - t0 });
    await Promise.all([
      addUsage(db, now, { messages: 1, promptTokens: pt, completionTokens: ct, cost, errors: 1 }).catch(() => undefined),
      logRun(db, { at: new Date(now).toISOString(), source: inp.source, ok: false, q: question.slice(0, 160), model: cfg.model, ms: Date.now() - t0, error: msg }),
    ]);
    return { ok: false, status: 502, error: inp.source === 'admin' ? msg : 'O Saleirinho teve um problema agora. Tente de novo em instantes.' };
  }
};

/** Qualquer falha (Firestore, chave, rede) vira resposta amigável e fica registrada no log do servidor. */
export const answer = async (db: Firestore, inp: AnswerIn, deps: Deps): Promise<AnswerOut> => {
  const t0 = Date.now();
  try { return await answerInner(db, inp, deps); }
  catch (e: any) {
    await logServerError(db, 'saleirinho', e, { detail: `q=${String(inp?.question || '').slice(0, 80)}`, ms: Date.now() - t0 }).catch(() => undefined);
    if (isQuotaError(e)) return { ok: false, status: 503, error: inp?.source === 'admin' ? 'Cota diária de leituras do Firestore esgotada.' : 'O guia está com muitas visitas hoje e o Saleirinho volta já já. Tente de novo mais tarde.' };
    return { ok: false, status: 502, error: inp?.source === 'admin' ? String(e?.message || e).slice(0, 240) : 'O Saleirinho teve um problema agora. Tente de novo em instantes.' };
  }
};

// ───────── Painel: teste de conexão, uso e registros ─────────
export const testConnection = async (db: Firestore, deps: Deps, model?: string) => {
  const key = await loadKey(db, deps.env);
  if (!key) return { ok: false, step: 'chave', error: 'Falta a chave do OpenRouter.' };
  const cfg = await loadConfig(db);
  const t0 = Date.now();
  const r = await deps.fetch(`${OR}/key`, { headers: { Authorization: `Bearer ${key}` } });
  let kj: any = null; try { kj = await r.json(); } catch { /* sem JSON */ }
  if (!r.ok) return { ok: false, step: 'chave', error: orError(r.status, kj) };
  const info = kj?.data || {};
  try {
    const out = await callOpenRouter(deps.fetch, key, 'https://lagosgo.com.br', { model: model || cfg.model, messages: [{ role: 'user', content: 'Responda apenas: OK' }], max_tokens: 8 });
    return { ok: true, step: 'modelo', model: model || cfg.model, ms: Date.now() - t0, sample: String(out.message.content || '').slice(0, 40), key: { label: String(info.label || '').slice(0, 40), limit: info.limit ?? null, usage: info.usage ?? null } };
  } catch (e: any) { return { ok: false, step: 'modelo', error: String(e?.message || e).slice(0, 240) }; }
};

export const adminOverview = async (db: Firestore, env: NodeJS.ProcessEnv = process.env, now = Date.now()) => {
  const [cfg, key, usageSnap, logSnap] = await Promise.all([loadConfig(db), keyStatus(db, env), db.collection('saleirinho_usage').get(), db.collection('saleirinho_logs').where('at', '>=', new Date(now - 14 * 86400000).toISOString()).get()]);
  const usage = usageSnap.docs.map(d => d.data() as any).sort((a, b) => String(b.day).localeCompare(String(a.day))).slice(0, 14);
  const logs = logSnap.docs.map(d => d.data() as any).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 40);
  const today = usage.find(u => u.day === dayOf(now)) || { messages: 0, cost: 0, errors: 0 };
  return { config: cfg, key, today, usage, logs };
};
