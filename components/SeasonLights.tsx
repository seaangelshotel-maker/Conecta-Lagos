import React from 'react';
import type { Season } from '../services/seasons';

/**
 * Fio de luzinhas discreto da temporada (Natal etc.). Decorativo: sem texto, sem clique,
 * e o piscar some para quem pede menos movimento.
 */
export const SeasonLights: React.FC<{ season: Season }> = ({ season }) => {
  const bulbs = Array.from({ length: 14 });
  return (
    <div aria-hidden="true" data-testid="season-lights" className="pointer-events-none absolute left-0 right-0 bottom-0 h-5 overflow-hidden">
      <style>{`@keyframes seasonTwinkle{0%,100%{opacity:1}50%{opacity:.45}}@media (prefers-reduced-motion:reduce){.season-bulb{animation:none!important}}`}</style>
      <svg viewBox="0 0 280 20" preserveAspectRatio="none" className="w-full h-full">
        <path d="M0 3 Q 10 14 20 3 T 40 3 T 60 3 T 80 3 T 100 3 T 120 3 T 140 3 T 160 3 T 180 3 T 200 3 T 220 3 T 240 3 T 260 3 T 280 3" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="0.8" />
        {bulbs.map((_, i) => (
          <circle key={i} className="season-bulb" cx={10 + i * 20} cy={i % 2 ? 11 : 12} r="2.6" fill={season.colors[i % season.colors.length]}
            style={{ animation: `seasonTwinkle ${2 + (i % 3) * 0.7}s ease-in-out ${(i % 5) * 0.3}s infinite` }} />
        ))}
      </svg>
    </div>
  );
};
