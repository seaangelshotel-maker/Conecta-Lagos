import React, { useEffect, useState } from 'react';
import { Globe, MessageCircle, Apple, ChevronRight, MapPin } from 'lucide-react';
import { SEO } from '../components/SEO';
import { getGlobalSettings } from '../services/dataService';
import { APP_URL } from '../services/appConfig';
import { trackLinkView, trackLinkClick } from '../services/linkStats';

const PLAY_URL = 'https://play.google.com/store/apps/details?id=org.lagosgo.app';
const ENV_WA = ((import.meta as any).env?.VITE_LAGOSGO_WHATSAPP as string | undefined)?.replace(/\D/g, '') || '';

const PlayGlyph: React.FC = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path d="M4 3.2v17.6c0 .5.5.8.9.5l15-8.8c.4-.2.4-.8 0-1L4.9 2.7c-.4-.3-.9 0-.9.5z" fill="#fff" />
  </svg>
);

interface Item { id: string; label: string; sub: string; href?: string; page?: string; icon: React.ReactNode; tile: string; primary?: boolean }

/** Página "link na bio": um lugar só com tudo do Lagos GO. */
export const LinksPage: React.FC<{ onNavigate: (page: string, params?: any) => void }> = ({ onNavigate }) => {
  const [wa, setWa] = useState(ENV_WA);

  useEffect(() => {
    trackLinkView();
  }, []);

  useEffect(() => {
    if (ENV_WA) return;
    let alive = true;
    getGlobalSettings().then(s => { const d = (s.salesWhatsapp || '').replace(/\D/g, ''); if (alive && d) setWa(d); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const items: Item[] = [
    { id: 'site', label: 'Acessar o site', sub: 'Guia, eventos, cupons e passeios', href: `${APP_URL}/?utm_source=instagram&utm_medium=bio&utm_campaign=links`, icon: <Globe size={22} className="text-white" />, tile: 'bg-white/20', primary: true },
    { id: 'play', label: 'Baixar na Google Play', sub: 'App para Android', href: PLAY_URL, icon: <PlayGlyph />, tile: 'bg-emerald-500' },
    { id: 'ios', label: 'App Store (iPhone)', sub: 'Veja como instalar no iPhone', page: 'install-ios', icon: <Apple size={22} className="text-white" />, tile: 'bg-slate-900' },
  ];
  if (wa) items.push({ id: 'wa', label: 'Falar no WhatsApp', sub: 'Tire dúvidas com a gente', href: `https://wa.me/${wa}?text=${encodeURIComponent('Olá! Vim pelo Instagram do Lagos GO.')}`, icon: <MessageCircle size={22} className="text-white" />, tile: 'bg-green-500' });

  const open = (it: Item) => {
    trackLinkClick(it.id as 'site' | 'play' | 'ios' | 'wa');
    if (it.page) { onNavigate(it.page); return; }
    if (it.href) window.open(it.href, '_blank', 'noopener,noreferrer');
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-white px-5 pt-14 pb-12 font-sans">
      <SEO title="Baixe o app Lagos GO: o guia da Região dos Lagos" description="Praias, passeios, eventos e cupons em Arraial do Cabo, Cabo Frio e Búzios. Toque para baixar o app ou acessar o site." image="https://lagosgo.com.br/og-image-links-quadrada.jpg" />
      <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-orange-200/60 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute top-48 -left-28 w-64 h-64 rounded-full bg-sky-200/60 blur-3xl" />

      <div className="relative max-w-md mx-auto text-center">
        <div className="inline-block p-1.5 rounded-[2rem] bg-white shadow-xl shadow-orange-500/20 ring-1 ring-orange-100">
          <img src="/icons/icon-192.png" alt="Lagos GO" className="w-24 h-24 rounded-[1.6rem]" />
        </div>
        <h1 className="mt-5 text-3xl font-black tracking-tight text-ocean-950">Lagos <span className="text-orange-500">GO</span></h1>
        <p className="mt-2 text-[15px] leading-snug text-slate-500 font-medium">Chega de adivinhar onde ir na Região dos Lagos.</p>
        <p className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-slate-400"><MapPin size={12} className="text-orange-500" /> Arraial • Cabo Frio • Búzios</p>

        <ul className="mt-8 space-y-3.5 text-left">
          {items.map(it => (
            <li key={it.id}>
              <button
                type="button"
                data-testid={`link-${it.id}`}
                onClick={() => open(it)}
                className={`group w-full text-left flex items-center gap-4 rounded-3xl px-4 py-4 active:scale-[0.98] transition-transform ${it.primary
                  ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/30'
                  : 'bg-white text-ocean-950 ring-1 ring-slate-100 shadow-md shadow-slate-200/70'}`}
              >
                <span className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${it.tile}`}>{it.icon}</span>
                <span className="flex-1 min-w-0">
                  <span className="block text-base font-black leading-tight">{it.label}</span>
                  <span className={`block text-xs mt-0.5 ${it.primary ? 'text-white/85' : 'text-slate-500'}`}>{it.sub}</span>
                </span>
                <ChevronRight size={20} className={`shrink-0 ${it.primary ? 'text-white/90' : 'text-slate-300 group-hover:text-orange-500'}`} />
              </button>
            </li>
          ))}
        </ul>

        <p className="mt-10 text-[11px] font-semibold text-slate-400">lagosgo.com.br</p>
      </div>
    </main>
  );
};
