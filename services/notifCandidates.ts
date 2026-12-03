/**
 * Automação ORGÂNICA — detectores, candidatos, pontuação e simulação. Regras puras (sem Firebase, sem envio).
 *
 * Um DETECTOR olha o que existe no app (eventos, cupons, matérias, Ajuda) e propõe CANDIDATOS a aviso.
 * Cada candidato recebe uma nota de relevância de 0 a 100 por aparelho; só passa de 60 (LIMIAR).
 * Depois, o portão único (notifGate) decide se pode mesmo ir: teto diário, cotas, silêncio, repetição.
 * A SIMULAÇÃO roda tudo isso sobre os aparelhos reais SEM enviar e SEM gravar nada.
 *
 * Independência do Ads: tudo aqui é "organica" (informativo). Cupons/matérias patrocinados nunca viram candidato.
 */
import { affinityBonus, behaviorAllowed } from './notifBehavior';
import type { AppEvent, BlogPost, Coupon, Opportunity } from '../types';
import { addDays, filterEvents, isPublic, periodRange, sortByDate, cityLabel } from './eventRules.js';
import { isCouponLive } from './weeklyDigest.js';
import { dateBRT } from './reminderRules.js';
import {
  DeviceInfo, GateNotice, ExcludeReason, afterSend, gateReason, mergeAccountHistory, subjectFromLink,
} from './notifGate.js';

export const SCORE_THRESHOLD = 60;
/** Janela de "novidade": quantos dias para trás uma matéria/oportunidade/evento novo ainda conta como novo. */
export const FRESH_DAYS = 2;

export type DetectorId = 'evento_hoje' | 'evento_fim_semana' | 'cupom_vence' | 'materia' | 'novidade' | 'ajuda';
export const DETECTOR_LABEL: Record<DetectorId, string> = {
  evento_hoje: 'Evento hoje', evento_fim_semana: 'Eventos do fim de semana', cupom_vence: 'Cupom que vence',
  materia: 'Matéria nova', novidade: 'Novidade no município', ajuda: 'Ajuda colaborativa',
};
/** Nota-base de cada tipo (a tabela aprovada no plano). */
export const BASE_SCORE: Record<DetectorId, number> = {
  evento_hoje: 80, cupom_vence: 75, evento_fim_semana: 65, materia: 55, novidade: 50, ajuda: 45,
};
const TOPIC: Record<DetectorId, string> = {
  evento_hoje: 'eventos', evento_fim_semana: 'eventos', cupom_vence: 'cupons', materia: 'materias', novidade: 'eventos', ajuda: 'ajuda',
};
/** Que tipo de aviso combina com cada perfil declarado. */
const PROFILE_FIT: Record<string, DetectorId[]> = {
  morador: ['novidade', 'ajuda', 'materia', 'cupom_vence'],
  visitante: ['evento_hoje', 'evento_fim_semana', 'cupom_vence', 'materia'],
  planejando: ['evento_fim_semana', 'materia', 'novidade'],
};

export interface Candidate {
  /** Identidade estável: o mesmo assunto no mesmo dia gera sempre o mesmo id (nunca duplica). */
  id: string;
  detector: DetectorId;
  title: string;
  body: string;
  link: string;
  topic: string;
  /** Cidades do assunto; vazio = região toda. */
  cities: string[];
  /** Palavras que o aparelho pode ter declarado como interesse (categoria do evento/matéria). */
  tags: string[];
  base: number;
  /** Quando é um resumo de vários itens parecidos, os ids originais. */
  groupedFrom: string[];
}

export interface DetectInput {
  events: AppEvent[]; coupons: Coupon[]; posts: BlogPost[]; opportunities: Opportunity[]; now: number;
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const uniq = <T,>(a: T[]) => Array.from(new Set(a));
const cut = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`);
const names = (ids: string[]) => uniq(ids).map(cityLabel).filter(Boolean);
const joinPt = (a: string[]) => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} e ${a[a.length - 1]}`);

// ───────── Detectores ─────────

const eventsToday = (events: AppEvent[], today: string): Candidate[] => {
  const list = events.filter(isPublic).filter(e => e.startDate === today);
  return list.map(e => ({
    id: `org:evento_hoje:${e.id}:${today}`, detector: 'evento_hoje' as const,
    title: cut(`Hoje: ${e.title}`, 80),
    body: cut([e.startTime ? `Às ${e.startTime}` : '', e.locationName || cityLabel(e.cityId)].filter(Boolean).join(' · ') || 'Toque para ver horário e local.', 240),
    link: `/eventos/${e.id}`, topic: TOPIC.evento_hoje, cities: [e.cityId].filter(Boolean), tags: [e.category].filter(Boolean) as string[],
    base: BASE_SCORE.evento_hoje, groupedFrom: [e.id],
  }));
};

