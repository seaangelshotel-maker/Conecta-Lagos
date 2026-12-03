/**
 * Portão único de frequência (puro, sem Firebase).
 * TODO envio de notificação do Lagos GO — lembrete pessoal, aviso manual, fila editorial/orgânica/patrocinada —
 * passa por aqui. Uma regra só, valendo para qualquer caminho.
 *
 * Classes:
 *  - essencial: o que a pessoa pediu ou perde o prazo (lembrete de evento/cupom, serviço, aviso urgente do admin).
 *  - informativo: novidade útil (evento, matéria, informação da cidade).
 *  - promocional: patrocinada/oferta (só com consentimento próprio).
 *
 * Teto ABSOLUTO: 2 avisos por aparelho por dia, somando todas as classes (essencial incluso).
 * Informativo: 1 por dia e 4 por semana (2 por semana se a pessoa escolheu "menos avisos").
 * Promocional: 1 a cada 10 dias, e nunca no mesmo dia de um informativo.
 * Silêncio (padrão 22h–8h de Brasília) vale para todas as classes. Mesmo assunto não repete em 7 dias.
 */
import { adsAllowed } from './notifPrefs';
import type { AdsConsent, NotifFreq, NotifProfile, QuietHours } from './notifPrefs';

export type SendClass = 'essencial' | 'informativo' | 'promocional';

/** Teto absoluto por aparelho por dia (todas as classes). */
export const DAILY_MAX = 2;
export const INFORMATIVE_PER_DAY = 1;
export const INFORMATIVE_PER_WEEK = 4;
export const INFORMATIVE_PER_WEEK_LESS = 2;
export const PROMO_MIN_DAYS = 10;
export const SUBJECT_REPEAT_DAYS = 7;
/** Título muito parecido com um enviado há pouco (mesmo aviso reescrito) também é barrado. */
export const SIMILAR_DAYS = 3;
export const SIMILAR_MIN = 0.7;
/** Quantos envios recentes cada aparelho guarda (histórico curto, no próprio documento). */
export const RECENT_KEEP = 16;

export interface RecentSend { at: string; kind: string; cls?: SendClass; key?: string; subject?: string; sig?: string }

export interface DeviceInfo {
  id: string;
  uid?: string;
  topics?: string[];
  profile?: NotifProfile | null;
  cityId?: string | null;
  follow?: string[];
  dest?: string[];
  interests?: string[];
  /** Consentimento próprio da personalização por comportamento (o app grava). */
  behavior?: { on: boolean; at: string; v: string; origin: string } | null;
  /** Aberturas por tipo nos últimos 60 dias (só o servidor grava, e só com consentimento + recurso habilitado). */
  affinity?: Record<string, number>;
  quiet?: QuietHours;
  freq?: NotifFreq;
  ads?: AdsConsent | null;
  /** Campos do servidor */
  sentDay?: string;
  sentToday?: number;
  recent?: RecentSend[];
  pausedUntil?: string;
  /** Pausa por cansaço (servidor): vale só para informativo e promocional; o essencial (lembrete pedido) continua. */
  fatigueUntil?: string;
  /** Desde quando a abertura dos avisos neste aparelho é medida (o app grava). Sem isso, nunca há pausa por cansaço. */
  opensFrom?: string;
}

/** O que vai ser enviado, na linguagem do portão. `key` identifica este aviso (nunca vai duas vezes ao mesmo aparelho). */
export interface GateNotice {
  cls: SendClass;
  kind: string;
  key: string;
  /** Assunto (ex.: "/eventos/abc"). Vazio = sem checagem de repetição. */
  subject?: string;
  /** Título (serve para barrar aviso reescrito, quase igual a um recente). */
  title?: string;
  /** Tema que o aparelho precisa ter ligado; vazio ou "todos" = qualquer. */
  topic?: string;
  /** Cidades do público; vazio = todas. */
  cities?: string[];
  /** Exige o consentimento de ofertas vigente. */
  needsAdsConsent?: boolean;
}

export type ExcludeReason =
  | 'consentimento' | 'tema' | 'cidade' | 'pausado' | 'fadiga' | 'ja_enviado'
  | 'limite_diario' | 'limite_informativo' | 'limite_semanal'
  | 'limite_patrocinada' | 'promocional_no_dia' | 'assunto_repetido' | 'muito_parecido' | 'silencio';

