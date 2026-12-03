/**
 * Fila única de notificações (puro, sem Firebase): tipos, estados, validação, elegibilidade por aparelho.
 * Usado pelo painel (Lagos GO Ads, prévia e estimativa) e pelo servidor (envio) — a regra é uma só.
 *
 * Beta: campanha patrocinada só existe como BONIFICAÇÃO (sem crédito, sem cobrança), criada e aprovada pelo admin.
 */
import { NotifPrefs, adsAllowed } from './notifPrefs';
import type { AdsConsent, QuietHours } from './notifPrefs';

export type QueueKind = 'servico' | 'editorial' | 'organica' | 'patrocinada';
export type QueueStatus = 'rascunho' | 'aguardando' | 'aprovado' | 'enviando' | 'enviado' | 'rejeitado' | 'cancelado';
export const QUEUE_KINDS: QueueKind[] = ['servico', 'editorial', 'organica', 'patrocinada'];
export const AUDIENCE_TOPICS = ['todos', 'cupons', 'materias', 'eventos', 'ajuda'] as const;
export type AudienceTopic = typeof AUDIENCE_TOPICS[number];

export const TITLE_MAX = 80;
export const BODY_MAX = 240;
/** Beta: no máximo 1 patrocinada por aparelho a cada 10 dias (o mais rígido entre as regras combinadas). */
export const SPONSORED_MIN_DAYS = 10;
/** Teto de avisos por aparelho por dia, somando todos os tipos. */
export const DEVICE_MAX_PER_DAY = 3;

export interface QueueSponsor { businessId: string; businessName: string; bonus: true; note?: string }
export interface QueueAudience { cities: string[]; topic: AudienceTopic }
export interface QueueItem {
  id: string;
  kind: QueueKind;
  status: QueueStatus;
  ref: string;
  title: string;
  body: string;
  link: string;
  audience: QueueAudience;
  sponsor?: QueueSponsor;
  createdBy: string;
  createdAt: string;
  scheduleAt?: string;
  approval?: { by: string; at: string; note?: string };
  result?: { sent: number; failed: number; removed: number; eligible: number; at: string };
}

const TRANSITIONS: Record<QueueStatus, QueueStatus[]> = {
  rascunho: ['aguardando', 'cancelado'],
  aguardando: ['aprovado', 'rejeitado', 'rascunho', 'cancelado'],
  aprovado: ['enviando', 'aguardando', 'cancelado'],
  enviando: ['enviado', 'aprovado'],
  enviado: [],
  rejeitado: ['rascunho', 'cancelado'],
  cancelado: [],
};
export const canTransition = (from: QueueStatus, to: QueueStatus) => TRANSITIONS[from]?.includes(to) ?? false;

export const STATUS_LABEL: Record<QueueStatus, string> = {
  rascunho: 'Rascunho', aguardando: 'Aguardando aprovação', aprovado: 'Aprovado', enviando: 'Enviando',
  enviado: 'Enviado', rejeitado: 'Rejeitado', cancelado: 'Cancelado',
};

/** Texto fixo que identifica a patrocinada no aviso (sempre visível a quem recebe). */
export const sponsoredSuffix = (name: string) => ` · Patrocinado por ${name.trim()}`;

/** Título/corpo como o aparelho recebe. Na patrocinada o rótulo faz parte do corpo. */
export const renderPush = (it: Pick<QueueItem, 'kind' | 'title' | 'body' | 'sponsor'>) =>
  it.kind === 'patrocinada' && it.sponsor
    ? { title: it.title.trim(), body: it.body.trim() + sponsoredSuffix(it.sponsor.businessName) }
    : { title: it.title.trim(), body: it.body.trim() };

const safeInternal = (s: string) => s === '/' || /^\/[^/\\]/.test(s);

export interface DraftInput {
  kind?: unknown; title?: unknown; body?: unknown; link?: unknown;
  audience?: { cities?: unknown; topic?: unknown } | null;
  sponsor?: { businessId?: unknown; businessName?: unknown; bonus?: unknown; note?: unknown } | null;
}