/** Só quinta e sexta (BRT): o aviso é para quem ainda vai planejar o fim de semana. */
const eventsWeekend = (events: AppEvent[], today: string, now: number): Candidate[] => {
  const dow = new Date(`${today}T12:00:00Z`).getUTCDay();
  if (dow !== 4 && dow !== 5) return [];
  const range = periodRange('weekend', today);
  if (!range) return [];
  const list = sortByDate(filterEvents(events.filter(isPublic), { period: 'weekend' }, today)).filter(e => e.startDate !== today);
  void now;
  return list.length ? [group('evento_fim_semana', list.map(e => ({ id: e.id, city: e.cityId, tags: [e.category], title: e.title })), `org:evento_fim_semana:${range[0]}`, '/eventos')] : [];
};

const couponsExpiring = (coupons: Coupon[], today: string, tomorrow: string, now: number): Candidate[] => {
  const list = coupons.filter(c => isCouponLive(c, now) && [today, tomorrow].includes(String(c.expiryDate).slice(0, 10)));
  if (!list.length) return [];
  const hoje = list.some(c => String(c.expiryDate).slice(0, 10) === today);
  return [{
    id: `org:cupom_vence:${today}`, detector: 'cupom_vence',
    title: list.length === 1 ? `Cupom ${hoje ? 'vence hoje' : 'vence amanhã'}: ${cut(list[0].title, 50)}` : `${list.length} cupons vencem ${hoje ? 'hoje e amanhã' : 'amanhã'}`,
    body: list.length === 1 ? cut(`${list[0].companyName}. Garanta o seu antes de acabar.`, 240) : cut(`Veja os cupons de ${joinPt(uniq(list.map(c => c.companyName)).slice(0, 3))} antes de acabar.`, 240),
    link: '/', topic: TOPIC.cupom_vence, cities: [], tags: uniq(list.map(c => c.category).filter(Boolean)),
    base: BASE_SCORE.cupom_vence, groupedFrom: list.map(c => c.id),
  }];
};

const withinFresh = (iso: string | undefined, today: string): boolean => {
  const d = String(iso || '').slice(0, 10);
  return !!d && d <= today && d >= addDays(today, -FRESH_DAYS);
};

const newPosts = (posts: BlogPost[], today: string): Candidate[] => {
  const list = posts.filter(p => (p.status ?? 'published') === 'published' && !p.sponsored && !(p.scheduledFor && p.scheduledFor > today) && withinFresh(p.date, today));
  if (!list.length) return [];
  if (list.length === 1) {
    const p = list[0];
    return [{
      id: `org:materia:${p.id}`, detector: 'materia', title: cut(p.title, 80), body: cut(p.excerpt || 'Leia a matéria no Lagos GO.', 240),
      link: `/blog/${p.id}`, topic: TOPIC.materia, cities: [], tags: [p.category, p.subcategory].filter(Boolean) as string[], base: BASE_SCORE.materia, groupedFrom: [p.id],
    }];
  }
  return [{
    id: `org:materia:grupo:${today}`, detector: 'materia', title: `${list.length} matérias novas no Lagos GO`, body: cut(list.slice(0, 3).map(p => p.title).join(' · '), 240),
    link: '/blog', topic: TOPIC.materia, cities: [], tags: uniq(list.map(p => p.category).filter(Boolean)), base: BASE_SCORE.materia, groupedFrom: list.map(p => p.id),
  }];
};

/** Evento novo cadastrado (publicado nos últimos dias) para uma data ainda por vir: novidade do município. */
const newEvents = (events: AppEvent[], today: string, already: Set<string>): Candidate[] => {
  const list = events.filter(isPublic).filter(e => withinFresh(e.approvedAt || e.createdAt, today) && e.startDate > today && !already.has(e.id));
  if (!list.length) return [];
  return [group('novidade', list.map(e => ({ id: e.id, city: e.cityId, tags: [e.category], title: e.title })), `org:novidade:${today}`, '/eventos')];
};

