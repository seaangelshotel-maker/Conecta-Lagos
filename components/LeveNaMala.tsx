import React from 'react';
import { ExternalLink } from 'lucide-react';
import { LEVE_NA_MALA, LEVE_NA_MALA_SOURCE, MAGALU_STORE } from '../services/affiliateShelf';
import { PARTNER_DISCLOSURE } from '../services/partnerBanners';

/** Prateleira de afiliado no Guia: sempre com a etiqueta "Publicidade" e o aviso de comissão. */
export const LeveNaMala: React.FC = () => (
  <section aria-label="Leve na mala" data-testid="leve-na-mala" className="mt-10 mb-16">
    <div className="flex items-baseline justify-between mb-3">
      <div>
        <h2 className="text-lg font-black text-ocean-950">Leve na mala</h2>
        <p className="text-xs text-slate-500">O que ajuda no passeio, direto no {LEVE_NA_MALA_SOURCE}</p>
      </div>
      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Publicidade</span>
    </div>
    <a href={MAGALU_STORE.url} target="_blank" rel="sponsored noopener noreferrer" data-testid="magalu-link"
      className="mb-3 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 text-white px-4 py-3.5 shadow-sm active:scale-[0.99] transition-transform">
      <span className="text-2xl" aria-hidden="true">🛍️</span>
      <span className="min-w-0 flex-1">
        <span className="block font-black leading-tight">Comprar na {MAGALU_STORE.name}</span>
        <span className="block text-xs text-white/85">Ofertas para a viagem, entrega pro Brasil todo</span>
      </span>
      <ExternalLink size={16} className="shrink-0" />
    </a>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {LEVE_NA_MALA.map(i => (
        <a key={i.id} href={i.url} target="_blank" rel="sponsored noopener noreferrer" data-testid="leve-link"
          className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 flex flex-col items-center text-center gap-2 active:scale-95 transition-transform hover:border-ocean-200">
          <span className="text-3xl" aria-hidden="true">{i.emoji}</span>
          <span className="text-sm font-black text-ocean-950 leading-tight">{i.label}</span>
          <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">{LEVE_NA_MALA_SOURCE} <ExternalLink size={10} /></span>
        </a>
      ))}
    </div>
    <p className="text-[10px] text-slate-400 mt-2 leading-snug">{PARTNER_DISCLOSURE}</p>
  </section>
);
