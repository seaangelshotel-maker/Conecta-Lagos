/**
 * Fila única de notificações (puro, sem Firebase): tipos, estados, validação, elegibilidade por aparelho.
 * Usado pelo painel (Lagos GO Ads, prévia e estimativa) e pelo servidor (envio) — a regra é uma só.
 *
 * Beta: campanha patrocinada só existe como BONIFICAÇÃO (sem crédito, sem cobrança), criada e aprovada pelo admin.
 */
import type { AutoMeta } from './notifCandidates';
import {
  GateNotice, DeviceInfo, ExcludeReason, SendClass, DAILY_MAX, PROMO_MIN_DAYS, gateReason, selectTargets, subjectFromLink,
} from './notifGate';

export { afterSend, dayBRT, hourBRT, inQuiet } from './notifGate';
export type { DeviceInfo, ExcludeReason } from './notifGate';

export type QueueKind = 'servico' | 'editorial' | 'organica' | 'patrocinada';
export type QueueStatus = 'rascunho' | 'aguardando' | 'aprovado' | 'enviando' | 'enviado' | 'rejeitado' | 'cancelado';
export const QUEUE_KINDS: QueueKind[] = ['servico', 'editorial', 'organica', 'patrocinada'];
export const AUDIENCE_TOPICS = ['todos', 'cupons', 'materias', 'eventos', 'ajuda'] as const;
export type AudienceTopic = typeof AUDIENCE_TOPICS[number];

export const TITLE_MAX = 80;
export const BODY_MAX = 240;
/** Beta: no máximo 1 patrocinada por aparelho a cada 10 dias (o mais rígido entre as regras combinadas). */
export const SPONSORED_MIN_DAYS = PROMO_MIN_DAYS;
/** Teto ABSOLUTO de avisos por aparelho por dia, somando todos os tipos (essenciais inclusos). */
export const DEVICE_MAX_PER_DAY = DAILY_MAX;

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
  /** Presente só quando a rotina automática (modo revisar) propôs o item. */
  auto?: AutoMeta;
  cancelReason?: string;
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

// ───────── Elegibilidade por aparelho (as regras moram no portão único: services/notifGate.ts) ─────────

export const classOfQueueKind = (k: QueueKind): SendClass => k === 'servico' ? 'essencial' : k === 'patrocinada' ? 'promocional' : 'informativo';

/** Item da fila na linguagem do portão. A chave identifica o item: o mesmo aviso nunca vai duas vezes ao mesmo aparelho. */
export const queueNotice = (it: Pick<QueueItem, 'kind' | 'audience' | 'link'> & { id?: string; title?: string }): GateNotice => ({
  cls: classOfQueueKind(it.kind), kind: it.kind, key: `q:${it.id ?? 'prévia'}`, subject: subjectFromLink(it.link), title: it.title,
  topic: it.kind === 'patrocinada' ? undefined : it.audience.topic, cities: it.audience.cities, needsAdsConsent: it.kind === 'patrocinada',
});

/** Devolve o motivo de NÃO enviar a este aparelho, ou null se pode. `ignoreQuiet` serve para estimar sem olhar a hora. */
export const excludeReason = (
  it: Pick<QueueItem, 'kind' | 'audience'> & { id?: string; link?: string; title?: string }, dev: DeviceInfo, now: number, opts: { ignoreQuiet?: boolean } = {},
): ExcludeReason | null => gateReason(queueNotice({ ...it, link: it.link ?? '/' }), dev, now, opts);

export interface Estimate { total: number; eligible: number; excluded: Partial<Record<ExcludeReason, number>> }

/** Quantos aparelhos receberiam (contagem real da base, sem projeção), já com a cota por conta. */
export const estimateAudience = (it: Pick<QueueItem, 'kind' | 'audience'> & { id?: string; link?: string }, devices: DeviceInfo[], now: number, opts: { ignoreQuiet?: boolean } = {}): Estimate => {
  const s = selectTargets(queueNotice({ ...it, link: it.link ?? '/' }), devices, now, opts);
  return { total: s.total, eligible: s.targets.length, excluded: s.excluded };
};
