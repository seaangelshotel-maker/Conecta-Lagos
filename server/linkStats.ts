/** Contagem anônima da página /links: visitas e cliques por botão, somados por dia (sem IP, sem identificação). Coleção só do servidor: link_stats/{AAAA-MM-DD}. */
import type { Firestore } from 'firebase-admin/firestore';
import { FieldValue } from 'firebase-admin/firestore';

export const LINK_TARGETS = ['site', 'play', 'ios', 'wa'] as const;
export type LinkTarget = typeof LINK_TARGETS[number];
const dayOf = (now: number) => new Date(now - 3 * 3600000).toISOString().slice(0, 10); // dia de Brasília

/** kind: home (abriu a tela inicial do Lagos GO; app=true se veio do app), view (abriu /links), ios_page (abriu o passo a passo do iPhone), click (botão). unique = primeira visita naquele aparelho. */
export const recordHit = async (db: Firestore, b: { kind?: unknown; target?: unknown; unique?: unknown; app?: unknown }, now = Date.now()): Promise<boolean> => {
  const kind = String(b.kind || '');
  const upd: Record<string, any> = {};
  if (kind === 'view') { upd.views = FieldValue.increment(1); if (b.unique === true) upd.uniques = FieldValue.increment(1); }
  else if (kind === 'home') { upd.home_views = FieldValue.increment(1); if (b.unique === true) upd.home_uniques = FieldValue.increment(1); if (b.app === true) upd.home_app = FieldValue.increment(1); }
  else if (kind === 'ios_page') upd.ios_page = FieldValue.increment(1);
  else if (kind === 'click' && (LINK_TARGETS as readonly string[]).includes(String(b.target))) upd[`click_${b.target}`] = FieldValue.increment(1);
  else return false;
  await db.collection('link_stats').doc(dayOf(now)).set({ day: dayOf(now), ...upd }, { merge: true });
  return true;
};

export const linkOverview = async (db: Firestore, days = 30, now = Date.now()) => {
  const since = dayOf(now - (days - 1) * 86400000);
  const snap = await db.collection('link_stats').where('day', '>=', since).get();
  const rows = snap.docs.map(d => d.data() as any).sort((a, b) => String(b.day).localeCompare(String(a.day)));
  const sum = (k: string) => rows.reduce((t, r) => t + (Number(r[k]) || 0), 0);
  const total = { views: sum('views'), uniques: sum('uniques'), ios_page: sum('ios_page'), home_views: sum('home_views'), home_uniques: sum('home_uniques'), home_app: sum('home_app'), ...Object.fromEntries(LINK_TARGETS.map(t => [t, sum(`click_${t}`)])) } as Record<string, number>;
  const today = rows.find(r => r.day === dayOf(now)) || {};
  return {
    days, total,
    today: { views: Number(today.views) || 0, uniques: Number(today.uniques) || 0, home_views: Number(today.home_views) || 0, home_uniques: Number(today.home_uniques) || 0, ...Object.fromEntries(LINK_TARGETS.map(t => [t, Number(today[`click_${t}`]) || 0])) },
    daily: rows.slice(0, days).map(r => ({ day: r.day, views: Number(r.views) || 0, uniques: Number(r.uniques) || 0, home_views: Number(r.home_views) || 0, home_uniques: Number(r.home_uniques) || 0, ...Object.fromEntries(LINK_TARGETS.map(t => [t, Number(r[`click_${t}`]) || 0])) })),
  };
};
