import React, { useEffect, useState } from 'react';
import { X, ChevronLeft } from 'lucide-react';
import { getSaleirinhoStatus, saleirinhoAdmin, Msg, Loc } from '../services/saleirinhoService';
import { ChatBody, AVATAR } from './SaleirinhoChat';
import { tourSeen, tourActive } from './AppTour';
import { isNative } from '../services/native';
import { pushAvailability, savedPush } from '../services/pushService';

const pushAsked = () => { try { return !!localStorage.getItem('lagosgo_push_asked_v1'); } catch { return true; } };
const POS = 'fixed z-[60] right-3 bottom-24 md:bottom-6 md:right-5 w-20 h-20 md:w-24 md:h-24';
const HIDE_KEY = 'saleirinho_hidden_v1';
const wasHidden = () => { try { return localStorage.getItem(HIDE_KEY) === '1'; } catch { return false; } };
const Bubble: React.FC<{ onOpen: () => void; onClose: () => void }> = ({ onOpen, onClose }) => (
  <div data-testid="saleirinho-bubble" className="fixed z-[60] right-[5.25rem] bottom-[9.5rem] md:bottom-[5.25rem] md:right-[7.5rem] flex items-center gap-1 bg-white text-ocean-950 rounded-2xl rounded-br-sm pl-3 pr-1.5 py-1 shadow-lg border border-slate-100 animate-in fade-in zoom-in-95 duration-300">
    <button onClick={onOpen} className="text-xs font-black py-0.5">Posso ajudar?</button>
    <button onClick={onClose} aria-label="Esconder o Saleirinho" data-testid="saleirinho-bubble-close" className="p-1 rounded-full text-slate-400 hover:bg-slate-100"><X size={12} /></button>
  </div>
);

/** Personagem flutuante no canto + janela de conversa. Só aparece se o admin ligou o Saleirinho. */
/** `preview`: só o super admin vê, mesmo desligado para o público; conversa pelo servidor como admin. */
export const Saleirinho: React.FC<{ preview?: boolean }> = ({ preview }) => {
  const [on, setOn] = useState(false);
  const [open, setOpen] = useState(false);
  // Entrada: 5 s depois de abrir o app, e só depois do aviso de privacidade, do tutorial e do pedido de avisos (se houver),
  // ele entra uma única vez (GIF sem repetição, ~2 s) e vai para o canto. Só uma vez por visita.
  const seen = (() => { try { return sessionStorage.getItem('saleirinho_seen') === '1'; } catch { return true; } })();
  const [phase, setPhase] = useState<'wait' | 'peek' | 'idle'>(seen ? 'idle' : 'wait');
  const [bubble, setBubble] = useState(false);
  // Fechado pelo X: some e deixa só uma abinha no canto da tela que chama ele de volta.
  const [hidden, setHidden] = useState(wasHidden);
  const hide = () => { try { localStorage.setItem(HIDE_KEY, '1'); } catch { /* ok */ } setBubble(false); setOpen(false); setHidden(true); };
  // Tocar na abinha chama ele de volta e já abre a conversa (antes ele voltava "esperando a entrada" e a abinha sumia sem aparecer nada).
  const show = () => {
    try { localStorage.removeItem(HIDE_KEY); } catch { /* ok */ }
    try { sessionStorage.setItem('saleirinho_seen', '1'); } catch { /* ok */ }
    setHidden(false); setPhase('idle'); setBubble(false); setOpen(true);
  };
  useEffect(() => { getSaleirinhoStatus().then(setOn); }, []);
  useEffect(() => {
    if (phase !== 'wait' || hidden) return;
    const start = Date.now();
    const blocked = () => {
      if (document.querySelector('[data-testid="consent-banner"], [data-testid="push-optin"]')) return true;
      if (tourActive()) return true;
      if (!tourSeen() && Date.now() - start < 45000) return true; // tutorial ainda vai começar
      if (isNative() && pushAvailability().ok && !savedPush() && !pushAsked() && Date.now() - start < 60000) return true; // convite dos avisos ainda vem
      return false;
    };
    let t: ReturnType<typeof setTimeout>;
    const check = () => { if (blocked()) t = setTimeout(check, 700); else { setBubble(true); setPhase('peek'); } };
    t = setTimeout(check, 5000);
    return () => clearTimeout(t);
  }, [phase, hidden]);
  useEffect(() => {
    if (phase !== 'peek') return;
    const t = setTimeout(() => { try { sessionStorage.setItem('saleirinho_seen', '1'); } catch { /* sem armazenamento: entra de novo na próxima carga */ } setPhase('idle'); }, 1900);
    return () => clearTimeout(t);
  }, [phase]);
  useEffect(() => {
    if (!bubble || phase !== 'idle') return;
    const t = setTimeout(() => setBubble(false), 6000);
    return () => clearTimeout(t);
  }, [bubble, phase]);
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
          <div className="flex-1 min-h-0"><ChatBody onLink={() => setOpen(false)} ask={!on && preview ? adminAsk : undefined} greeting={!on && preview ? 'Modo prévia: só você (admin) está vendo o Saleirinho. Ele ainda não está ligado para o público.' : undefined} /></div>
        </div>
      )}
      {!open && hidden && (
        <button onClick={show} aria-label="Chamar o Saleirinho de volta" data-testid="saleirinho-tab" className="fixed z-[60] right-0 bottom-28 md:bottom-10 h-14 w-7 flex flex-col items-center justify-center gap-0.5 bg-white rounded-l-2xl shadow-lg border border-r-0 border-slate-200 text-slate-400 hover:text-sky-600">
          <ChevronLeft size={14} /><img src={AVATAR} alt="" className="w-5 h-5 rounded-full" />
        </button>
      )}
      {!open && !hidden && phase === 'peek' && <img src="/saleirinho-entrada.gif" alt="" data-testid="saleirinho-entrada" className={`${POS} object-contain drop-shadow-xl pointer-events-none animate-in slide-in-from-right duration-500`} />}
      {!open && !hidden && bubble && phase !== 'wait' && <Bubble onOpen={() => { setBubble(false); setOpen(true); }} onClose={hide} />}
      {!open && !hidden && phase === 'idle' && (
        <button onClick={() => { setBubble(false); setOpen(true); }} aria-label="Falar com o Saleirinho" data-testid="saleirinho-fab" className={`${POS} drop-shadow-xl hover:scale-105 transition-transform`}>
          <img src="/saleirinho.gif" alt="Saleirinho" className="w-full h-full object-contain" />
        </button>
      )}
      {!open && !hidden && phase === 'idle' && (
        <button onClick={hide} aria-label="Esconder o Saleirinho" data-testid="saleirinho-fab-close" className="fixed z-[61] right-3 bottom-[10.25rem] md:bottom-[7.25rem] md:right-5 h-5 w-5 flex items-center justify-center rounded-full bg-white/90 text-slate-400 shadow border border-slate-200 hover:text-slate-600"><X size={11} /></button>
      )}
    </>
  );
};
