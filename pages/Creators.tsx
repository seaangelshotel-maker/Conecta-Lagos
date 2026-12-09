import React, { useEffect, useState } from 'react';
import { Sparkles, MapPin, Link2, FileText, Megaphone, Handshake, Ticket, MessageCircle, Instagram, CheckCircle2, ArrowRight, Users, Store, LayoutGrid, Camera, Video, Tag, UserPlus, BarChart3, Clock } from 'lucide-react';
import { SEO } from '../components/SEO';
import { getGlobalSettings } from '../services/dataService';

const ENV_WA = ((import.meta as any).env?.VITE_LAGOSGO_WHATSAPP as string | undefined)?.replace(/\D/g, '') || '';
const IG_URL = 'https://instagram.com/lagosgo';

const GIVES = [
  { icon: <Users size={22} />, title: 'Seu perfil no Lagos GO', text: 'Uma página sua dentro do guia, com os lugares que você indica e seus links.' },
  { icon: <FileText size={22} />, title: 'Matérias prontas sobre os lugares', text: 'A gente escreve e publica o conteúdo do local. Você só divulga nos Stories e no feed.' },
  { icon: <Ticket size={22} />, title: 'Link e cupom só seus', text: 'Cada indicação sua é acompanhada. Resultado real pra mostrar ao seu público.' },
  { icon: <Megaphone size={22} />, title: 'Divulgação junto com a nossa', text: 'Seu material é divulgado ao lado do conteúdo do Lagos GO: no site, no app e no Instagram.' },
  { icon: <LayoutGrid size={22} />, title: 'A ferramenta como sua força', text: 'O guia, o app e os cupons viram parte do seu trabalho: mais um motivo pra empresa e pro seu público confiarem em você.' },
];

const TEAM = [
  { icon: <Store size={20} />, text: 'Quando fecharmos conteúdo com uma empresa, ela poderá ter um criador no projeto.' },
  { icon: <LayoutGrid size={20} />, text: 'A empresa escolhe no nosso catálogo de criadores, ou a gente indica o mais combinado com o comércio ou o lugar.' },
  { icon: <FileText size={20} />, text: 'Seu valor fica apresentado na sua página: perfil, estilo de conteúdo e matérias sobre o seu trabalho.' },
];

const STEPS = [
  { n: '1', title: 'Você se apresenta', text: 'Manda seu Media Kit e conta como é o seu conteúdo.' },
  { n: '2', title: 'A gente analisa', text: 'Vemos nicho, público e se faz sentido para os dois lados.' },
  { n: '3', title: 'Montamos seu perfil', text: 'Você escolhe os lugares da região que quer indicar.' },
  { n: '4', title: 'Divulgue e acompanhe', text: 'Stories e posts com seu link. A comissão é calculada pelas indicações.' },
];

const HeroArt: React.FC = () => (
  <div aria-hidden className="relative mt-6 h-44 overflow-hidden rounded-[2rem] bg-gradient-to-br from-sky-100 via-white to-orange-100 ring-1 ring-orange-100">
    <svg viewBox="0 0 320 176" className="absolute inset-0 h-full w-full">
      <circle cx="262" cy="46" r="26" fill="#FDBA74" opacity=".9" />
      <path d="M0 132c40-18 70 10 110-4s70-22 110-6 70 4 100-8v62H0z" fill="#7DD3FC" opacity=".75" />
      <path d="M0 150c50-14 80 8 130-2s90-14 190-2v30H0z" fill="#38BDF8" opacity=".55" />
      <rect x="116" y="24" width="88" height="140" rx="16" fill="#fff" stroke="#0f2a43" strokeWidth="4" />
      <circle cx="160" cy="62" r="18" fill="none" stroke="#F97316" strokeWidth="5" />
      <circle cx="160" cy="62" r="10" fill="#FED7AA" />
      <rect x="132" y="92" width="56" height="8" rx="4" fill="#E2E8F0" />
      <rect x="132" y="108" width="40" height="8" rx="4" fill="#E2E8F0" />
      <rect x="132" y="126" width="56" height="22" rx="11" fill="#F97316" />
      <path d="M52 78c0-14 22-14 22 0 0 12-11 24-11 24S52 90 52 78z" fill="#F97316" /><circle cx="63" cy="78" r="4.5" fill="#fff" />
      <path d="M244 104l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#FBBF24" />
    </svg>
  </div>
);

