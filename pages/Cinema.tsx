import React, { useMemo } from 'react';
import { ArrowLeft, Clapperboard, ExternalLink, MapPin, Clock, Sparkles, Instagram, Navigation } from 'lucide-react';
import { SEO } from '../components/SEO';
import { LegalFooter } from '../components/LegalFooter';
import { CINEMA, CINEMA_SNAPSHOT, SHOPPING, SHOPPING_EVENTS, filmUrl, posterUrl } from '../data/cinema';
import { KIND_LABEL, filmsForToday, formatDayBR, nowInSaoPaulo, ratingTone, upcomingFilms, weekListIsFresh } from '../services/cinemaRules';

interface Props { onNavigate: (page: string, params?: any) => void }

const ext = { target: '_blank', rel: 'noopener noreferrer' } as const;

const Poster: React.FC<{ film: { path?: string; title: string }; className?: string }> = ({ film, className = '' }) => {
  const src = posterUrl(film);
  const [failed, setFailed] = React.useState(false);
  return (
    <a href={filmUrl(film)} {...ext} aria-label={`${film.title}: ver no site do cinema`} className={`block overflow-hidden rounded-2xl bg-slate-100 aspect-[2/3] ${className}`}>
      {src && !failed
        ? <img src={src} alt={`Pôster de ${film.title}`} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="w-full h-full object-cover" />
        : <span className="w-full h-full flex items-center justify-center text-slate-300"><Clapperboard size={28} /></span>}
    </a>
  );
};

