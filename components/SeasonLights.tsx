import React from 'react';
import type { Season } from '../services/seasons';

/** Papai Noel desenhado para o Lagos GO (original, sem arquivo externo). Pernas e braço se mexem por CSS. */
const Santa: React.FC = () => (
  <svg viewBox="0 0 40 54" width="38" height="51" className="season-bob block">
    {/* pernas e botas */}
    <g className="season-leg-a" style={{ transformBox: 'fill-box', transformOrigin: '50% 0%' }}>
      <rect x="14" y="34" width="6" height="12" rx="2" fill="#B91C1C" />
      <rect x="12.5" y="44" width="9" height="6" rx="2.5" fill="#1F2937" />
    </g>
    <g className="season-leg-b" style={{ transformBox: 'fill-box', transformOrigin: '50% 0%' }}>
      <rect x="21" y="34" width="6" height="12" rx="2" fill="#DC2626" />
      <rect x="19.5" y="44" width="9" height="6" rx="2.5" fill="#111827" />
    </g>
    {/* casaco */}
    <rect x="10" y="20" width="22" height="19" rx="7" fill="#DC2626" />
    <rect x="10" y="30" width="22" height="3.2" fill="#1F2937" />
    <rect x="18.6" y="29.6" width="4.8" height="4" rx="1" fill="#FBBF24" />
    <rect x="10" y="36.6" width="22" height="3.4" rx="1.7" fill="#FFFFFF" />
    {/* braço que acena */}
    <g className="season-wave" style={{ transformBox: 'fill-box', transformOrigin: '20% 90%' }}>
      <rect x="29" y="21" width="5" height="12" rx="2.5" fill="#B91C1C" />
      <circle cx="31.5" cy="21" r="2.6" fill="#FFFFFF" />
    </g>
    <rect x="7" y="22" width="5" height="12" rx="2.5" fill="#B91C1C" />
    <circle cx="9.5" cy="34" r="2.6" fill="#FFFFFF" />
    {/* cabeça, barba e gorro */}
    <circle cx="21" cy="14" r="7" fill="#FDE0C5" />
    <path d="M14.5 15 Q21 30 27.5 15 Q21 19 14.5 15 Z" fill="#FFFFFF" />
    <circle cx="18.6" cy="12.8" r="0.9" fill="#1F2937" />
    <circle cx="23.4" cy="12.8" r="0.9" fill="#1F2937" />
    <circle cx="21" cy="15" r="1.3" fill="#F9A8A8" />
    <path d="M13.6 10.5 Q17 1.5 26 4.6 L28.4 10.5 Z" fill="#DC2626" />
    <rect x="13" y="9.2" width="16" height="3.4" rx="1.7" fill="#FFFFFF" />
    <circle cx="26.4" cy="4.4" r="2.6" fill="#FFFFFF" />
  </svg>
);

/**
 * Enfeites da temporada (Natal): fio de luzinhas, neve leve e Papai Noel passeando sobre o fio.
 * Decorativo: sem texto nem clique. Quem prefere menos movimento vê tudo parado.
 */
export const SeasonLights: React.FC<{ season: Season }> = ({ season }) => {
  const bulbs = Array.from({ length: 14 });
  const flakes = Array.from({ length: 9 });
  const natal = season.id === 'natal';
  return (
    <div aria-hidden="true" data-testid="season-lights" className="pointer-events-none absolute inset-x-0 bottom-0 top-0 overflow-hidden">
      <style>{`
        @keyframes seasonTwinkle{0%,100%{opacity:1}50%{opacity:.45}}
        @keyframes seasonWalk{from{left:-50px}to{left:100%}}
        @keyframes seasonStepA{0%,100%{transform:rotate(-24deg)}50%{transform:rotate(24deg)}}
        @keyframes seasonStepB{0%,100%{transform:rotate(24deg)}50%{transform:rotate(-24deg)}}
        @keyframes seasonBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.5px)}}
        @keyframes seasonWave{0%,100%{transform:rotate(0)}50%{transform:rotate(-28deg)}}
        @keyframes seasonFall{from{transform:translateY(-8px)}to{transform:translateY(190px)}}
        .season-walker{position:absolute;bottom:4px;animation:seasonWalk 22s linear infinite}
        .season-leg-a{animation:seasonStepA .7s ease-in-out infinite}
        .season-leg-b{animation:seasonStepB .7s ease-in-out infinite}
        .season-bob{animation:seasonBob .35s ease-in-out infinite}
        .season-wave{animation:seasonWave 1.4s ease-in-out infinite}
        .season-flake{animation:seasonFall linear infinite}
        @media (prefers-reduced-motion:reduce){
          .season-bulb,.season-leg-a,.season-leg-b,.season-bob,.season-wave,.season-flake{animation:none!important}
          .season-walker{animation:none!important;left:auto;right:14px}
        }
      `}</style>

      {natal && flakes.map((_, i) => (
        <span key={i} className="season-flake absolute top-0 rounded-full bg-white/70" style={{
          left: `${6 + i * 11}%`, width: 3 + (i % 3), height: 3 + (i % 3),
          animationDuration: `${7 + (i % 4) * 2}s`, animationDelay: `-${i * 1.3}s`,
        }} />
      ))}

      <div className="absolute inset-x-0 bottom-0 h-5">
        <svg viewBox="0 0 280 20" preserveAspectRatio="none" className="w-full h-full">
          <path d="M0 3 Q 10 14 20 3 T 40 3 T 60 3 T 80 3 T 100 3 T 120 3 T 140 3 T 160 3 T 180 3 T 200 3 T 220 3 T 240 3 T 260 3 T 280 3" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="0.8" />
          {bulbs.map((_, i) => (
            <circle key={i} className="season-bulb" cx={10 + i * 20} cy={i % 2 ? 11 : 12} r="2.6" fill={season.colors[i % season.colors.length]}
              style={{ animation: `seasonTwinkle ${2 + (i % 3) * 0.7}s ease-in-out ${(i % 5) * 0.3}s infinite` }} />
          ))}
        </svg>
      </div>

      {natal && <div className="season-walker" data-testid="season-santa"><Santa /></div>}
    </div>
  );
};
