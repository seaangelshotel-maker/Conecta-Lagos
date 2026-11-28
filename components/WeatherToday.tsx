import React from 'react';
import { CloudRain, Sun, Cloud, ArrowRight } from 'lucide-react';
import { fetchDayWeather, suggestionsFor, type DayWeather } from '../services/weather';

/** Sugestões do dia conforme o tempo. Se não conseguir o tempo, não mostra nada (sem chute). */
export const WeatherToday: React.FC<{ onNavigate: (page: string, params?: any) => void }> = ({ onNavigate }) => {
  const [w, setW] = React.useState<DayWeather | null>(null);
  React.useEffect(() => { let on = true; fetchDayWeather().then(x => { if (on) setW(x); }); return () => { on = false; }; }, []);
  if (!w) return null;
  const s = suggestionsFor(w.kind);
  const Icon = w.kind === 'chuva' ? CloudRain : w.kind === 'nublado' ? Cloud : Sun;
  const tone = w.kind === 'chuva' ? 'from-sky-500 to-cyan-400' : w.kind === 'nublado' ? 'from-slate-500 to-slate-400' : 'from-amber-400 to-orange-400';
  return (
    <section className="px-4" aria-label="Tempo de hoje" data-testid="weather-today">
      <div className={`rounded-3xl bg-gradient-to-br ${tone} text-white p-3.5 shadow-sm`}>
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-white/25 flex items-center justify-center shrink-0"><Icon size={22} /></span>
          <div className="min-w-0">
            <div className="font-black leading-tight">{s.title}</div>
            <div className="text-xs opacity-95">Cabo Frio{w.temp !== null ? ` · ${w.temp}°C` : ''}{w.windKmh !== null ? ` · vento ${w.windKmh} km/h` : ''}</div>
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {s.items.map(i => (
            <button key={i.label} type="button" onClick={() => onNavigate(i.page, i.params)}
              className="inline-flex items-center gap-1 rounded-full bg-white text-slate-900 px-3.5 py-2 text-sm font-black active:scale-95">{i.label} <ArrowRight size={13} /></button>
          ))}
        </div>
      </div>
    </section>
  );
};