export const Cinema: React.FC<Props> = ({ onNavigate }) => {
  const now = useMemo(() => new Date(), []);
  const todayFilms = useMemo(() => filmsForToday(CINEMA_SNAPSHOT.days, now), [now]);
  const today = todayFilms !== null;
  const films = useMemo(() => (todayFilms ? upcomingFilms(todayFilms, nowInSaoPaulo(now).time) : []), [todayFilms, now]);
  const showWeek = !today && weekListIsFresh(CINEMA_SNAPSHOT.checkedAt, now) && CINEMA_SNAPSHOT.week.length > 0;
  const checked = new Date(CINEMA_SNAPSHOT.checkedAt);
  const checkedLabel = `${formatDayBR(nowInSaoPaulo(checked).day)} às ${checked.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })}`;
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${SHOPPING.name} ${SHOPPING.address}`)}`;

  return (
    <div className="pb-24 pt-6 md:pt-20 bg-slate-50 min-h-screen px-4 max-w-3xl mx-auto" data-testid="cinema-page">
      <SEO title="Cinema e shopping em Cabo Frio" description="Filmes em cartaz hoje no Cine Araújo do Shopping Park Lagos e o que acontece no shopping." />

      <button type="button" onClick={() => { if (window.history.length > 1) window.history.back(); else onNavigate('home'); }} className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3.5 py-2 text-sm font-black text-slate-700 shadow-sm active:scale-95" data-testid="cinema-back" aria-label="Voltar">
        <ArrowLeft size={16} /> Voltar
      </button>

      <header className="mb-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-orange-100 text-orange-600 px-3 py-1 text-[11px] font-black uppercase tracking-wider"><Clapperboard size={13} /> Cabo Frio</div>
        <h1 className="mt-2 text-3xl md:text-4xl font-black text-slate-900 leading-tight">Cinema e shopping</h1>
        <p className="mt-1 text-sm text-slate-500">{SHOPPING.name}: o que passa hoje e o que acontece por lá.</p>
      </header>

      <section aria-label="Em cartaz hoje" data-testid="cinema-films">
        <div className="flex items-end justify-between gap-3 mb-3">
          <h2 className="text-xl font-black text-slate-900">Em cartaz hoje</h2>
          <a href={CINEMA.officialUrl} {...ext} className="text-xs font-black text-orange-600 inline-flex items-center gap-1">Site do cinema <ExternalLink size={12} /></a>
        </div>

        {today && films.length > 0 ? (
          <>
            <p className="text-[11px] text-slate-400 mb-3">Mostrando as sessões que ainda não começaram. Conferido em {checkedLabel}. Fonte: site oficial do {CINEMA.name}.</p>
            <ul className="space-y-3">
              {films.map(({ film, sessions }) => (
                <li key={film.title} className="bg-white rounded-3xl border border-slate-100 p-4 shadow-sm" data-testid="cinema-film">
                  <div className="flex items-start gap-3">
                    <Poster film={film} className="w-20 shrink-0" />
                    <span className={`shrink-0 min-w-[2.25rem] h-9 px-2 rounded-lg flex items-center justify-center text-xs font-black ${ratingTone(film.rating)}`} title="Classificação indicativa">{film.rating}</span>
                    <div className="min-w-0">
                      <h3 className="font-black text-slate-900 leading-snug"><a href={filmUrl(film)} {...ext} className="hover:underline inline-flex items-center gap-1">{film.title} <ExternalLink size={12} className="shrink-0 text-orange-500" aria-label="abre no site do cinema" /></a></h3>
                      <p className="text-xs text-slate-500">{film.genre} · {film.duration}</p>
                      {film.hook && <p className="mt-1.5 text-[13px] text-slate-600 leading-snug">{film.hook}</p>}
                      {film.forWho && <p className="mt-1.5 inline-block rounded-full bg-orange-50 text-orange-700 text-[11px] font-black px-2.5 py-0.5">Bom para: {film.forWho}</p>}
                    </div>
                  </div>
                  <div className="mt-3 space-y-2">
                    {sessions.map((s, i) => (
                      <div key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <span className="text-[11px] font-bold text-slate-500 w-full sm:w-auto sm:min-w-[11rem]">
                          {KIND_LABEL[s.kind]} · {s.format} · {s.room}{s.inclusive ? ' · Sessão inclusiva' : ''}
                        </span>
                        <span className="flex flex-wrap gap-1.5">
                          {s.upcoming.map(t => <span key={t} className="rounded-full bg-orange-50 border border-orange-200 text-orange-700 text-sm font-black px-3 py-1">{t}</span>)}
                        </span>
                      </div>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : showWeek ? (
          <div data-testid="cinema-week">
            <p className="text-[11px] text-slate-400 mb-3">Filmes em cartaz esta semana. Os horários de hoje estão no site oficial. Lista conferida em {checkedLabel}.</p>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {CINEMA_SNAPSHOT.week.map(f => (
                <li key={f.title} className="bg-white rounded-3xl border border-slate-100 p-2.5 shadow-sm">
                  <div className="relative">
                    <Poster film={f} className="w-full" />
                    <span className={`absolute top-1.5 left-1.5 min-w-[1.75rem] h-7 px-1.5 rounded-md flex items-center justify-center text-[11px] font-black shadow ${ratingTone(f.rating)}`} title="Classificação indicativa">{f.rating}</span>
                  </div>
                  <h3 className="mt-2 px-1 text-[13px] font-black text-slate-900 leading-snug"><a href={filmUrl(f)} {...ext} className="hover:underline">{f.title}</a></h3>
                  <p className="px-1 text-[11px] text-slate-500">{f.genre} · {f.duration}</p>
                  {f.hook && <p className="px-1 pt-1 text-[12px] text-slate-600 leading-snug line-clamp-4">{f.hook}</p>}
                  {f.forWho && <p className="mx-1 mt-1.5 mb-1 inline-block rounded-full bg-orange-50 text-orange-700 text-[10px] font-black px-2 py-0.5">{f.forWho}</p>}
                </li>
              ))}
            </ul>
            <a href={CINEMA.officialUrl} {...ext} className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-orange-500 text-white font-black text-sm px-5 py-3.5">Ver horários e comprar ingresso <ExternalLink size={14} /></a>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-6 text-center" data-testid="cinema-empty">
            <Clapperboard size={36} className="mx-auto text-slate-300 mb-2" />
            <p className="font-black text-slate-800">{today ? 'Acabaram as sessões de hoje.' : 'A programação de hoje está no site do cinema.'}</p>
            <p className="text-sm text-slate-500 mt-1">{today ? 'Amanhã tem sessão nova.' : 'Os horários mudam toda semana, então só mostramos o que conferimos no dia.'}</p>
            <a href={CINEMA.officialUrl} {...ext} className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-orange-500 text-white font-black text-sm px-5 py-3">Ver programação e comprar ingresso <ExternalLink size={14} /></a>
          </div>
        )}

        {today && films.length > 0 && (
          <a href={CINEMA.officialUrl} {...ext} className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-orange-500 text-white font-black text-sm px-5 py-3.5 active:scale-[0.99]">Comprar ingresso no site oficial <ExternalLink size={14} /></a>
        )}
        <p className="mt-2 text-[11px] text-slate-400 leading-relaxed">{CINEMA.notice}</p>
      </section>

      <section className="mt-10" aria-label="Eventos no shopping" data-testid="shopping-events">
        <h2 className="text-xl font-black text-slate-900 mb-3">No shopping</h2>
        {SHOPPING_EVENTS.map(e => (
          <article key={e.id} className="bg-white rounded-3xl border border-slate-100 p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-orange-500 text-white flex items-center justify-center shrink-0"><Sparkles size={18} /></span>
              <div className="min-w-0">
                <h3 className="font-black text-slate-900 leading-snug">{e.title}</h3>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">{e.text}</p>
                <a href={e.source} {...ext} className="mt-2 inline-flex items-center gap-1 text-xs font-black text-orange-600">Ver no Instagram do shopping <ExternalLink size={12} /></a>
                <p className="text-[10px] text-slate-400 mt-1">Fonte: {e.sourceLabel}</p>
              </div>
            </div>
          </article>
        ))}
      </section>

      <section className="mt-10 bg-white rounded-3xl border border-slate-100 p-5 shadow-sm" aria-label="Sobre o shopping">
        <h2 className="text-lg font-black text-slate-900">{SHOPPING.name}</h2>
        <p className="mt-2 flex items-start gap-2 text-sm text-slate-600"><MapPin size={16} className="mt-0.5 shrink-0 text-orange-500" /> {SHOPPING.address}</p>
        <div className="mt-2 flex items-start gap-2 text-sm text-slate-600"><Clock size={16} className="mt-0.5 shrink-0 text-orange-500" /><div>{SHOPPING.hours.map(h => <p key={h}>{h}</p>)}<p className="text-[10px] text-slate-400 mt-0.5">Fonte: {SHOPPING.hoursSource}</p></div></div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <a href={maps} {...ext} className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 text-slate-700 font-black text-sm py-3"><Navigation size={15} /> Como chegar</a>
          <a href={SHOPPING.instagram} {...ext} className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 text-slate-700 font-black text-sm py-3"><Instagram size={15} /> Instagram</a>
        </div>
      </section>

      <p className="mt-6 text-[11px] text-slate-400 leading-relaxed">O Lagos GO é um guia independente. As informações vêm das páginas oficiais indicadas e podem mudar sem aviso. Ingressos são vendidos no site do cinema.</p>
      <LegalFooter onNavigate={onNavigate} />
    </div>
  );
};