const BRT_MS = 3 * 3600000;
export const dayBRT = (now: number) => new Date(now - BRT_MS).toISOString().slice(0, 10);
export const hourBRT = (now: number) => new Date(now - BRT_MS).getUTCHours();
export const inQuiet = (q: QuietHours, hour: number) => (q.from > q.to ? hour >= q.from || hour < q.to : hour >= q.from && hour < q.to);

/** Classe de um envio antigo (que não gravou a classe): deduzida do tipo. */
export const classOfKind = (kind: string): SendClass => kind === 'patrocinada' ? 'promocional' : kind === 'servico' || kind === 'lembrete' ? 'essencial' : 'informativo';
const clsOf = (r: RecentSend): SendClass => r.cls ?? classOfKind(r.kind);

/** Assunto a partir do link: só caminhos específicos (2+ trechos, ex.: /eventos/abc). Lista ou home não contam. */
export const subjectFromLink = (link: string): string | undefined => {
  const path = String(link || '').split(/[?#]/)[0].replace(/\/+$/, '');
  return path.split('/').filter(Boolean).length >= 2 ? path : undefined;
};

const stamp = (r: RecentSend) => Date.parse(r.at);

/** Assinatura do título: palavras sem acento nem pontuação (até 8), para comparar avisos parecidos. */
export const titleSig = (t: string): string => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 2).slice(0, 8).join(' ');
/** Parecidos = muitas palavras em comum (mínimo de 3 palavras de cada lado, para não confundir títulos curtos). */
export const similarSig = (a: string, b: string): boolean => {
  const A = new Set(a.split(' ').filter(Boolean)), B = new Set(b.split(' ').filter(Boolean));
  if (A.size < 3 || B.size < 3) return false;
  let inter = 0; A.forEach(w => { if (B.has(w)) inter++; });
  return inter / (A.size + B.size - inter) >= SIMILAR_MIN;
};

/** Envios de hoje (Brasília). Contador antigo (sentToday) cobre aparelhos sem histórico detalhado. */
const todayList = (d: DeviceInfo, now: number) => (d.recent || []).filter(r => dayBRT(stamp(r)) === dayBRT(now));
const todayTotal = (d: DeviceInfo, now: number) => Math.max(todayList(d, now).length, d.sentDay === dayBRT(now) ? d.sentToday || 0 : 0);

/** Devolve o motivo de NÃO enviar a este aparelho, ou null se pode. `ignoreQuiet` serve para estimar sem olhar a hora. */
export const gateReason = (n: GateNotice, d: DeviceInfo, now: number, opts: { ignoreQuiet?: boolean } = {}): ExcludeReason | null => {
  if (n.needsAdsConsent && !adsAllowed({ ads: d.ads ?? null } as any)) return 'consentimento';
  if (n.topic && n.topic !== 'todos' && !(d.topics || []).includes(n.topic)) return 'tema';
  if (n.cities?.length) {
    // Quem planeja viajar é alcançado pelas cidades de DESTINO que escolheu; os demais, pela cidade onde estão.
    const mine = new Set([d.profile === 'planejando' ? undefined : d.cityId, ...(d.profile === 'planejando' ? d.dest || [] : []), ...(d.follow || [])].filter(Boolean) as string[]);
    if (!n.cities.some(c => mine.has(c))) return 'cidade';
  }
  if (d.pausedUntil && Date.parse(d.pausedUntil) > now) return 'pausado';
  if (n.cls !== 'essencial' && d.fatigueUntil && Date.parse(d.fatigueUntil) > now) return 'fadiga';
  const recent = d.recent || [];
  if (recent.some(r => r.key === n.key)) return 'ja_enviado';
  if (todayTotal(d, now) >= DAILY_MAX) return 'limite_diario';

  const today = todayList(d, now);
  if (n.cls === 'informativo') {
    if (today.some(r => clsOf(r) === 'promocional')) return 'promocional_no_dia';
    if (today.some(r => clsOf(r) === 'informativo')) return 'limite_informativo';
    const week = recent.filter(r => clsOf(r) === 'informativo' && stamp(r) > now - 7 * 86400000).length;
    if (week >= (d.freq === 'menos' ? INFORMATIVE_PER_WEEK_LESS : INFORMATIVE_PER_WEEK)) return 'limite_semanal';
  }
  if (n.cls === 'promocional') {
    if (recent.some(r => clsOf(r) === 'promocional' && stamp(r) > now - PROMO_MIN_DAYS * 86400000)) return 'limite_patrocinada';
    if (today.some(r => clsOf(r) !== 'essencial')) return 'promocional_no_dia';
  }
  if (n.cls !== 'essencial' && n.subject && recent.some(r => r.subject === n.subject && stamp(r) > now - SUBJECT_REPEAT_DAYS * 86400000)) return 'assunto_repetido';
  if (n.cls !== 'essencial' && n.title) {
    const sig = titleSig(n.title);
    if (sig && recent.some(r => r.sig && stamp(r) > now - SIMILAR_DAYS * 86400000 && similarSig(sig, r.sig))) return 'muito_parecido';
  }
  if (!opts.ignoreQuiet && inQuiet(d.quiet || { from: 22, to: 8 }, hourBRT(now))) return 'silencio';
  return null;
};

/**
 * Uma conta com vários aparelhos tem UMA cota: o histórico de cada aparelho passa a ser a soma dos da conta.
 * Aparelhos sem conta (uid) ficam como estão.
 */
export const mergeAccountHistory = (devices: DeviceInfo[]): DeviceInfo[] => {
  const byUid = new Map<string, RecentSend[]>();
  for (const d of devices) {
    if (!d.uid) continue;
    byUid.set(d.uid, [...(byUid.get(d.uid) || []), ...(d.recent || [])]);
  }
  return devices.map(d => {
    if (!d.uid) return d;
    const seen = new Set<string>();
    const all = (byUid.get(d.uid) || []).filter(r => { const k = `${r.at}|${r.key || r.kind}`; if (seen.has(k)) return false; seen.add(k); return true; });
    return { ...d, recent: all };
  });
};

export interface Selection { total: number; targets: DeviceInfo[]; excluded: Partial<Record<ExcludeReason, number>> }

/** Quem pode receber agora (já com a cota por conta), com a contagem dos excluídos por motivo. */
export const selectTargets = (n: GateNotice, devices: DeviceInfo[], now: number, opts: { ignoreQuiet?: boolean } = {}): Selection => {
  const out: Selection = { total: devices.length, targets: [], excluded: {} };
  const merged = mergeAccountHistory(devices);
  merged.forEach((d, i) => {
    const r = gateReason(n, d, now, opts);
    if (r) out.excluded[r] = (out.excluded[r] || 0) + 1; else out.targets.push(devices[i]);
  });
  return out;
};

/** Campos do servidor do aparelho depois de reservar/enviar (contador do dia e histórico). */
export const afterSend = (d: DeviceInfo, n: Pick<GateNotice, 'kind' | 'cls' | 'key' | 'subject' | 'title'>, now: number) => {
  const day = dayBRT(now);
  const entry: RecentSend = { at: new Date(now).toISOString(), kind: n.kind, cls: n.cls, key: n.key, ...(n.subject ? { subject: n.subject } : {}), ...(n.title ? { sig: titleSig(n.title) } : {}) };
  return {
    sentDay: day,
    sentToday: (d.sentDay === day ? d.sentToday || 0 : 0) + 1,
    recent: [...(d.recent || []), entry].slice(-RECENT_KEEP),
  };
};

/** Desfaz a reserva de um envio que não saiu (falha do FCM): tira o registro e devolve a vaga do dia. */
export const undoSend = (d: DeviceInfo, key: string) => {
  const mine = (d.recent || []).find(r => r.key === key);
  const recent = (d.recent || []).filter(r => r.key !== key);
  const sameDay = !!mine && d.sentDay === dayBRT(stamp(mine));
  return { recent, sentToday: sameDay ? Math.max(0, (d.sentToday || 0) - 1) : d.sentToday || 0, ...(d.sentDay ? { sentDay: d.sentDay } : {}) };
};