/** Confere o rascunho e devolve a lista de problemas em português (vazia = pode seguir). */
export const validateDraft = (d: DraftInput, validCities: string[]): string[] => {
  const errs: string[] = [];
  const title = typeof d.title === 'string' ? d.title.trim() : '';
  const body = typeof d.body === 'string' ? d.body.trim() : '';
  if (!QUEUE_KINDS.includes(d.kind as QueueKind)) errs.push('Escolha o tipo do aviso.');
  if (!title) errs.push('Falta o título.'); else if (title.length > TITLE_MAX) errs.push(`O título passa de ${TITLE_MAX} caracteres.`);
  if (!body) errs.push('Falta o texto.');
  if (typeof d.link !== 'string' || !safeInternal(d.link.trim())) errs.push('O link precisa abrir uma tela do app (começa com "/").');
  const topic = d.audience?.topic;
  if (!AUDIENCE_TOPICS.includes(topic as AudienceTopic)) errs.push('Escolha o público por tema.');
  const cities = d.audience?.cities;
  if (!Array.isArray(cities) || cities.some(c => typeof c !== 'string' || !validCities.includes(c))) errs.push('Alguma cidade do público é inválida.');
  if (d.kind === 'patrocinada') {
    const s = d.sponsor;
    const name = typeof s?.businessName === 'string' ? s.businessName.trim() : '';
    if (!s || typeof s.businessId !== 'string' || !s.businessId || !name) errs.push('Aviso patrocinado precisa de uma empresa.');
    else if (s.bonus !== true) errs.push('Nesta fase o patrocinado só existe como bonificação (sem cobrança).');
    if (name && body.length + sponsoredSuffix(name).length > BODY_MAX) errs.push(`Com o rótulo "Patrocinado", o texto passa de ${BODY_MAX} caracteres.`);
  } else {
    if (d.sponsor) errs.push('Só aviso patrocinado leva empresa.');
    if (body.length > BODY_MAX) errs.push(`O texto passa de ${BODY_MAX} caracteres.`);
  }
  return errs;
};

// ───────── Elegibilidade por aparelho ─────────

export interface DeviceInfo {
  id: string;
  topics?: string[];
  cityId?: string | null;
  follow?: string[];
  quiet?: QuietHours;
  ads?: AdsConsent | null;
  /** Campos do servidor */
  sentDay?: string;
  sentToday?: number;
  recent?: { at: string; kind: QueueKind }[];
  pausedUntil?: string;
}

export type ExcludeReason = 'consentimento' | 'tema' | 'cidade' | 'pausado' | 'limite_diario' | 'limite_patrocinada' | 'silencio';

const BRT_MS = 3 * 3600000;
export const dayBRT = (now: number) => new Date(now - BRT_MS).toISOString().slice(0, 10);
export const hourBRT = (now: number) => new Date(now - BRT_MS).getUTCHours();
export const inQuiet = (q: QuietHours, hour: number) => (q.from > q.to ? hour >= q.from || hour < q.to : hour >= q.from && hour < q.to);

/** Devolve o motivo de NÃO enviar a este aparelho, ou null se pode. `ignoreQuiet` serve para estimar sem olhar a hora. */
export const excludeReason = (
  it: Pick<QueueItem, 'kind' | 'audience'>, dev: DeviceInfo, now: number, opts: { ignoreQuiet?: boolean } = {},
): ExcludeReason | null => {
  const sponsored = it.kind === 'patrocinada';
  if (sponsored && !adsAllowed({ ads: dev.ads ?? null } as NotifPrefs)) return 'consentimento';
  if (!sponsored && it.audience.topic !== 'todos' && !(dev.topics || []).includes(it.audience.topic)) return 'tema';
  if (it.audience.cities.length) {
    const mine = new Set([dev.cityId, ...(dev.follow || [])].filter(Boolean) as string[]);
    if (!it.audience.cities.some(c => mine.has(c))) return 'cidade';
  }
  if (dev.pausedUntil && Date.parse(dev.pausedUntil) > now) return 'pausado';
  if (dev.sentDay === dayBRT(now) && (dev.sentToday || 0) >= DEVICE_MAX_PER_DAY) return 'limite_diario';
  if (sponsored) {
    const lim = now - SPONSORED_MIN_DAYS * 86400000;
    if ((dev.recent || []).some(r => r.kind === 'patrocinada' && Date.parse(r.at) > lim)) return 'limite_patrocinada';
  }
  if (!opts.ignoreQuiet && inQuiet(dev.quiet || { from: 22, to: 8 }, hourBRT(now))) return 'silencio';
  return null;
};

export interface Estimate { total: number; eligible: number; excluded: Partial<Record<ExcludeReason, number>> }

/** Quantos aparelhos receberiam (contagem real da base, sem projeção). */
export const estimateAudience = (it: Pick<QueueItem, 'kind' | 'audience'>, devices: DeviceInfo[], now: number, opts: { ignoreQuiet?: boolean } = {}): Estimate => {
  const out: Estimate = { total: devices.length, eligible: 0, excluded: {} };
  for (const d of devices) {
    const r = excludeReason(it, d, now, opts);
    if (r) out.excluded[r] = (out.excluded[r] || 0) + 1; else out.eligible++;
  }
  return out;
};

/** Campos do servidor do aparelho depois de um envio (contador do dia e últimos envios). */
export const afterSend = (dev: DeviceInfo, kind: QueueKind, now: number) => {
  const today = dayBRT(now);
  return {
    sentDay: today,
    sentToday: (dev.sentDay === today ? dev.sentToday || 0 : 0) + 1,
    recent: [...(dev.recent || []), { at: new Date(now).toISOString(), kind }].slice(-10),
  };
};
