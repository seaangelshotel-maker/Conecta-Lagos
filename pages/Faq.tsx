import React from 'react';
import { ArrowLeft, ChevronDown, HelpCircle, ArrowRight } from 'lucide-react';
import { SEO } from '../components/SEO';
import { LegalFooter } from '../components/LegalFooter';
import { FAQ_TOPICS, FAQ_REVIEWED, faqTopicBySlug, faqJsonLd } from '../data/faq';

interface Props { slug?: string; onNavigate: (page: string, params?: any) => void }

const PATH_PAGE: Record<string, [string, any?]> = {
  '/descubra': ['discover'], '/passeios': ['tours'], '/eventos': ['events'], '/map': ['map'], '/cinema': ['cinema'],
  '/arraial-do-cabo': ['discover', { city: 'city_arraial_do_cabo', citySlug: 'arraial-do-cabo' }],
  '/cabo-frio': ['discover', { city: 'city_cabo_frio', citySlug: 'cabo-frio' }],
  '/buzios': ['discover', { city: 'city_buzios', citySlug: 'buzios' }],
};

const back = (onNavigate: Props['onNavigate'], fallback: () => void) => (
  <button type="button" onClick={() => { if (window.history.length > 1) window.history.back(); else fallback(); }}
    className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3.5 py-2 text-sm font-black text-slate-700 shadow-sm active:scale-95" data-testid="faq-back" aria-label="Voltar">
    <ArrowLeft size={16} /> Voltar
  </button>
);

export const Faq: React.FC<Props> = ({ slug, onNavigate }) => {
  const topic = slug ? faqTopicBySlug(slug) : undefined;
  const reviewed = new Date(`${FAQ_REVIEWED}T12:00:00`).toLocaleDateString('pt-BR');

  if (slug && !topic) {
    return (
      <div className="pb-24 pt-6 md:pt-20 bg-slate-50 min-h-screen px-4 max-w-3xl mx-auto" data-testid="faq-not-found">
        <SEO title="Perguntas não encontradas" noindex />
        {back(onNavigate, () => onNavigate('faq'))}
        <p className="text-slate-600 font-bold">Esse assunto não existe. <button className="text-orange-600 underline" onClick={() => onNavigate('faq')}>Ver todas as perguntas</button></p>
      </div>
    );
  }

  if (!topic) {
    return (
      <div className="pb-24 pt-6 md:pt-20 bg-slate-50 min-h-screen px-4 max-w-3xl mx-auto" data-testid="faq-hub">
        <SEO title="Perguntas e respostas sobre a Região dos Lagos" description="Dúvidas sobre Arraial do Cabo, Cabo Frio, Búzios e a Região dos Lagos: o que fazer, melhor época, como chegar, passeios e cupons." />
        {back(onNavigate, () => onNavigate('home'))}
        <header className="mb-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-orange-100 text-orange-600 px-3 py-1 text-xs font-black"><HelpCircle size={13} /> Perguntas</div>
          <h1 className="mt-2 text-3xl md:text-4xl font-black text-slate-900 leading-tight">Perguntas e respostas</h1>
          <p className="mt-1 text-sm text-slate-500">As dúvidas mais comuns de quem vai à Região dos Lagos, respondidas direto.</p>
        </header>
        <ul className="space-y-3">
          {FAQ_TOPICS.map(t => (
            <li key={t.slug}>
              <a href={`/perguntas/${t.slug}`} onClick={e => { e.preventDefault(); onNavigate('faq', { slug: t.slug }); }}
                className="flex items-center justify-between gap-3 bg-white rounded-3xl border border-slate-100 p-4 shadow-sm active:scale-[0.99]" data-testid="faq-topic-link">
                <span>
                  <span className="block font-black text-slate-900">{t.title}</span>
                  <span className="block text-xs text-slate-500 mt-0.5">{t.items.length} perguntas</span>
                </span>
                <ArrowRight size={18} className="text-orange-500 shrink-0" />
              </a>
            </li>
          ))}
        </ul>
        <LegalFooter onNavigate={onNavigate} />
      </div>
    );
  }

  return (
    <div className="pb-24 pt-6 md:pt-20 bg-slate-50 min-h-screen px-4 max-w-3xl mx-auto" data-testid="faq-topic">
      <SEO title={topic.title} description={topic.description} jsonLd={faqJsonLd(topic)} />
      {back(onNavigate, () => onNavigate('faq'))}
      <header className="mb-5">
        <div className="inline-flex items-center gap-2 rounded-full bg-orange-100 text-orange-600 px-3 py-1 text-xs font-black"><HelpCircle size={13} /> Perguntas</div>
        <h1 className="mt-2 text-2xl md:text-3xl font-black text-slate-900 leading-tight">{topic.title}</h1>
        <p className="mt-1 text-sm text-slate-500">{topic.intro}</p>
      </header>
      <div className="space-y-2.5">
        {topic.items.map((it, i) => (
          <details key={it.q} open={i === 0} className="group bg-white rounded-2xl border border-slate-100 shadow-sm" data-testid="faq-item">
            <summary className="flex items-center justify-between gap-3 cursor-pointer list-none p-4 font-black text-slate-900 text-[15px]">
              <h2 className="text-[15px] font-black leading-snug">{it.q}</h2>
              <ChevronDown size={18} className="text-orange-500 shrink-0 transition-transform group-open:rotate-180" />
            </summary>
            <p className="px-4 pb-4 -mt-1 text-sm leading-relaxed text-slate-600">{it.a}</p>
          </details>
        ))}
      </div>
      <nav className="mt-6 flex flex-wrap gap-2" aria-label="Veja também">
        {topic.links.map(l => (
          <a key={l.path} href={l.path} onClick={e => { e.preventDefault(); const m = PATH_PAGE[l.path]; if (m) onNavigate(m[0], m[1]); }}
            className="rounded-full bg-orange-500 text-white px-4 py-2 text-sm font-black active:scale-95">{l.label}</a>
        ))}
        <a href="/perguntas" onClick={e => { e.preventDefault(); onNavigate('faq'); }} className="rounded-full bg-white border border-slate-200 text-slate-700 px-4 py-2 text-sm font-black active:scale-95">Outros assuntos</a>
      </nav>
      <p className="mt-4 text-[11px] text-slate-400">Revisado em {reviewed}. Preços, taxas, horários e regras de acesso mudam: confirme com o órgão ou a empresa antes de viajar.</p>
      <LegalFooter onNavigate={onNavigate} />
    </div>
  );
};
