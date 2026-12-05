import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getSaleirinhoStatus } from '../services/saleirinhoService';
import { ChatBody, AVATAR } from './SaleirinhoChat';

/** Personagem flutuante no canto + janela de conversa. Só aparece se o admin ligou o Saleirinho. */
export const Saleirinho: React.FC = () => {
  const [on, setOn] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => { getSaleirinhoStatus().then(setOn); }, []);
  if (!on) return null;
  return (
    <>
      {open && (
        <div role="dialog" aria-label="Saleirinho" data-testid="saleirinho-panel" className="fixed z-[70] inset-x-0 bottom-0 top-12 md:inset-auto md:bottom-24 md:right-5 md:w-96 md:h-[34rem] bg-white md:rounded-2xl rounded-t-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
          <div className="flex items-center gap-2 px-3 py-2 bg-sky-600 text-white shrink-0">
            <img src={AVATAR} alt="" className="w-9 h-9 rounded-full bg-white" />
            <div className="flex-1 leading-tight"><div className="font-black text-sm">Saleirinho</div><div className="text-[10px] opacity-90">Guia do Lagos GO · pode errar, confira os detalhes</div></div>
            <button onClick={() => setOpen(false)} aria-label="Fechar" data-testid="saleirinho-close" className="p-1.5 rounded-full hover:bg-white/20"><X size={18} /></button>
          </div>
          <div className="flex-1 min-h-0"><ChatBody /></div>
        </div>
      )}
      {!open && (
        <button onClick={() => setOpen(true)} aria-label="Falar com o Saleirinho" data-testid="saleirinho-fab" className="fixed z-[60] right-3 bottom-24 md:bottom-6 md:right-5 w-20 h-20 md:w-24 md:h-24 drop-shadow-xl hover:scale-105 transition-transform">
          <img src="/saleirinho.gif" alt="Saleirinho" className="w-full h-full object-contain" />
        </button>
      )}
    </>
  );
};
