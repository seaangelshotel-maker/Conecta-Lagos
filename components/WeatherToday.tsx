import React from 'react';
import { CloudRain, Sun, Cloud, Moon, CloudMoon } from 'lucide-react';
import { fetchDayWeather, suggestionsFor, availabilityFrom, type DayWeather } from '../services/weather';
import { usePublishedEvents } from '../services/eventService';
import { todayISO } from '../services/eventRules';
import { filmsForToday } from '../services/cinemaRules';
import { CINEMA_SNAPSHOT } from '../data/cinema';

const TONE = {
  chuva: { box: 'border-sky-100 bg-sky-50/60', icon: 'bg-sky-100 text-sky-600', chip: 'bg-white text-sky-800 border-sky-100' },
  nublado: { box: 'border-slate-200 bg-slate-50', icon: 'bg-slate-100 text-slate-500', chip: 'bg-white text-slate-700 border-slate-200' },
  sol: { box: 'border-amber-100 bg-amber-50/60', icon: 'bg-amber-100 text-amber-600', chip: 'bg-white text-amber-800 border-amber-100' },
} as const;

/** Sugestões do dia conforme o tempo. Se não conseguir o tempo, não mostra nada (sem chute).
 *  Os atalhos ficam numa faixa só; quando não cabem, correm bem devagar (pausa ao tocar). */
export const WeatherToday: React.FC<{ onNavigate: (page: string, params?: any) => void; where?: { lat: number; lng: number } | null; placeName?: string; businesses?: { subcategory?: string }[] }> = ({ onNavigate, where, placeName, businesses }) => {
  const { events } = usePublishedEvents();
  const [w, setW] = React.useState<DayWeather | null>(null);
  const [slide, setSlide] = React.useState(false);
  const [paused, setPaused] = React.useState(false);
  const rowRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    let on = true;
    const load = () => fetchDayWeather(where).then(x => { if (on && x) setW(x); });
    load();
    // O tempo muda durante o dia: atualiza a cada 30 min e quando a pessoa volta para o app/aba.
    const every = setInterval(load, 30 * 60 * 1000);
    const onVisible = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { on = false; clearInterval(every); document.removeEventListener('visibilitychange', onVisible); };
  }, [where?.lat, where?.lng]);

  const avail = React.useMemo(() => availabilityFrom(businesses || [], events, filmsForToday(CINEMA_SNAPSHOT.days), todayISO()), [businesses, events]);
  // Sem lista de lugares carregada ainda, não afirma contagem de praia/trilha/restaurante.
  // Cinema só entra se a programação de HOJE foi conferida (sem dia conferido, cinema = 0 e some).
  const cinemaChecked = avail.cinema ?? 0;
  const availSafe = businesses && businesses.length ? { ...avail, cinema: cinemaChecked } : { events: avail.events, cinema: cinemaChecked };
  const s = w ? suggestionsFor(w.kind, !!w.night, w.humidity ?? null, availSafe) : null;
  React.useLayoutEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const first = el.firstElementChild as HTMLElement | null;
    // a primeira metade é a lista original; se ela é mais larga que a faixa, corre
    setSlide(!reduce && !!first && first.scrollWidth > el.clientWidth + 2);
  }, [w]);

  if (!w || !s) return null;
  const tone = TONE[w.kind];
  const Icon = w.kind === 'chuva' ? CloudRain : w.kind === 'nublado' ? (w.night ? CloudMoon : Cloud) : (w.night ? Moon : Sun);
  const chips = (key: string) => s.items.map(i => (
    <button key={key + i.label} type="button" onClick={() => onNavigate(i.page, i.params)}
      className={`shrink-0 rounded-full border px-3 py-1.5 text-[13px] font-bold active:scale-95 ${tone.chip}`}>{i.label}</button>
  ));
  return (
    <section className="px-4" aria-label="Tempo de hoje" data-testid="weather-today">
      <style>{`@keyframes lgSlide{from{transform:translateX(0)}to{transform:translateX(-50%)}}`}</style>
      <div className={`rounded-2xl border px-3 py-2.5 ${tone.box}`}>
        <div className="flex items-center gap-2.5">
          <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${tone.icon}`}><Icon size={17} /></span>
          <div className="min-w-0 leading-tight">
            <div className="text-sm font-black text-ocean-950">{s.title}</div>
            <div className="text-[11px] text-slate-500">{placeName || 'Região dos Lagos'}{w.temp !== null ? ` · ${w.temp}°C` : ''}{w.feelsLike != null && w.temp !== null && Math.abs(w.feelsLike - w.temp) >= 2 ? ` (sensação ${w.feelsLike}°)` : ''}{w.humidity != null && w.humidity >= 80 ? ` · umidade ${w.humidity}%` : ''}{w.windKmh !== null ? ` · vento ${w.windKmh} km/h` : ''}</div>
          </div>
        </div>
        <div ref={rowRef} className={`mt-2 overflow-hidden ${slide ? '[mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]' : ''}`}
          onTouchStart={() => setPaused(true)} onTouchEnd={() => setPaused(false)} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
          <div className="flex w-max gap-2" style={slide ? { animation: 'lgSlide 45s linear infinite', animationPlayState: paused ? 'paused' : 'running' } : undefined}>
            <div className="flex gap-2 pr-2">{chips('a')}</div>
            {slide && <div className="flex gap-2 pr-2" aria-hidden="true">{chips('b')}</div>}
          </div>
        </div>
      </div>
    </section>
  );
};
