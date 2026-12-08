import React, { useEffect, useRef, useState } from 'react';
import { Send, Loader2, MapPin, MapPinOff } from 'lucide-react';
import { askSaleirinho, Msg, Loc } from '../services/saleirinhoService';

export const AVATAR = '/saleirinho-avatar.png';
export const STARTERS = ['Onde comer perto de mim?', 'Que passeios de barco tem?', 'Quais praias visitar?', 'Tem cupom de desconto?', 'O que fazer hoje?', 'Tem evento essa semana?'];
const KIND: Record<string, string> = { lugar: '📍', passeio: '⛵', cupom: '🎟️', evento: '🎉', externo: '💬' };

export const CardList: React.FC<{ cards: Msg['cards']; more?: Msg['more']; onLink?: () => void }> = ({ cards, more, onLink }) => !cards?.length ? null : (
  <div className="mt-2 flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x">
    {cards.map(c => c.type === 'externo' && c.action ? (
      <div key={c.type + c.id} data-testid="saleirinho-card-externo" className="snap-start shrink-0 w-52 bg-white border border-emerald-200 rounded-xl overflow-hidden flex flex-col">
        <div className="p-3 flex-1"><div className="text-xs font-bold text-slate-800 line-clamp-2">{c.title}</div>{c.subtitle && <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-2">{c.subtitle}</div>}</div>
        <a href={c.action.href} target="_blank" rel="noopener noreferrer" data-testid="saleirinho-whats" className="m-2 mt-0 bg-green-500 hover:bg-green-600 text-white text-xs font-black text-center rounded-lg py-2.5 active:scale-95">{c.action.label}</a>
      </div>
    ) : (
      <a key={c.type + c.id} href={c.link} onClick={onLink} data-testid="saleirinho-card" className="snap-start shrink-0 w-44 bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-sky-400">
        {c.image ? <img src={c.image} alt="" loading="lazy" className="h-20 w-full object-cover" /> : <div className="h-20 bg-sky-50 flex items-center justify-center text-2xl">{KIND[c.type] || '📍'}</div>}
        <div className="p-2"><div className="text-xs font-bold text-slate-800 line-clamp-2">{c.title}</div>{c.subtitle && <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-2">{c.subtitle}</div>}</div>
      </a>
    ))}
    {more && <a href={more.link} onClick={onLink} data-testid="saleirinho-more" className="snap-start shrink-0 w-28 bg-sky-600 text-white rounded-xl flex flex-col items-center justify-center text-center p-2 text-xs font-bold hover:bg-sky-700"><span className="text-xl mb-1">➜</span>{more.label}</a>}
  </div>
);

/** Janela de conversa. `ask` é injetável para o painel de teste do admin. */
const CHAT_KEY = 'saleirinho_chat_v1';
export const ChatBody: React.FC<{ ask?: (q: string, h: Msg[], loc: Loc | null) => Promise<{ reply: string; cards: any[]; more?: any; debug?: any }>; onDebug?: (d: any) => void; greeting?: string; onLink?: () => void }> = ({ ask = askSaleirinho, onDebug, greeting, onLink }) => {
  // Histórico fica só no aparelho de quem conversa (cache do navegador/app), para ver de novo ao reabrir. Não vai ao servidor.
  const store = ask === askSaleirinho;
  const [msgs, setMsgs] = useState<Msg[]>(() => {
    if (!store) return [];
    try { const v = JSON.parse(localStorage.getItem(CHAT_KEY) || '[]'); return Array.isArray(v) ? v.filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string') : []; } catch { return []; }
  });
  useEffect(() => {
    if (!store) return;
    try { localStorage.setItem(CHAT_KEY, JSON.stringify(msgs.filter(m => !m.error).slice(-40))); } catch { /* sem espaço: segue sem guardar */ }
  }, [msgs, store]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [loc, setLoc] = useState<Loc | null>(null);
  const [locMsg, setLocMsg] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs, busy]);

  const send = async (q: string) => {
    q = q.trim(); if (!q || busy) return;
    const hist = msgs; setText(''); setBusy(true); setMsgs(m => [...m, { role: 'user', content: q }]);
    try { const r: any = await ask(q, hist, loc); setMsgs(m => [...m, { role: 'assistant', content: r.reply, cards: r.cards, more: r.more }]); if (r.debug) onDebug?.(r.debug); }
    catch (e: any) { setMsgs(m => [...m, { role: 'assistant', content: String(e?.message || 'Algo deu errado. Tente de novo.'), error: true }]); }
    finally { setBusy(false); }
  };
  const useLoc = () => {
    if (loc) { setLoc(null); setLocMsg(''); return; }
    if (!navigator.geolocation) { setLocMsg('Seu aparelho não permite localização.'); return; }
    setLocMsg('Buscando…');
    navigator.geolocation.getCurrentPosition(p => { setLoc({ lat: p.coords.latitude, lng: p.coords.longitude }); setLocMsg('Usando sua localização'); }, () => setLocMsg('Não consegui sua localização.'), { timeout: 8000, maximumAge: 300000 });
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-slate-50" data-testid="saleirinho-messages">
        <div className="flex gap-2"><img src={AVATAR} alt="" className="w-8 h-8 rounded-full shrink-0" />
          <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-3 py-2 text-sm text-slate-700 max-w-[85%]">{greeting || 'Oi! Eu sou o Saleirinho, o guia do Lagos GO. Te conto o que temos cadastrado na região: onde comer, passeios, praias, cupons e eventos.'}</div></div>
        {!msgs.length && <div className="flex flex-wrap gap-2 pl-10">{STARTERS.map(s => <button key={s} onClick={() => send(s)} data-testid="saleirinho-starter" className="text-xs bg-white border border-sky-200 text-sky-700 rounded-full px-3 py-1.5 hover:bg-sky-50">{s}</button>)}</div>}
        {msgs.map((m, i) => m.role === 'user'
          ? <div key={i} className="flex justify-end"><div className="bg-sky-600 text-white rounded-2xl rounded-tr-sm px-3 py-2 text-sm max-w-[85%] whitespace-pre-wrap">{m.content}</div></div>
          : <div key={i} className="flex gap-2"><img src={AVATAR} alt="" className="w-8 h-8 rounded-full shrink-0" />
              <div className="min-w-0 max-w-[85%]"><div className={`rounded-2xl rounded-tl-sm px-3 py-2 text-sm whitespace-pre-wrap border ${m.error ? 'bg-red-50 border-red-200 text-red-700' : 'bg-white border-slate-200 text-slate-700'}`}>{m.content}</div><CardList cards={m.cards} more={m.more} onLink={onLink} /></div></div>)}
        {busy && <div className="flex gap-2" data-testid="saleirinho-loading"><img src={AVATAR} alt="" className="w-8 h-8 rounded-full shrink-0" /><div className="bg-white border border-slate-200 rounded-2xl px-3 py-2 text-sm text-slate-500 flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Procurando…</div></div>}
        <div ref={end} />
      </div>
      <div className="border-t border-slate-200 bg-white p-2 sheet-pb">
        <button onClick={useLoc} className={`flex items-center gap-1 text-[11px] mb-1.5 ${loc ? 'text-emerald-600' : 'text-slate-500'}`} data-testid="saleirinho-loc">{loc ? <MapPin size={12} /> : <MapPinOff size={12} />}{locMsg || 'Usar minha localização'}</button>
        <form onSubmit={e => { e.preventDefault(); send(text); }} className="flex gap-2">
          <input value={text} onChange={e => setText(e.target.value)} maxLength={400} placeholder="Pergunte ao Saleirinho…" data-testid="saleirinho-input" className="flex-1 min-w-0 bg-slate-100 rounded-full px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-300" />
          <button type="submit" disabled={busy || !text.trim()} aria-label="Enviar" data-testid="saleirinho-send" className="w-10 h-10 rounded-full bg-sky-600 text-white flex items-center justify-center disabled:opacity-40"><Send size={16} /></button>
        </form>
      </div>
    </div>
  );
};