const GIVE_BACK = [
  { icon: <Camera size={22} />, big: '4', unit: 'stories por mês', text: 'Mostrando o Lagos GO ou um lugar parceiro, sempre com o seu link.' },
  { icon: <Video size={22} />, big: '1', unit: 'reels ou vídeo por mês', text: 'Gravado em um parceiro do guia. Podemos reaproveitar com a sua autorização.' },
  { icon: <Tag size={22} />, big: '1', unit: 'post no feed por mês', text: 'Marcando @lagosgo e sinalizando como publi quando houver comissão.' },
  { icon: <UserPlus size={22} />, big: '+', unit: 'indicação de empresas', text: 'Conhece um negócio que cabe no guia? Apresenta pra gente. Se fechar, entra na comissão.' },
  { icon: <BarChart3 size={22} />, big: '1', unit: 'print de resultados por mês', text: 'Alcance e cliques dos stories, pro nosso relatório às empresas.' },
  { icon: <Clock size={22} />, big: '60', unit: 'dias de teste', text: 'Se funcionar para os dois lados, seguimos. Se não, encerramos sem drama.' },
];

/** Página de convite para criadores de conteúdo (parceria Lagos GO). */
export const CreatorsPage: React.FC<{ onNavigate: (page: string, params?: any) => void }> = ({ onNavigate }) => {
  const [wa, setWa] = useState(ENV_WA);

  useEffect(() => {
    if (ENV_WA) return;
    let alive = true;
    getGlobalSettings().then(s => { const d = (s.salesWhatsapp || '').replace(/\D/g, ''); if (alive && d) setWa(d); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const msg = 'Oi! Vi a página de criadores do Lagos GO e quero participar. Sou criador de conteúdo e vou te mandar meu Media Kit.';
  const href = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(msg)}` : IG_URL;
  const cta = wa ? 'Quero participar pelo WhatsApp' : 'Quero participar pelo Instagram';

  return (
    <main className="relative min-h-screen overflow-hidden bg-white font-sans text-ocean-950">
      <SEO title="Seja criador parceiro do Lagos GO" description="Divulgue a Região dos Lagos com a gente: perfil no guia, matérias prontas e link próprio. Parceria para criadores de conteúdo." />
      <div aria-hidden className="pointer-events-none absolute -top-28 -right-24 w-80 h-80 rounded-full bg-orange-200/60 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute top-[28rem] -left-32 w-72 h-72 rounded-full bg-sky-200/60 blur-3xl" />

      <div className="relative max-w-xl mx-auto px-5 pt-12 pb-16">
        <button type="button" onClick={() => onNavigate('home')} className="inline-flex items-center gap-2 text-sm font-black text-ocean-950">
          <img src="/icons/icon-192.png" alt="" className="w-8 h-8 rounded-xl" /> Lagos <span className="text-orange-500 -ml-1">GO</span>
        </button>

        <section className="mt-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-[11px] font-black uppercase tracking-wide text-orange-600 ring-1 ring-orange-100">
            <Sparkles size={12} /> Criadores fundadores
          </span>
          <h1 className="mt-4 text-4xl font-black leading-[1.05] tracking-tight">
            Faça parte do guia que está <span className="text-orange-500">nascendo</span> na Região dos Lagos.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            O Lagos GO reúne praias, passeios, eventos, cupons e os melhores lugares de Arraial do Cabo, Cabo Frio, Búzios e região.
            Estamos começando e queremos criadores que entrem agora, no começo, e cresçam junto com o projeto.
          </p>
          <HeroArt />
          <a href={href} target="_blank" rel="noopener noreferrer" data-testid="creators-cta"
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-3xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-4 text-base font-black text-white shadow-lg shadow-orange-500/30 active:scale-[0.98] transition-transform">
            {wa ? <MessageCircle size={20} /> : <Instagram size={20} />} {cta} <ArrowRight size={18} />
          </a>
          <p className="mt-2 text-center text-xs font-semibold text-slate-400">Tenha seu Media Kit em mãos.</p>
        </section>

        <section className="mt-14">
          <h2 className="text-2xl font-black tracking-tight">O que você ganha</h2>
          <ul className="mt-5 space-y-3">
            {GIVES.map(g => (
              <li key={g.title} className="flex gap-4 rounded-3xl bg-white p-4 ring-1 ring-slate-100 shadow-md shadow-slate-200/60">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-500">{g.icon}</span>
                <span>
                  <span className="block text-base font-black leading-tight">{g.title}</span>
                  <span className="mt-1 block text-sm leading-snug text-slate-500">{g.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-14 rounded-3xl bg-gradient-to-br from-orange-50 to-sky-50 p-5 ring-1 ring-orange-100">
          <h2 className="text-2xl font-black leading-tight tracking-tight">Você vira parte do nosso trabalho</h2>
          <p className="mt-2 text-sm leading-snug text-slate-600">O Lagos GO vai oferecer conteúdo e divulgação para empresas da região, e os criadores parceiros fazem parte dessa oferta.</p>
          <ul className="mt-4 space-y-3">
            {TEAM.map(t => (
              <li key={t.text} className="flex items-start gap-3 text-sm leading-snug text-ocean-950">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-orange-500 shadow-sm">{t.icon}</span>
                <span className="pt-1.5 font-semibold">{t.text}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-14">
          <h2 className="text-2xl font-black tracking-tight">O que a gente combina em troca</h2>
          <p className="mt-2 text-sm leading-snug text-slate-500">Parceria boa é troca. Metas simples e claras, para os dois lados saberem o que esperar.</p>
          <ul className="mt-5 grid grid-cols-1 gap-3">
            {GIVE_BACK.map(g => (
              <li key={g.unit} className="flex items-center gap-4 rounded-3xl bg-white p-4 ring-1 ring-slate-100 shadow-md shadow-slate-200/60">
                <span className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/25">
                  <span className="text-2xl font-black leading-none">{g.big}</span>
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-base font-black leading-tight"><span className="text-orange-500">{g.icon}</span>{g.unit}</span>
                  <span className="mt-1 block text-sm leading-snug text-slate-500">{g.text}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs font-semibold text-slate-400">Metas iniciais de referência. Combinamos por escrito com cada criador antes de começar.</p>
        </section>

        <section className="mt-14">
          <h2 className="text-2xl font-black tracking-tight">Como funciona</h2>
          <ol className="mt-5 space-y-4">
            {STEPS.map(s => (
              <li key={s.n} className="flex items-start gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-500 text-sm font-black text-white">{s.n}</span>
                <span>
                  <span className="block text-base font-black leading-tight">{s.title}</span>
                  <span className="block text-sm text-slate-500">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-14 rounded-3xl bg-slate-50 p-5 ring-1 ring-slate-100">
          <h2 className="flex items-center gap-2 text-lg font-black"><Handshake size={20} className="text-orange-500" /> Transparência desde o começo</h2>
          <ul className="mt-3 space-y-2.5 text-sm leading-snug text-slate-600">
            <li className="flex gap-2"><CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-500" /> Ainda não pagamos cachê. A parceria começa com estrutura, conteúdo, divulgação e comissão. Trabalhos com empresas, quando surgirem, serão combinados à parte.</li>
            <li className="flex gap-2"><CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-500" /> O modelo de comissão está sendo finalizado e será combinado por escrito antes de começar.</li>
            <li className="flex gap-2"><CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-500" /> Toda publicidade é sinalizada como publi, como manda a regra.</li>
            <li className="flex gap-2"><CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-500" /> Estamos analisando os perfis em ordem e respondemos a todos assim que possível.</li>
          </ul>
        </section>

        <section className="mt-12 text-center">
          <p className="inline-flex items-center gap-1 text-xs font-bold text-slate-400"><MapPin size={12} className="text-orange-500" /> Arraial • Cabo Frio • Búzios</p>
          <a href={href} target="_blank" rel="noopener noreferrer"
            className="mt-4 inline-flex items-center justify-center gap-2 rounded-3xl bg-ocean-950 px-6 py-4 text-base font-black text-white active:scale-[0.98] transition-transform">
            <Link2 size={18} /> {cta}
          </a>
          <p className="mt-6 text-[11px] font-semibold text-slate-400">lagosgo.com.br</p>
        </section>
      </div>
    </main>
  );
};
