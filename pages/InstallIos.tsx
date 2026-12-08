import React, { useEffect } from 'react';
import { trackIosPage } from '../services/linkStats';
import { Share, PlusSquare, Compass, Check, ArrowLeft, Sparkles } from 'lucide-react';
import { SEO } from '../components/SEO';

const STEPS = [
  { icon: <Compass size={22} />, title: 'Abra no Safari', text: 'No iPhone, só o Safari instala. Se você veio pelo Instagram ou WhatsApp, toque nos três pontinhos ou na bússola e escolha "Abrir no Safari".' },
  { icon: <Share size={22} />, title: 'Toque em Compartilhar', text: 'É o quadrado com uma seta para cima, na barra de baixo do Safari.' },
  { icon: <PlusSquare size={22} />, title: 'Adicionar à Tela de Início', text: 'Role a lista de opções até achar essa e toque nela.' },
  { icon: <Check size={22} />, title: 'Toque em Adicionar', text: 'Pronto! O ícone do Lagos GO aparece na sua tela, igualzinho a um app.' },
];

/** Como instalar no iPhone sem passar pela App Store. */
export const InstallIosPage: React.FC<{ onNavigate: (page: string, params?: any) => void }> = ({ onNavigate }) => {
  useEffect(() => { trackIosPage(); }, []);
  return (
  <main className="relative min-h-screen overflow-hidden bg-white px-5 pt-8 pb-12 font-sans">
    <SEO title="Instalar o Lagos GO no iPhone" description="Passo a passo para colocar o Lagos GO na tela do iPhone, sem App Store." noindex />
    <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-orange-200/60 blur-3xl" />
    <div className="relative max-w-md mx-auto">
      <button type="button" onClick={() => onNavigate('links')} className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 active:scale-95"><ArrowLeft size={16} /> Voltar</button>

      <div className="mt-6 text-center">
        <img src="/icons/icon-192.png" alt="Lagos GO" className="w-20 h-20 rounded-3xl mx-auto shadow-xl shadow-orange-500/20 ring-1 ring-orange-100" />
        <h1 className="mt-4 text-2xl font-black text-ocean-950">Lagos <span className="text-orange-500">GO</span> no seu iPhone</h1>
        <p className="mt-2 text-sm text-slate-500 leading-snug">O app da loja da Apple ainda não saiu, mas você já pode ter o Lagos GO na tela inicial em 10 segundos, sem baixar nada.</p>
      </div>

      <ol className="mt-8 space-y-3">
        {STEPS.map((s, i) => (
          <li key={i} className="flex gap-4 rounded-3xl bg-white p-4 ring-1 ring-slate-100 shadow-md shadow-slate-200/70">
            <span className="relative w-12 h-12 rounded-2xl bg-orange-50 text-orange-500 flex items-center justify-center shrink-0">
              {s.icon}
              <span className="absolute -top-2 -left-2 w-6 h-6 rounded-full bg-orange-500 text-white text-xs font-black flex items-center justify-center">{i + 1}</span>
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-black text-ocean-950">{s.title}</span>
              <span className="block text-xs text-slate-500 leading-snug mt-0.5">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-6 rounded-3xl bg-orange-50 p-4 flex gap-3 text-sm text-orange-900">
        <Sparkles size={18} className="shrink-0 mt-0.5 text-orange-500" />
        <p className="leading-snug">Funciona como app: abre em tela cheia, sem barra do navegador, e recebe as novidades de eventos e cupons.</p>
      </div>

      <button type="button" onClick={() => onNavigate('home')} className="mt-7 w-full bg-gradient-to-r from-orange-500 to-amber-500 text-white font-black text-sm py-4 rounded-2xl shadow-lg shadow-orange-500/30 active:scale-95">Abrir o Lagos GO</button>
    </div>
  </main>
  );
};