const newHelp = (ops: Opportunity[], today: string): Candidate[] => {
  const list = ops.filter(o => o.status === 'published' && withinFresh(o.createdAt, today));
  if (!list.length) return [];
  if (list.length === 1) {
    const o = list[0];
    return [{
      id: `org:ajuda:${o.id}`, detector: 'ajuda', title: cut(o.title, 80), body: cut(`${o.posterName}${o.cityName ? ` · ${o.cityName}` : ''}. Veja como ajudar.`, 240),
      link: `/ajuda/${o.id}`, topic: TOPIC.ajuda, cities: [o.cityId].filter(Boolean) as string[], tags: [o.category].filter(Boolean), base: BASE_SCORE.ajuda, groupedFrom: [o.id],
    }];
  }
  return [{
    id: `org:ajuda:grupo:${today}`, detector: 'ajuda', title: `${list.length} novos pedidos na Ajuda Colaborativa`, body: cut(list.slice(0, 3).map(o => o.title).join(' · '), 240),
    link: '/ajuda', topic: TOPIC.ajuda, cities: uniq(list.map(o => o.cityId).filter(Boolean) as string[]), tags: uniq(list.map(o => o.category).filter(Boolean)), base: BASE_SCORE.ajuda, groupedFrom: list.map(o => o.id),
  }];
};

/** Vários itens parecidos viram UM candidato (um aviso só, nunca uma rajada). */
function group(detector: DetectorId, items: { id: string; city?: string; tags: (string | undefined)[]; title: string }[], id: string, link: string): Candidate {
  const cities = uniq(items.map(i => i.city).filter(Boolean) as string[]);
  const n = items.length;
  const label = detector === 'novidade' ? (n === 1 ? 'Novo evento' : `${n} novos eventos`) : (n === 1 ? 'Evento no fim de semana' : `${n} eventos no fim de semana`);
  const where = names(cities);
  const title = n === 1 ? cut(`${label}: ${items[0].title}`, 80) : cut(`${label}${where.length ? ` em ${joinPt(where.slice(0, 3))}` : ''}`, 80);
  const body = n === 1 ? cut(where.length ? `Em ${where[0]}. Toque para ver data e local.` : 'Toque para ver data e local.', 240) : cut(items.slice(0, 3).map(i => i.title).join(' · '), 240);
  return {
    id, detector, title, body, link: n === 1 ? `/eventos/${items[0].id}` : link, topic: TOPIC[detector], cities,
    tags: uniq(items.flatMap(i => i.tags).filter(Boolean) as string[]), base: BASE_SCORE[detector], groupedFrom: items.map(i => i.id),
  };
}

/** Todos os candidatos de hoje. A mesma entrada gera sempre os mesmos ids. */
export const detectCandidates = (i: DetectInput): Candidate[] => {
  const today = dateBRT(i.now), tomorrow = dateBRT(i.now, 1);
  const hoje = eventsToday(i.events, today);
  const fim = eventsWeekend(i.events, today, i.now);
  // Evento que já tem aviso próprio (hoje / fim de semana) não vira "novidade" de novo.
  const covered = new Set([...hoje, ...fim].flatMap(c => c.groupedFrom));
  return [
    ...hoje, ...fim, ...couponsExpiring(i.coupons, today, tomorrow, i.now), ...newPosts(i.posts, today),
    ...newEvents(i.events, today, covered), ...newHelp(i.opportunities, today),
  ];
};

// ───────── Nota de relevância (0 a 100) ─────────

export interface ScoreParts { base: number; cidade: number; acompanhada: number; perfil: number; interesse: number; fadiga: number; comportamento: number }
export interface Scored { score: number; parts: ScoreParts }

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/** Quantos envios o aparelho recebeu nos últimos 3 dias (cansaço). */
const recentLoad = (d: DeviceInfo, now: number) => (d.recent || []).filter(r => now - Date.parse(r.at) < 3 * 86400000).length;

/** Nota deste candidato para este aparelho. Usa o que a pessoa DECLAROU (perfil, cidades, interesses) e, só com consentimento próprio, um bônus de 0 a +10 pelo que ela ABRIU. Nunca localização; ausência de abertura nunca desconta. */
export const scoreFor = (c: Candidate, d: DeviceInfo, now: number): Scored => {
  const own = new Set([d.profile === 'planejando' ? undefined : d.cityId, ...(d.profile === 'planejando' ? d.dest || [] : [])].filter(Boolean) as string[]);
  const follow = new Set((d.follow || []).filter(Boolean));
  const parts: ScoreParts = {
    base: c.base,
    cidade: c.cities.some(x => own.has(x)) ? 15 : 0,
    acompanhada: !c.cities.some(x => own.has(x)) && c.cities.some(x => follow.has(x)) ? 8 : 0,
    perfil: d.profile && (PROFILE_FIT[d.profile] || []).includes(c.detector) ? 10 : 0,
    interesse: (d.interests || []).some(x => c.tags.some(t => norm(t) === norm(x))) ? 10 : 0,
    fadiga: recentLoad(d, now) >= 3 ? -15 : 0,
    // Só reforço POSITIVO (0 a +10), só com consentimento próprio na versão atual e com afinidade calculada pelo servidor.
    comportamento: behaviorAllowed(d.behavior) ? affinityBonus(d.affinity?.[c.detector]) : 0,
  };
  return { score: clamp(parts.base + parts.cidade + parts.acompanhada + parts.perfil + parts.interesse + parts.fadiga + parts.comportamento), parts };
};

