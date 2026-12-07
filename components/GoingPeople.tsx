import React, { useState } from 'react';
import { splitGoing, goingNames, type Going } from '../services/eventGoing';

const Avatar: React.FC<{ g: Going; size?: number }> = ({ g, size = 28 }) => (
  g.photo
    ? <img src={g.photo} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" className="rounded-full object-cover border-2 border-white bg-ocean-100" style={{ width: size, height: size }} />
    : <span className="rounded-full border-2 border-white bg-ocean-200 text-ocean-800 font-black flex items-center justify-center text-[11px]" style={{ width: size, height: size }}>{(g.name || '?')[0].toUpperCase()}</span>
);

/** Fotinhas de quem vai e, ao tocar, a lista. Quem ocultou conta no total mas não aparece. */
export const GoingPeople: React.FC<{ going: Going[] }> = ({ going }) => {
  const [open, setOpen] = useState(false);
  const { visible, hiddenCount } = splitGoing(going);
  if (going.length === 0) return null;
  return (
    <div data-testid="event-going-people">
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className="flex items-center gap-2 text-left w-full">
        <span className="flex -space-x-2">{visible.slice(0, 5).map(g => <Avatar key={g.uid} g={g} />)}</span>
        <span className="text-[12px] text-slate-500 truncate flex-1">{goingNames(visible, going.length) || `${hiddenCount} ${hiddenCount === 1 ? 'pessoa preferiu não aparecer' : 'pessoas preferiram não aparecer'}`}</span>
        <span className="text-[12px] font-black text-ocean-700 shrink-0">{open ? 'Fechar' : 'Ver quem vai'}</span>
      </button>
      {open && (
        <ul className="mt-2 space-y-1.5" data-testid="event-going-list">
          {visible.map(g => <li key={g.uid} className="flex items-center gap-2 text-sm text-ocean-950"><Avatar g={g} size={32} />{g.name}</li>)}
          {hiddenCount > 0 && <li className="text-[12px] text-slate-500">{visible.length > 0 ? `e mais ${hiddenCount} ${hiddenCount === 1 ? 'pessoa' : 'pessoas'} que preferiram não aparecer` : ''}</li>}
        </ul>
      )}
    </div>
  );
};
