import React, { useEffect, useMemo, useState } from 'react';
import { PhotoCredit } from '../components/PhotoCredit';
import { ArrowLeft, ArrowRight, Clock, Loader2, MapPin, BookOpen, Share2, Heart } from 'lucide-react';
import { AuthorCard } from '../components/AuthorCard';
import { shareContent } from '../services/native';
import { BlogPost, BusinessProfile, Coupon } from '../types';
import { getAllBusinesses, getCoupons, getPublicProfileById, getPublicProfiles } from '../services/dataService';
import { PublicProfile } from '../types';
import { getGuideArticles } from '../services/guideService';
import { resolveRelated, discoverCategoryFor, couponsForBusinesses } from '../services/discoverLogic';
import { ArticleCoupons, CollaborationCta } from '../components/RelatedContent';
import { useHomeConfig } from '../services/homeConfigService';
import { SEO } from '../components/SEO';
import { ArticleCard, BusinessMiniCard, GuideContent, gradientFor } from '../components/GuideCards';

interface Props { slug: string; onNavigate: (page: string, params?: any) => void; }

export const GuideArticle: React.FC<Props> = ({ slug, onNavigate }) => {
  const [articles, setArticles] = useState<BlogPost[]>([]);
  const [businesses, setBusinesses] = useState<BusinessProfile[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const { categories } = useHomeConfig();
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [a, b] = await Promise.all([getGuideArticles(false), getAllBusinesses()]);
        if (alive) { setArticles(a); setBusinesses(b); }
        getCoupons().then(c => { if (alive) setCoupons(c); }).catch(() => { /* sem cupons: a seção some */ });
      } finally { if (alive) setLoading(false); }
    })();
    window.scrollTo?.(0, 0);
    return () => { alive = false; };
  }, [slug]);

  const idx = articles.findIndex(a => a.slug === slug || a.id === slug);
  const article = idx >= 0 ? articles[idx] : null;
  const related = useMemo(() => (article ? resolveRelated(article.related, businesses) : []), [article, businesses]);
  const relatedCoupons = useMemo(() => couponsForBusinesses(coupons, related), [coupons, related]);
  const exploreCat = useMemo(() => discoverCategoryFor(related, categories), [related, categories]);
  const relatedArticles = useMemo(() => {
    if (!article) return [];
    const bySlug = (article.relatedSlugs || []).map(s => articles.find(a => a.slug === s)).filter(Boolean) as BlogPost[];
    return bySlug.length ? bySlug : articles.filter(a => a.id !== article.id && (a.collections || []).some(c => (article.collections || []).includes(c))).slice(0, 4);
  }, [article, articles]);

  const [author, setAuthor] = useState<PublicProfile | undefined>(undefined);
  useEffect(() => {
    if (!article) return;
    let alive = true;
    (async () => {
      // Guia sem autor gravado assina com o perfil do Yuri Guida (o idealizador); cada jornalista terá o seu quando tiver autoria própria.
      let a = article.authorId ? await getPublicProfileById(article.authorId).catch(() => undefined) : undefined;
      if (!a) { const all = await getPublicProfiles().catch(() => [] as PublicProfile[]); a = all.find(u => (u.name || '').trim().toLowerCase() === 'yuri guida'); }
      if (alive) setAuthor(a);
    })();
    return () => { alive = false; };
  }, [article?.id]);
  const likeKey = article ? article.id : '';
  const [isLiked, setIsLiked] = useState(false);
  useEffect(() => {
    try { setIsLiked((JSON.parse(localStorage.getItem('lagos_go_liked_posts') || '[]') as string[]).includes(likeKey)); } catch { setIsLiked(false); }
  }, [likeKey]);
  const toggleLike = () => {
    if (!likeKey) return;
    let list: string[] = [];
    try { list = JSON.parse(localStorage.getItem('lagos_go_liked_posts') || '[]'); } catch { /* lista vazia */ }
    const next = list.includes(likeKey) ? list.filter(i => i !== likeKey) : [...list, likeKey];
    try { localStorage.setItem('lagos_go_liked_posts', JSON.stringify(next)); } catch { /* sem armazenamento */ }
    setIsLiked(next.includes(likeKey));
  };
  const [shareMsg, setShareMsg] = useState('');
  const share = async () => {
    if (!article) return;
    const r = await shareContent({ title: article.title, text: article.excerpt, url: `${window.location.origin}/guia/${article.slug}` });
    setShareMsg(r === 'copied' ? 'Link copiado!' : r === 'failed' ? 'Não foi possível compartilhar.' : '');
    if (r === 'copied' || r === 'failed') setTimeout(() => setShareMsg(''), 2500);
  };

  const open = (a: BlogPost) => onNavigate('guide-article', { slug: a.slug || a.id });

  if (loading) return <div className="min-h-screen flex items-center justify-center" role="status" aria-label="Carregando"><Loader2 className="animate-spin text-ocean-600" /></div>;

  if (!article) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center text-center px-6 gap-3" data-testid="article-missing">
        <BookOpen className="text-slate-300" size={40} />
        <h1 className="font-black text-ocean-950 text-xl">Matéria não encontrada</h1>
        <p className="text-sm text-slate-500">Ela pode ter sido despublicada ou o endereço mudou.</p>
        <button onClick={() => onNavigate('blog')} className="mt-2 bg-ocean-600 text-white font-black rounded-full px-6 py-3 text-sm">Ver outras matérias</button>
      </div>
    );
  }

  const prev = idx > 0 ? articles[idx - 1] : null;
  const next = idx < articles.length - 1 ? articles[idx + 1] : null;
  const shown = showAll ? related : related.slice(0, 6);

  return (
    <div className="bg-slate-50 min-h-screen pb-28 font-sans">
      <SEO title={article.metaTitle || article.title} description={article.metaDescription || article.excerpt} image={article.imageUrl} type="article" url={`/guia/${article.slug}`}
        jsonLd={{ "@context": "https://schema.org", "@type": "Article", headline: article.title, description: article.excerpt, inLanguage: "pt-BR", datePublished: article.date, author: { "@type": "Organization", name: article.author || "Lagos GO" }, publisher: { "@type": "Organization", name: "Lagos GO" }, keywords: (article.tags || []).join(", ") }} />

      <div className={`relative h-80 md:h-[55vh] w-full overflow-hidden bg-gradient-to-br ${gradientFor(article.slug || article.id)}`}>
        {article.imageUrl && <img src={article.imageUrl} alt={article.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-slate-900/20 to-transparent" />
        <div className="absolute top-4 inset-x-4 flex justify-between items-center z-20">
          <button onClick={() => onNavigate('blog')} aria-label="Voltar para o Feed" className="bg-white/95 hover:bg-white text-slate-800 p-2.5 rounded-full shadow-lg transition-transform active:scale-90">
            <ArrowLeft size={20} />
          </button>
          <div className="flex items-center gap-2">
            <button onClick={share} aria-label="Compartilhar matéria" data-testid="share" className="bg-white/95 hover:bg-white text-slate-800 px-4 py-2.5 rounded-full shadow-lg transition-all active:scale-95 flex items-center justify-center gap-1.5 text-xs font-bold">
              <Share2 size={16} className="text-slate-500" /> Compartilhar
            </button>
            <button onClick={toggleLike} aria-label="Favoritar" className="bg-white/95 hover:bg-white text-slate-800 p-2.5 rounded-full shadow-lg transition-all active:scale-95 flex items-center justify-center">
              <Heart size={20} className={isLiked ? 'fill-red-500 text-red-500 scale-110' : 'text-slate-500'} />
            </button>
          </div>
          {shareMsg && <p role="status" className="absolute right-0 top-14 text-[11px] font-bold bg-white text-ocean-950 rounded-full px-3 py-1" data-testid="share-msg">{shareMsg}</p>}
        </div>
        <div className="absolute bottom-0 left-0 w-full p-6 md:p-12 max-w-4xl mx-auto text-white">
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-white/80">{article.category}</p>
          <h1 className="text-2xl md:text-5xl font-black leading-tight mb-3 mt-1 drop-shadow-md tracking-tight" data-testid="article-title">{article.title}</h1>
          {article.subtitle && <p className="text-base text-white/90 mb-2">{article.subtitle}</p>}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-300 text-xs font-semibold">
            <span className="flex items-center gap-1.5"><Clock size={13} /> {article.readingMinutes || 3} min de leitura</span>
            <span className="w-1 h-1 bg-slate-500 rounded-full" />
            <span className="flex items-center gap-1.5"><MapPin size={13} className="text-red-400" /> Região dos Lagos, RJ</span>
          </div>
        </div>
      </div>
      <div className="max-w-3xl mx-auto px-4 pt-2"><PhotoCredit credit={article.imageCredit} className="text-right" /></div>

      <main className="max-w-3xl mx-auto px-4 -mt-5 relative">
        <article className="bg-white rounded-3xl shadow-sm border border-slate-100 px-5 md:px-9 py-7">
          <AuthorCard author={author} category={article.category} postAuthor={article.author} />
          <p className="text-lg font-bold text-ocean-950 leading-relaxed">{article.excerpt}</p>
          <GuideContent text={article.content} />
          {article.faq && article.faq.length > 0 && (
            <section className="mt-8 pt-6 border-t border-slate-100" aria-label="Perguntas frequentes">
              <h2 className="font-black text-ocean-950 text-xl mb-3">Perguntas frequentes</h2>
              {article.faq.map((f, i) => (
                <div key={i} className="mb-4">
                  <h3 className="font-black text-ocean-950 text-[15px]">{f.q}</h3>
                  <p className="text-[15px] text-slate-700 leading-relaxed mt-1">{f.a}</p>
                </div>
              ))}
            </section>
          )}
          {article.updatedAt && article.updatedAt !== (article.date || '').slice(0, 10) && (
            <p className="mt-6 text-xs font-bold text-slate-400">Atualizado em {article.updatedAt.split('-').reverse().join('/')}</p>
          )}
          {article.tags && article.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-8 pt-6 border-t border-slate-100">
              {article.tags.map(t => <span key={t} className="text-[11px] font-bold text-ocean-600 bg-ocean-50 rounded-full px-3 py-1">#{t}</span>)}
            </div>
          )}
        </article>

        {/* Ligação com o Guia */}
        {article.related && (
          <section className="mt-8" aria-label="No Guia" data-testid="related-businesses">
            <h2 className="text-xl font-black text-ocean-950 mb-1">{article.related.label || 'Explorar no Guia'}</h2>
            <p className="text-xs text-slate-500 mb-3">Só aparece o que está cadastrado na Lagos GO.</p>
            {related.length === 0 ? (
              <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-6 text-center text-sm text-slate-500" data-testid="related-empty">
                Ainda não há cadastros ligados a este tema. <button onClick={() => onNavigate('guide')} className="font-black text-ocean-600">Abrir o Guia</button>
              </div>
            ) : (
              <>
                <div className="grid gap-3 md:grid-cols-2">{shown.map(b => <BusinessMiniCard key={b.id} business={b} onOpen={x => onNavigate('business-detail', { businessId: x.id })} />)}</div>
                {exploreCat && (
                  <button onClick={() => onNavigate('discover', { cat: exploreCat.id })} data-testid="explore-more" className="mt-3 text-sm font-black text-ocean-600 flex items-center gap-1.5">Ver todos em {exploreCat.label} <ArrowRight size={14} /></button>
                )}
                {related.length > 6 && !showAll && (
                  <button onClick={() => setShowAll(true)} className="mt-3 text-sm font-black text-ocean-600 flex items-center gap-1.5"><MapPin size={14} /> Ver todos os {related.length}</button>
                )}
              </>
            )}
          </section>
        )}

        <ArticleCoupons coupons={relatedCoupons} onNavigate={onNavigate} />

        <div className="mt-9 -mx-4"><CollaborationCta onNavigate={onNavigate} /></div>

        {relatedArticles.length > 0 && (
          <section className="mt-9" aria-label="Matérias relacionadas">
            <h2 className="text-xl font-black text-ocean-950 mb-3">Continue explorando</h2>
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">{relatedArticles.map(a => <ArticleCard key={a.id} article={a} onOpen={open} />)}</div>
          </section>
        )}

        <nav className="mt-8 grid grid-cols-2 gap-3" aria-label="Navegar entre matérias">
          {prev ? (
            <button onClick={() => open(prev)} className="text-left bg-white rounded-2xl border border-slate-100 p-4 active:scale-[0.98]">
              <span className="text-[10px] font-black uppercase text-slate-400 flex items-center gap-1"><ArrowLeft size={11} /> Anterior</span>
              <span className="block text-sm font-black text-ocean-950 mt-1 line-clamp-3">{prev.title}</span>
            </button>
          ) : <span />}
          {next ? (
            <button onClick={() => open(next)} className="text-right bg-white rounded-2xl border border-slate-100 p-4 active:scale-[0.98]">
              <span className="text-[10px] font-black uppercase text-slate-400 flex items-center gap-1 justify-end">Próxima <ArrowRight size={11} /></span>
              <span className="block text-sm font-black text-ocean-950 mt-1 line-clamp-3">{next.title}</span>
            </button>
          ) : <span />}
        </nav>
      </main>
    </div>
  );
};