// ───────── Simulação (nada é enviado nem gravado) ─────────

export const noticeOf = (c: Candidate): GateNotice => ({
  cls: 'informativo', kind: 'organica', key: c.id, subject: subjectFromLink(c.link), title: c.title, topic: c.topic, cities: c.cities,
});

export type SimBlock = ExcludeReason | 'nota_baixa';
export interface SimCandidate {
  candidate: Candidate;
  /** Receberiam, na ordem de prioridade do dia, já com o teto e as cotas. */
  wouldReach: number;
  /** Maior nota entre os aparelhos que receberiam (0 se ninguém). */
  topScore: number;
  /** Por que os outros aparelhos ficaram de fora. */
  blocked: Partial<Record<SimBlock, number>>;
  /** Passa para a fila de aprovação: tem pelo menos um aparelho que receberia. */
  proposable: boolean;
}
export interface SimReport { at: string; devices: number; candidates: SimCandidate[]; reachedDevices: number; threshold: number }

const bump = (o: Partial<Record<SimBlock, number>>, k: SimBlock) => { o[k] = (o[k] || 0) + 1; };

/**
 * Roda os candidatos, do mais importante para o menos, sobre cópias dos aparelhos.
 * Cada envio "fingido" consome a cota do aparelho (e da conta), então o segundo informativo do dia
 * já aparece bloqueado, como aconteceria de verdade. Nenhum dado real é alterado.
 */
export const simulate = (candidates: Candidate[], devices: DeviceInfo[], now: number, threshold = SCORE_THRESHOLD, opts: { ignoreQuiet?: boolean } = {}): SimReport => {
  let sim: DeviceInfo[] = devices.map(d => ({ ...d }));
  const reached = new Set<string>();
  const order = [...candidates].sort((a, b) => b.base - a.base || a.id.localeCompare(b.id));
  const out: SimCandidate[] = order.map(c => {
    const n = noticeOf(c);
    const merged = mergeAccountHistory(sim);
    const blocked: Partial<Record<SimBlock, number>> = {};
    const chosen: string[] = [];
    let top = 0;
    merged.forEach((d, i) => {
      const why = gateReason(n, d, now, opts);
      if (why) { bump(blocked, why); return; }
      const s = scoreFor(c, sim[i], now);
      if (s.score < threshold) { bump(blocked, 'nota_baixa'); return; }
      chosen.push(sim[i].id); reached.add(sim[i].id); top = Math.max(top, s.score);
    });
    sim = sim.map(d => (chosen.includes(d.id) ? { ...d, ...afterSend(d, n, now) } : d));
    return { candidate: c, wouldReach: chosen.length, topScore: top, blocked, proposable: chosen.length > 0 };
  });
  return { at: new Date(now).toISOString(), devices: devices.length, candidates: out, reachedDevices: reached.size, threshold };
};

// ───────── Proposta automática na fila ─────────

/** O que fica gravado no item da fila quando a rotina o propõe. Serve para: explicar a origem, vencer no fim do dia e filtrar por nota no envio. */
export interface AutoMeta {
  candidateId: string; detector: DetectorId; base: number; tags: string[]; cities: string[];
  /** Maior nota e quantos aparelhos receberiam na hora da proposta (só informação para quem aprova). */
  score: number; reach: number; runId: string;
  /** Instante (ms) em que a proposta deixa de valer: o fim do dia de Brasília em que nasceu. */
  expiresAt: number;
}

/** Fim do dia (BRT) do instante dado, em ms UTC. */
export const endOfDayBRT = (now: number): number => Date.parse(`${dateBRT(now, 1)}T03:00:00Z`);

/** Reconstrói o candidato a partir do item da fila, para calcular a nota na hora do envio. */
export const candidateOf = (a: AutoMeta, item: { title: string; body: string; link: string; audience: { topic: string } }): Candidate => ({
  id: a.candidateId, detector: a.detector, title: item.title, body: item.body, link: item.link, topic: item.audience.topic,
  cities: a.cities, tags: a.tags, base: a.base, groupedFrom: [],
});
