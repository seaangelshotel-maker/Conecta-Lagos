/** Contagem anônima da página /links (só números somados por dia, sem identificar ninguém). */
import { auth } from './firebase';

const post = (body: Record<string, unknown>) => {
  try { fetch('/api/email?action=links-hit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(() => undefined); } catch { /* ok */ }
};

export const trackLinkView = () => {
  let unique = false;
  try { if (!localStorage.getItem('lagosgo_links_seen_v1')) { localStorage.setItem('lagosgo_links_seen_v1', '1'); unique = true; } } catch { /* sem storage: conta só a visita */ }
  post({ kind: 'view', unique });
};
export const trackIosPage = () => post({ kind: 'ios_page' });
export const trackLinkClick = (target: 'site' | 'play' | 'ios' | 'wa') => post({ kind: 'click', target });

export interface LinkRow { day: string; views: number; uniques: number; site: number; play: number; ios: number; wa: number }
export interface LinkOverview { days: number; total: Record<string, number>; today: Omit<LinkRow, 'day'>; daily: LinkRow[] }

export const getLinkStats = async (): Promise<LinkOverview> => {
  const t = await auth.currentUser?.getIdToken();
  if (!t) throw new Error('Entre na sua conta de administrador.');
  const r = await fetch('/api/email?action=links-stats', { method: 'POST', headers: { Authorization: `Bearer ${t}` } });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error || 'Falha ao carregar os números.');
  return j;
};
