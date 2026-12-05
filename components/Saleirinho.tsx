import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getSaleirinhoStatus, saleirinhoAdmin, Msg, Loc } from '../services/saleirinhoService';
import { ChatBody, AVATAR } from './SaleirinhoChat';

/** Personagem flutuante no canto + janela de conversa. Só aparece se o admin ligou o Saleirinho. */
/** `preview`: só o super admin vê, mesmo desligado para o público; conversa pelo servidor como admin. */
export const Saleirinho: React.FC<{ preview?: boolean }> = ({ preview }) => {
  const [on, setOn] = useState(false);
  const [open, setOpen] = useState(false);
  // Entrada: 10 s depois de abrir o app ele aparece espiando pela lateral e depois fica no canto. Só uma vez por visita.
  const seen = (() => { try { return sessionStorage.getItem('saleirinho_seen') === '1'; } catch { return true; } })();
  const [phase, setPhase] = useState<'wait' | 'peek' | 'idle'>(seen ? 'idle' : 'wait');
  useEffect(() => { getSaleirinhoStatus().then(setOn); }, []);
  useEffect(() => {
    if (phase === 'idle') return;
    const done = () => { try { sessionStorage.setItem('saleirinho_seen', '1'); } catch { /* sem armazenamento: entra de novo na próxima carga */ } setPhase('idle'); };
    const t = phase === 'wait' ? setTimeout(() => setPhase('peek'), 10000) : setTimeout(done, 3900);
    return () => clearTimeout(t);
  }, [phase]);
  if (!on && !preview) return null;
  const adminAsk = async (q: string, h: Msg[], loc: Loc | null) => {
    const r = await saleirinhoAdmin('chat', { question: q, history: h.slice(-8).map(m => ({ role: m.role, content: m.content })), loc });
    if (!r.ok) throw new Error(r.error || 'Falhou.');
    return r;
  };
  return (
    <>
      {open && (
        <div role="dialog" aria-label="Saleirinho" data-testid="saleirinho-panel" className="fixed z-[70] inset-x-0 bottom-0 top-12 md:inset-auto md:bottom-24 md:right-5 md:w-96 md:h-[34rem] bg-white md:rounded-2xl rounded-t-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
          <div className="flex items-center gap-2 px-3 py-2 bg-sky-600 text-white shrink-0">
            <img src={AVATAR} alt="" className="w-9 h-9 rounded-full bg-white" />
            <div className="flex-1 leading-tight"><div className="font-black text-sm">Saleirinho</div><div className="text-[10px] opacity-90">Guia do Lagos GO · pode errar, confira os detalhes</div></div>
            <button onClick={() => setOpen(false)} aria-label="Fechar" data-testid="saleirinho-close" className="p-1.5 rounded-full hover:bg-white/20"><X size={18} /></button>
          </div>
          <div className="flex-1 min-h-0"><ChatBody ask={!on && preview ? adminAsk : undefined} greeting={!on && preview ? 'Modo prévia: só você (admin) está vendo o Saleirinho. Ele ainda não está ligado para o público.' : undefined} /></div>
        </div>
      )}
      {!open && phase === 'peek' && <img src="/saleirinho-entrada.gif" alt="" data-testid="saleirinho-entrada" className="fixed z-[60] right-0 bottom-24 md:bottom-6 w-44 md:w-52 pointer-events-none animate-in slide-in-from-right duration-500" />}
      {!open && phase === 'idle' && (
        <button onClick={() => setOpen(true)} aria-label="Falar com o Saleirinho" data-testid="saleirinho-fab" className="fixed z-[60] right-3 bottom-24 md:bottom-6 md:right-5 w-20 h-20 md:w-24 md:h-24 drop-shadow-xl hover:scale-105 transition-transform">
          <img src="/saleirinho.gif" alt="Saleirinho" className="w-full h-full object-contain" />
        </button>
      )}
    </>
  );
};
