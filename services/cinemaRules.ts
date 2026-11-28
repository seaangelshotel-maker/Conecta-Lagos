import type { CinemaFilm, CinemaSession } from '../data/cinema';

const TZ = 'America/Sao_Paulo';

/** Data (AAAA-MM-DD) e hora (HH:MM) de agora em Brasília. */
export const nowInSaoPaulo = (now: Date = new Date()): { day: string; time: string } => {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const g = (t: string) => p.find(x => x.type === t)?.value || '';
  return { day: `${g('year')}-${g('month')}-${g('day')}`, time: `${g('hour')}:${g('minute')}` };
};

/** Filmes com horários de hoje, ou null se o dia de hoje não foi conferido (programação de cinema muda toda semana). */
export const filmsForToday = (days: Record<string, CinemaFilm[]>, now: Date = new Date()): CinemaFilm[] | null => days[nowInSaoPaulo(now).day] ?? null;

/** A lista da semana só vale por 8 dias depois da conferência. */
export const weekListIsFresh = (checkedAt: string, now: Date = new Date()): boolean => {
  const t = new Date(checkedAt).getTime();
  return Number.isFinite(t) && now.getTime() - t >= 0 && now.getTime() - t <= 8 * 24 * 3600 * 1000;
};

export interface UpcomingFilm { film: CinemaFilm; sessions: (CinemaSession & { upcoming: string[] })[] }

/** Filmes com ao menos uma sessão que ainda não começou, ordenados pelo próximo horário. */
export const upcomingFilms = (films: CinemaFilm[], nowTime: string): UpcomingFilm[] => {
  const out: (UpcomingFilm & { next: string })[] = [];
  for (const film of films) {
    const sessions = film.sessions
      .map(s => ({ ...s, upcoming: s.times.filter(t => t >= nowTime) }))
      .filter(s => s.upcoming.length > 0)
      .sort((a, b) => a.upcoming[0].localeCompare(b.upcoming[0]));
    if (!sessions.length) continue;
    const next = sessions.flatMap(s => s.upcoming).sort()[0];
    out.push({ film, sessions, next });
  }
  return out.sort((a, b) => a.next.localeCompare(b.next)).map(({ film, sessions }) => ({ film, sessions }));
};

export const KIND_LABEL: Record<CinemaSession['kind'], string> = { DUB: 'Dublado', LEG: 'Legendado', NAC: 'Nacional' };

/** Classificação indicativa → cor (padrão brasileiro). */
export const ratingTone = (r: string): string => {
  if (r === 'Livre') return 'bg-emerald-500 text-white';
  if (r === '10') return 'bg-sky-500 text-white';
  if (r === '12') return 'bg-amber-400 text-slate-900';
  if (r === '14') return 'bg-orange-500 text-white';
  if (r === '16') return 'bg-red-600 text-white';
  return 'bg-slate-900 text-white';
};

export const formatDayBR = (day: string): string => { const [y, m, d] = day.split('-'); return `${d}/${m}/${y}`; };
