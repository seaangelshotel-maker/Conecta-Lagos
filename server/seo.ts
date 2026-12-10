/**
 * SEO no servidor (Vercel Functions), sem credenciais: lê o Firestore pela API REST pública
 * (as regras já liberam leitura de empresas, matérias, posts e coleções).
 *
 * - /sitemap.xml  → buildSitemap()
 * - /robots.txt   → buildRobots()
 * - páginas para robôs (Google, WhatsApp, Facebook…) → renderForBot(): o mesmo index.html com
 *   título, descrição, imagem, canônico, JSON-LD e um resumo em texto de cada página.
 */
import type { Req, Res } from './http.js';
import { businessPublicRating } from '../services/reviewRules.js';
import { FAQ_TOPICS, faqTopicBySlug, faqJsonLd } from '../data/faq.js';
import { OFFICIAL_SITE_URL, CITY_LANDINGS, cityLandingBySlug, isKnownPath, PRIVATE_PATH_RE } from '../services/seoRoutes.js';

const PROJECT = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'conectario-dd04b';
const API_KEY = process.env.VITE_FIREBASE_API_KEY || 'AIzaSyCLyaiF_RVOd4BXNE9sZ4sGNsjlqu6ihdQ';
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const BRAND = 'Lagos GO';
const HOME_TITLE = 'Lagos GO — Guia da Região dos Lagos: Arraial, Cabo Frio e Búzios';
const DEFAULT_DESC = 'Onde ir, o que fazer e como economizar na Região dos Lagos: passeios, restaurantes, hospedagens, eventos e cupons em Arraial do Cabo, Cabo Frio e Búzios. Tudo conferido, num app só.';

/* ---------- utilidades ---------- */

/**
 * Domínio público. Sempre o oficial (lagosgo.com.br), mesmo quando a página é aberta pelo endereço
 * técnico da Vercel: assim o Google nunca indexa a cópia. SITE_URL pode trocar o oficial; só em
 * desenvolvimento (localhost) usa o host da requisição.
 */
export const siteUrl = (req?: Req) => {
  const host = String((req?.headers['x-forwarded-host'] as string) || req?.headers.host || '').split(',')[0].trim();
  if (/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return `http://${host}`;
  return (process.env.SITE_URL || OFFICIAL_SITE_URL).replace(/\/+$/, '');
};

export const esc = (s: unknown) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const clip = (s: string, n: number) => { const t = (s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };

/** Converte o formato de valores do Firestore REST em objeto comum. */
export const fromFs = (v: any): any => {
  if (!v || typeof v !== 'object') return v;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFs);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, fromFs(x)]));
  return v;
};
const docToObj = (d: any) => ({ id: String(d.name).split('/').pop(), ...fromFs({ mapValue: { fields: d.fields || {} } }) });

/** Chamadas ao Firestore (REST) levam o Referer do site oficial: a chave de API é restrita por domínio no Google Cloud. */
const fsFetch = (url: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}) =>
  fetch(url, { ...init, headers: { Referer: `${OFFICIAL_SITE_URL}/`, ...(init.headers || {}) } });

const fsGet = async (path: string): Promise<any | null> => {
  const r = await fsFetch(`${FS}/${path}?key=${API_KEY}`);
  if (!r.ok) return null;
  return docToObj(await r.json());
};

/** Lista uma coleção inteira em páginas (limite de segurança de 2.000 documentos). */
const fsList = async (collection: string, mask: string[]): Promise<any[]> => {
  const out: any[] = []; let token = '';
  const fields = mask.map(f => `mask.fieldPaths=${encodeURIComponent(f)}`).join('&');
  for (let i = 0; i < 10; i++) {
    const r = await fsFetch(`${FS}/${collection}?pageSize=200&${fields}&key=${API_KEY}${token ? `&pageToken=${token}` : ''}`);
    if (!r.ok) break;
    const j: any = await r.json();
    (j.documents || []).forEach((d: any) => out.push(docToObj(d)));
    if (!j.nextPageToken) break;
    token = j.nextPageToken;
  }
  return out;
};

/** Matéria criada pelo admin com outro id: procura pelo slug. */
const fsFindBySlug = async (slug: string): Promise<any | null> => {
  const r = await fsFetch(`${FS}:runQuery?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'blog_posts' }], where: { fieldFilter: { field: { fieldPath: 'slug' }, op: 'EQUAL', value: { stringValue: slug } } }, limit: 1 } }),
  });
  if (!r.ok) return null;
  const rows: any[] = await r.json();
  const d = rows.find(x => x.document)?.document;
  return d ? docToObj(d) : null;
};

/** Consulta simples por igualdade (a regra de eventos só libera leitura filtrada por status). */
const fsQueryEq = async (collection: string, field: string, value: string, limit = 500): Promise<any[]> => {
  const r = await fsFetch(`${FS}:runQuery?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: collection }], where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } } }, limit } }),
  });
  if (!r.ok) return [];
  const rows: any[] = await r.json();
  return rows.filter(x => x.document).map(x => docToObj(x.document));
};

const isLive = (b: any) => !b.isBlocked && (!b.status || b.status === 'approved');
const isPublished = (p: any) => p.status !== 'draft' && p.status !== 'deleted' && !!p.title;
const isoDate = (s?: string) => { const m = String(s || '').match(/^\d{4}-\d{2}-\d{2}/); return m ? m[0] : ''; };

/* ---------- sitemap e robots ---------- */

const STATIC_PAGES: { path: string; priority: string; freq: string }[] = [
  { path: '/', priority: '1.0', freq: 'daily' },
  ...CITY_LANDINGS.map(c => ({ path: `/${c.slug}`, priority: '0.9', freq: 'daily' })),
  { path: '/descubra', priority: '0.9', freq: 'daily' },
  { path: '/blog', priority: '0.9', freq: 'daily' },
  { path: '/eventos', priority: '0.8', freq: 'daily' },
  { path: '/passeios', priority: '0.8', freq: 'daily' },
  { path: '/guide', priority: '0.8', freq: 'weekly' },
  { path: '/perguntas', priority: '0.8', freq: 'weekly' },
  ...FAQ_TOPICS.map(t => ({ path: `/perguntas/${t.slug}`, priority: '0.8', freq: 'weekly' })),
  { path: '/map', priority: '0.6', freq: 'weekly' },
  { path: '/collections', priority: '0.6', freq: 'weekly' },
  { path: '/ajuda', priority: '0.6', freq: 'daily' },
  { path: '/pricing-plans', priority: '0.5', freq: 'monthly' },
  { path: '/privacidade', priority: '0.2', freq: 'yearly' },
  { path: '/termos', priority: '0.2', freq: 'yearly' },
  { path: '/excluir-conta', priority: '0.2', freq: 'yearly' },
];

const todayBR = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);

export const sitemapEntries = async () => {
  const [biz, posts, cols, events] = await Promise.all([
    fsList('businesses', ['status', 'isBlocked', 'name']).catch(() => []),
    fsList('blog_posts', ['status', 'title', 'kind', 'slug', 'date', 'updatedAt']).catch(() => []),
    fsList('collections', ['active', 'title']).catch(() => []),
    fsQueryEq('events', 'status', 'published').catch(() => []),
  ]);
  const entries: { path: string; lastmod?: string; priority: string; freq: string }[] = [...STATIC_PAGES];
  biz.filter(isLive).forEach(b => entries.push({ path: `/business/${encodeURIComponent(b.id)}`, priority: '0.7', freq: 'weekly' }));
  posts.filter(isPublished).forEach(p => entries.push({
    path: p.kind === 'guia' ? `/guia/${encodeURIComponent(p.slug || p.id)}` : `/blog/${encodeURIComponent(p.id)}`,
    lastmod: isoDate(p.updatedAt) || isoDate(p.date), priority: p.kind === 'guia' ? '0.8' : '0.6', freq: p.kind === 'guia' ? 'weekly' : 'monthly',
  }));
  cols.filter(c => c.active !== false && c.title).forEach(c => entries.push({ path: `/collection/${encodeURIComponent(c.id)}`, priority: '0.5', freq: 'weekly' }));
  // Eventos publicados que ainda não acabaram (os encerrados saem do mapa do site).
  const today = todayBR();
  events.filter(e => e.title && (e.endDate || e.startDate || '') >= today)
    .forEach(e => entries.push({ path: `/eventos/${encodeURIComponent(e.id)}`, lastmod: isoDate(e.startDate) <= today ? today : '', priority: '0.7', freq: 'daily' }));
  return entries;
};

export const buildSitemap = async (base: string) => {
  const entries = await sitemapEntries();
  const urls = entries.map(e => `  <url><loc>${esc(base + e.path)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ''}<changefreq>${e.freq}</changefreq><priority>${e.priority}</priority></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
};

export const buildRobots = (base: string) => [
  'User-agent: *',
  'Allow: /',
  'Disallow: /admin-dashboard',
  'Disallow: /journalist-dashboard',
  'Disallow: /user-dashboard',
  'Disallow: /super-admin-dashboard',
  'Disallow: /login',
  'Disallow: /create-business',
  'Disallow: /search',
  'Disallow: /subscribe',
  'Disallow: /previa/',
  'Disallow: /previa-dica/',
  'Disallow: /ajuda/gerenciar/',
  'Disallow: /ajuda/editar/',
  'Disallow: /api/',
  '',
  `Sitemap: ${base}/sitemap.xml`,
  '',
].join('\n');

/* ---------- metadados por página ---------- */

export interface PageMeta {
  title: string; description: string; image?: string; type: 'website' | 'article';
  canonical: string; jsonLd: any[]; body: string; noindex?: boolean; notFound?: boolean;
}

const breadcrumbs = (base: string, items: [string, string][]) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: base + path })),
});

const CITY: Record<string, string> = {
  city_arraial_do_cabo: 'Arraial do Cabo', city_cabo_frio: 'Cabo Frio', city_buzios: 'Armação dos Búzios', city_araruama: 'Araruama', city_sao_pedro_da_aldeia: 'São Pedro da Aldeia', city_saquarema: 'Saquarema', city_iguaba_grande: 'Iguaba Grande', arraial: 'Arraial do Cabo',
  'arraial-do-cabo': 'Arraial do Cabo', 'cabo-frio': 'Cabo Frio', buzios: 'Armação dos Búzios', 'sao-pedro-da-aldeia': 'São Pedro da Aldeia',
  'iguaba-grande': 'Iguaba Grande', araruama: 'Araruama', saquarema: 'Saquarema',
};
const longDate = (iso?: string) => {
  const d = isoDate(iso); if (!d) return '';
  try { return new Date(`${d}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' }); } catch { return d; }
};
/** Só endereço de imagem vale para o Google: foto gravada como texto (base64) fica de fora dos dados estruturados. */
/** Foto gravada como texto (base64) não serve para prévia de link: vira endereço /api/img que entrega a imagem de verdade. */
export const ogImg = (base: string, collection: string, id: string, field: string, value?: string): string | undefined =>
  value && value.startsWith('data:image/') ? `${base}/api/render?img=1&c=${collection}&id=${encodeURIComponent(id)}&f=${field}` : value;
/** Foto principal do item: a capa; se não tiver, a primeira foto da galeria. Base64 vira link de imagem de verdade. */
export const mainPhoto = (base: string, collection: string, d: any, primary: string): string | undefined => {
  const id = d?.id; if (!id) return undefined;
  const first = d[primary];
  if (typeof first === 'string' && first) return ogImg(base, collection, id, primary, first);
  const g: any[] = Array.isArray(d.gallery) ? d.gallery : [];
  const i = g.findIndex(x => typeof x === 'string' && x);
  if (i < 0) return undefined;
  return g[i].startsWith('data:image/') ? `${base}/api/render?img=1&c=${collection}&id=${encodeURIComponent(id)}&f=gallery&i=${i}` : g[i];
};
/** Guia sem foto própria: usa a primeira imagem do texto, a capa do lugar com o mesmo nome do título ou a foto de um guia relacionado. */
const guiaPhoto = async (base: string, a: any): Promise<string | undefined> => {
  const own = mainPhoto(base, 'blog_posts', a, 'imageUrl');
  if (own) return own;
  const inText = String(a.content || '').match(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)|<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
  if (inText) return inText[1] || inText[2];
  const name = String(a.title || '').split(/[:–—-]/)[0].trim();
  if (name) {
    const hits = await fsQueryEq('businesses', 'name', name, 3).catch(() => [] as any[]);
    for (const b of hits) { if (!isLive(b)) continue; const ph = mainPhoto(base, 'businesses', b, 'coverImage'); if (ph) return ph; }
  }
  for (const rs of (Array.isArray(a.relatedSlugs) ? a.relatedSlugs : []).slice(0, 3)) {
    const r = await fsGet(`blog_posts/guia_${rs}`).catch(() => null);
    const ph = r && isPublished(r) ? mainPhoto(base, 'blog_posts', r, 'imageUrl') : undefined;
    if (ph) return ph;
  }
  return undefined;
};
export const httpImg = (u?: string): string | undefined => (u && /^https?:\/\//.test(u) ? u : undefined);

const NOT_FOUND = (def: PageMeta, title: string): PageMeta => ({ ...def, title: `${title} | ${BRAND}`, noindex: true, notFound: true, body: `<h1>${esc(title)}</h1><p>Esta página não existe ou foi retirada. Volte ao <a href="/">início do ${BRAND}</a>.</p>` });
const TOURIST_SUBS = ['praias', 'trilhas', 'natureza', 'mirantes', 'pontos históricos', 'cultura'];

const businessType = (b: any) => {
  const sub = String(b.subcategory || '').toLowerCase();
  const cat = String(b.category || '').toLowerCase();
  if (sub === 'praias') return 'Beach';
  if (TOURIST_SUBS.includes(sub)) return 'TouristAttraction';
  if (cat.includes('hosped')) return 'LodgingBusiness';
  if (cat.includes('gastro')) return 'FoodEstablishment';
  if (cat.includes('compras')) return 'Store';
  return 'LocalBusiness';
};

const realRating = (b: any) => {
  const r = businessPublicRating(b); // só com avaliações verificadas suficientes (evita nota falsa no Google)
  return r ? { avg: r.rating, n: r.count } : null;
};

const textOf = (md: string) => String(md || '').split('\n').map(l => l.replace(/^#+\s*|^-\s*|^>\s*(Dica|Alerta|Confirme|Prático):\s*/i, '').replace(/\*\*/g, '')).join('\n');

export const pageMeta = async (path: string, base: string): Promise<PageMeta> => {
  const clean = path.replace(/\/+$/, '') || '/';
  const canonical = base + (clean === '/' ? '/' : clean);
  const def: PageMeta = { title: HOME_TITLE, description: DEFAULT_DESC, type: 'website', canonical, jsonLd: [], body: '' };

  let m: RegExpMatchArray | null;
  if ((m = clean.match(/^\/business\/([^/]+)$/))) {
    const b = await fsGet(`businesses/${decodeURIComponent(m[1])}`).catch(() => null);
    if (!b || !isLive(b)) return NOT_FOUND(def, 'Lugar não encontrado');
    const city = CITY[b.cityId] || '';
    const desc = clip(b.description || `${b.subcategory || b.category || 'Lugar'} em ${city || 'Região dos Lagos'}.`, 160);
    const rating = realRating(b);
    const ld: any = {
      '@context': 'https://schema.org', '@type': businessType(b), name: b.name, description: clip(b.description || '', 500) || undefined,
      url: canonical, image: httpImg(b.coverImage), telephone: b.phone || undefined,
      address: b.address ? { '@type': 'PostalAddress', streetAddress: b.address, addressLocality: city || undefined, addressRegion: 'RJ', addressCountry: 'BR' } : undefined,
      geo: typeof b.lat === 'number' && typeof b.lng === 'number' ? { '@type': 'GeoCoordinates', latitude: b.lat, longitude: b.lng } : undefined,
      sameAs: [b.website, b.instagram && (String(b.instagram).startsWith('http') ? b.instagram : `https://instagram.com/${String(b.instagram).replace('@', '')}`)].filter(Boolean),
      aggregateRating: rating ? { '@type': 'AggregateRating', ratingValue: rating.avg.toFixed(1), reviewCount: rating.n } : undefined,
    };
    return {
      title: `${b.name}${city ? ` em ${city}` : ''} | ${BRAND}`, description: desc, image: mainPhoto(base, 'businesses', b, 'coverImage'), type: 'website', canonical,
      jsonLd: [ld, breadcrumbs(base, [['Início', '/'], ['Lugares', '/descubra'], [b.name, clean]])],
      body: `<h1>${esc(b.name)}</h1><p>${esc(b.subcategory || b.category || '')}${city ? ` — ${esc(city)}` : ''}</p>${b.address ? `<p>${esc(b.address)}</p>` : ''}<p>${esc(b.description || '')}</p>`,
    };
  }

  if ((m = clean.match(/^\/guia\/([^/]+)$/))) {
    const slug = decodeURIComponent(m[1]);
    const a = (await fsGet(`blog_posts/guia_${slug}`).catch(() => null)) || (await fsFindBySlug(slug).catch(() => null));
    if (!a || !isPublished(a)) return NOT_FOUND(def, 'Matéria não encontrada');
    const faq: { q: string; a: string }[] = Array.isArray(a.faq) ? a.faq.filter((f: any) => f && f.q && f.a) : [];
    const tipoLd = ['Article', 'BlogPosting', 'NewsArticle'].includes(String(a.schemaType || '').split(' ')[0]) ? String(a.schemaType).split(' ')[0] : 'Article';
    const words = textOf(a.content || '').split(/\s+/).filter(Boolean).length;
    const ld = {
      '@context': 'https://schema.org', '@type': tipoLd, headline: clip(a.title, 110), description: a.excerpt, inLanguage: 'pt-BR',
      datePublished: isoDate(a.date) || undefined, dateModified: isoDate(a.updatedAt) || isoDate(a.date) || undefined, image: httpImg(a.imageUrl),
      author: { '@type': 'Organization', name: a.author || BRAND, url: base }, publisher: { '@type': 'Organization', name: BRAND, url: base },
      mainEntityOfPage: canonical, keywords: (a.metaKeywords || (a.tags || []).join(', ')) || undefined, articleSection: a.category,
      wordCount: words || undefined, isAccessibleForFree: true,
    };
    const faqLd = faq.length ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) } : null;
    return {
      title: `${a.metaTitle || a.title} | ${BRAND}`, description: clip(a.metaDescription || a.excerpt || '', 160), image: await guiaPhoto(base, a), type: 'article', canonical,
      jsonLd: [ld, ...(faqLd ? [faqLd] : []), breadcrumbs(base, [['Início', '/'], ['Guia', '/guide'], [a.title, clean]])],
      body: `<article><h1>${esc(a.title)}</h1>${a.subtitle ? `<p>${esc(a.subtitle)}</p>` : ''}<p>${esc(a.excerpt)}</p>${textOf(a.content).split('\n').filter(Boolean).map(l => `<p>${esc(l)}</p>`).join('')}${faq.map(f => `<h2>${esc(f.q)}</h2><p>${esc(f.a)}</p>`).join('')}</article>`,
    };
  }

  if ((m = clean.match(/^\/blog\/([^/]+)$/))) {
    const p = await fsGet(`blog_posts/${decodeURIComponent(m[1])}`).catch(() => null);
    if (!p || !isPublished(p)) return NOT_FOUND(def, 'Publicação não encontrada');
    if (p.kind === 'guia') return { ...def, canonical: `${base}/guia/${encodeURIComponent(p.slug || p.id)}` };
    const ld = {
      '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.excerpt, inLanguage: 'pt-BR',
      datePublished: isoDate(p.date) || undefined, image: httpImg(p.imageUrl),
      author: { '@type': 'Person', name: p.author || BRAND }, publisher: { '@type': 'Organization', name: BRAND }, mainEntityOfPage: canonical,
    };
    return {
      title: `${p.title} | ${BRAND}`, description: clip(p.excerpt || '', 160), image: mainPhoto(base, 'blog_posts', p, 'imageUrl'), type: 'article', canonical,
      jsonLd: [ld, breadcrumbs(base, [['Início', '/'], ['Feed', '/blog'], [p.title, clean]])],
      body: `<article><h1>${esc(p.title)}</h1><p>${esc(p.excerpt)}</p><div>${esc(textOf(p.content || '')).slice(0, 4000)}</div></article>`,
    };
  }

  if ((m = clean.match(/^\/eventos\/([^/]+)$/))) {
    const e = await fsGet(`events/${decodeURIComponent(m[1])}`).catch(() => null);
    if (!e || e.status !== 'published' || !e.title) return NOT_FOUND(def, 'Evento não encontrado');
    const city = CITY[e.cityId] || '';
    const when = e.endDate && e.endDate !== e.startDate ? `de ${longDate(e.startDate)} a ${longDate(e.endDate)}` : `em ${longDate(e.startDate)}`;
    const place = [e.locationName, city].filter(Boolean).join(', ');
    const desc = clip(e.description || `${e.title} ${when}${place ? `, ${place}` : ''}. Veja horário, local e como chegar no ${BRAND}.`, 160);
    const end = e.endDate && e.endDate >= e.startDate ? e.endDate : e.startDate;
    const ld = {
      '@context': 'https://schema.org', '@type': 'Event', name: e.title, description: clip(e.description || '', 500) || undefined,
      startDate: e.startTime ? `${e.startDate}T${e.startTime}:00-03:00` : e.startDate,
      endDate: e.endTime ? `${end}T${e.endTime}:00-03:00` : end,
      eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: { '@type': 'Place', name: e.locationName || city || 'Região dos Lagos', address: { '@type': 'PostalAddress', streetAddress: e.address || undefined, addressLocality: city || undefined, addressRegion: 'RJ', addressCountry: 'BR' } },
      image: e.coverImage && /^https?:\/\//.test(e.coverImage) ? e.coverImage : undefined,
      isAccessibleForFree: e.isFree ? true : undefined, url: canonical,
    };
    return {
      title: `${e.title}${city ? ` em ${city}` : ''} | ${BRAND}`, description: desc, image: mainPhoto(base, 'events', e, 'coverImage'), type: 'website', canonical,
      jsonLd: [ld, breadcrumbs(base, [['Início', '/'], ['Eventos', '/eventos'], [e.title, clean]])],
      body: `<article><h1>${esc(e.title)}</h1><p>${esc(when)}${place ? ` — ${esc(place)}` : ''}</p>${e.address ? `<p>${esc(e.address)}</p>` : ''}<p>${esc(e.description || '')}</p></article>`,
    };
  }

  if ((m = clean.match(/^\/collection\/([^/]+)$/))) {
    const c = await fsGet(`collections/${decodeURIComponent(m[1])}`).catch(() => null);
    if (!c || c.active === false) return NOT_FOUND(def, 'Coleção não encontrada');
    return { ...def, title: `${c.title} | ${BRAND}`, description: clip(c.description || `Coleção ${c.title} no ${BRAND}.`, 160), image: ogImg(base, 'collections', c.id, 'coverImage', c.coverImage), body: `<h1>${esc(c.title)}</h1><p>${esc(c.description || '')}</p>` };
  }

  if (clean === '/perguntas') {
    const t = 'Perguntas e respostas sobre a Região dos Lagos';
    const d = 'Dúvidas sobre Arraial do Cabo, Cabo Frio, Búzios e a Região dos Lagos: o que fazer, melhor época, como chegar, passeios e cupons.';
    return { ...def, title: `${t} | ${BRAND}`, description: d, canonical,
      jsonLd: [breadcrumbs(base, [['Início', '/'], ['Perguntas', '/perguntas']])],
      body: `<h1>${esc(t)}</h1><p>${esc(d)}</p><ul>${FAQ_TOPICS.map(x => `<li><a href="/perguntas/${x.slug}">${esc(x.title)}</a></li>`).join('')}</ul>` };
  }
  const faqSlug = (clean.match(/^\/perguntas\/([^/]+)$/) || [])[1];
  if (faqSlug) {
    const topic = faqTopicBySlug(faqSlug);
    if (!topic) return NOT_FOUND(def, 'Assunto não encontrado');
    return { ...def, title: `${topic.title} | ${BRAND}`, description: topic.description, canonical,
      jsonLd: [faqJsonLd(topic), breadcrumbs(base, [['Início', '/'], ['Perguntas', '/perguntas'], [topic.title, clean]])],
      body: `<h1>${esc(topic.title)}</h1><p>${esc(topic.intro)}</p>${topic.items.map(i => `<h2>${esc(i.q)}</h2><p>${esc(i.a)}</p>`).join('')}` };
  }

  if (clean === '/links') {
    const t = 'Baixe o app Lagos GO: o guia da Região dos Lagos';
    const d = 'Praias, passeios, eventos e cupons em Arraial do Cabo, Cabo Frio e Búzios. Toque para baixar o app ou acessar o site.';
    return { ...def, title: t, description: d, canonical, image: `${base}/og-image-links-quadrada.jpg`, body: `<h1>${esc(t)}</h1><p>${esc(d)}</p>` };
  }

  if (clean === '/criadores') {
    const t = 'Seja criador do Lagos GO | Parceria para criadores da Região dos Lagos';
    const d = 'Perfil no guia, matérias prontas e link próprio. Cadastre-se como criador parceiro e divulgue a Região dos Lagos com a gente.';
    return { ...def, title: t, description: d, canonical, image: `${base}/og-image-criadores-quadrada.jpg`, body: `<h1>${esc(t)}</h1><p>${esc(d)}</p>` };
  }

  const STATIC: Record<string, [string, string]> = {
    '/': [HOME_TITLE, DEFAULT_DESC],
    '/descubra': [`Lugares na Região dos Lagos | ${BRAND}`, 'Praias, restaurantes, passeios, hospedagens e serviços em Arraial do Cabo, Cabo Frio e Búzios, com filtros e comodidades.'],
    '/blog': [`Feed: notícias, matérias e dicas | ${BRAND}`, 'Notícias, matérias, eventos e dicas da Região dos Lagos para moradores e visitantes.'],
    '/guide': [`Guia de empresas | ${BRAND}`, 'Empresas e serviços da Região dos Lagos.'],
    '/passeios': [`Passeios na Região dos Lagos | ${BRAND}`, 'Passeios de barco, mergulho e experiências em Arraial do Cabo, Cabo Frio e Búzios. Veja as datas com vaga e peça sua reserva.'],
    '/eventos': [`Agenda de eventos da Região dos Lagos | ${BRAND}`, 'Shows, festivais, feiras, esportes e eventos em Arraial do Cabo, Cabo Frio, Búzios e toda a Região dos Lagos.'],
    '/map': [`Mapa da Região dos Lagos | ${BRAND}`, 'Mapa com praias, restaurantes, passeios e hospedagens de Arraial do Cabo, Cabo Frio e Búzios.'],
    '/pricing-plans': [`Planos para empresas | ${BRAND}`, 'Coloque sua empresa na frente de quem visita e de quem mora na Região dos Lagos, com ficha completa, cupons e eventos.'],
    '/collections': [`Coleções | ${BRAND}`, 'Coleções temáticas de lugares e experiências na Região dos Lagos.'],
    '/ajuda': [`Ajuda Colaborativa | ${BRAND}`, 'Trabalhos pontuais, vagas e colaborações entre pessoas e empresas da Região dos Lagos.'],
    '/privacidade': [`Política de Privacidade | ${BRAND}`, 'Como o Lagos GO trata seus dados pessoais, conforme a LGPD.'],
    '/termos': [`Termos de Uso | ${BRAND}`, 'Regras de uso do Lagos GO.'],
    '/excluir-conta': [`Excluir conta | ${BRAND}`, 'Como excluir sua conta do Lagos GO e os dados associados.'],
  };
  if (STATIC[clean]) {
    const [title, description] = STATIC[clean];
    const jsonLd = clean === '/' ? [
      { '@context': 'https://schema.org', '@type': 'WebSite', name: BRAND, url: base + '/', inLanguage: 'pt-BR',
        potentialAction: { '@type': 'SearchAction', target: `${base}/descubra?q={search_term_string}`, 'query-input': 'required name=search_term_string' } },
      { '@context': 'https://schema.org', '@type': 'Organization', name: BRAND, url: base + '/', logo: `${base}/icons/icon-512.png`,
        description: 'Guia e app da Região dos Lagos (RJ) com lugares conferidos, passeios, eventos e cupons.', areaServed: ['Arraial do Cabo', 'Cabo Frio', 'Búzios'],
        sameAs: ['https://www.instagram.com/lagosgooficial/'] },
      { '@context': 'https://schema.org', '@type': 'MobileApplication', name: BRAND, operatingSystem: 'Android', applicationCategory: 'TravelApplication', inLanguage: 'pt-BR',
        url: 'https://play.google.com/store/apps/details?id=org.lagosgo.app', offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
        description: 'App do Lagos GO: guia da Região dos Lagos com passeios, restaurantes, hospedagens, eventos e cupons.' },
    ] : [];
    const home = clean === '/' ? `<p>O Lagos GO é o guia e o aplicativo da Região dos Lagos (RJ). Reúne lugares conferidos, passeios, restaurantes, hospedagens, eventos e cupons de desconto em Arraial do Cabo, Cabo Frio e Búzios, sem comissão para as empresas.</p><h2>Para que serve</h2><ul><li>Descobrir onde ir e o que fazer, com informação conferida.</li><li>Ver a agenda de eventos e a programação do cinema do Shopping Park Lagos.</li><li>Usar cupons de desconto em restaurantes e hospedagens parceiras.</li><li>Reservar passeios com a Guida Trips.</li></ul><p><a href="/perguntas">Perguntas e respostas sobre a Região dos Lagos</a></p>` : '';
    return { ...def, title, description, jsonLd, body: `<h1>${esc(title)}</h1><p>${esc(description)}</p>${home}` };
  }
  const cityPage = cityLandingBySlug(clean.slice(1));
  if (cityPage) {
    const biz = await fsList('businesses', ['status', 'isBlocked', 'name', 'cityId', 'category', 'subcategory']).catch(() => []);
    const here = biz.filter(isLive).filter(b => b.cityId === cityPage.cityId).slice(0, 30);
    const ld = [
      { '@context': 'https://schema.org', '@type': 'CollectionPage', name: cityPage.title, description: cityPage.description, url: canonical, inLanguage: 'pt-BR',
        about: { '@type': 'City', name: cityPage.name, containedInPlace: { '@type': 'AdministrativeArea', name: 'Região dos Lagos, RJ' } } },
      ...(here.length ? [{ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: here.map((b, i) => ({ '@type': 'ListItem', position: i + 1, name: b.name, url: `${base}/business/${encodeURIComponent(b.id)}` })) }] : []),
      breadcrumbs(base, [['Início', '/'], [cityPage.name, clean]]),
    ];
    return { ...def, title: `${cityPage.title} | ${BRAND}`, description: cityPage.description, jsonLd: ld,
      body: `<h1>${esc(cityPage.title)}</h1><p>${esc(cityPage.intro)}</p><ul>${here.map(b => `<li><a href="/business/${encodeURIComponent(b.id)}">${esc(b.name)}</a></li>`).join('')}</ul>` };
  }
  if (PRIVATE_PATH_RE.test(clean)) return { ...def, noindex: true };
  if (!isKnownPath(clean)) return NOT_FOUND(def, 'Página não encontrada');
  return def;
};

/** Injeta os metadados no index.html do app (o app React continua igual para quem abre). */
export const injectMeta = (html: string, meta: PageMeta, base: string) => {
  const image = meta.image && /^https?:\/\//.test(meta.image) ? meta.image : `${base}/og-image.jpg`;
  const tags = [
    `<title>${esc(meta.title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}" />`,
    `<link rel="canonical" href="${esc(meta.canonical)}" />`,
    meta.noindex ? '<meta name="robots" content="noindex, follow" />' : '<meta name="robots" content="index, follow, max-image-preview:large" />',
    `<meta property="og:type" content="${meta.type}" />`,
    `<meta property="og:site_name" content="${BRAND}" />`,
    `<meta property="og:locale" content="pt_BR" />`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta property="og:url" content="${esc(meta.canonical)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(meta.title)}" />`,
    `<meta name="twitter:description" content="${esc(meta.description)}" />`,
    `<meta name="twitter:image" content="${esc(image)}" />`,
    ...meta.jsonLd.map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`),
  ].join('\n    ');
  let out = html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+(name|property)="(description|og:[^"]+|twitter:[^"]+)"[^>]*>\s*/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, '');
  out = out.replace(/<head>/i, `<head>\n    ${tags}`);
  if (meta.body) out = out.replace(/<div id="root"><\/div>/i, `<div id="root"><div id="seo-content">${meta.body}</div></div>`);
  return out;
};

/* ---------- handlers ---------- */

const IMG_ALLOWED: Record<string, string[]> = { blog_posts: ['imageUrl', 'gallery'], businesses: ['coverImage', 'gallery'], events: ['coverImage', 'gallery'], collections: ['coverImage'] };

/** Entrega a foto principal gravada em base64 como imagem de verdade (para WhatsApp, Instagram, Facebook). */
export const handleImg = async (req: Req, res: Res) => {
  try {
    const url = new URL(req.url || '/', siteUrl(req));
    const c = url.searchParams.get('c') || '', id = url.searchParams.get('id') || '', f = url.searchParams.get('f') || '';
    if (!IMG_ALLOWED[c]?.includes(f) || !id) return send(res, 404, 'text/plain; charset=utf-8', 'não encontrada', 'no-store');
    const d = await fsGet(`${c}/${encodeURIComponent(id)}`).catch(() => null);
    const raw = d?.[f]; const v: string = (Array.isArray(raw) ? raw[Number(url.searchParams.get('i')) || 0] : raw) || '';
    const m = v.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([\s\S]+)$/);
    if (!m || (c === 'businesses' && !isLive(d)) || (c === 'blog_posts' && !isPublished(d)) || (c === 'events' && d.status !== 'published'))
      return send(res, 404, 'text/plain; charset=utf-8', 'não encontrada', 'no-store');
    const buf = Buffer.from(m[2], 'base64');
    res.statusCode = 200;
    res.setHeader('Content-Type', m[1]);
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    res.end(buf);
  } catch { send(res, 500, 'text/plain; charset=utf-8', 'erro', 'no-store'); }
};

const send = (res: Res, status: number, type: string, body: string, cache = 's-maxage=3600, stale-while-revalidate=86400') => {
  res.statusCode = status;
  res.setHeader('Content-Type', type);
  res.setHeader('Cache-Control', cache);
  res.end(body);
};

export const handleSitemap = async (req: Req, res: Res) => {
  try { send(res, 200, 'application/xml; charset=utf-8', await buildSitemap(siteUrl(req))); }
  catch { send(res, 500, 'text/plain; charset=utf-8', 'sitemap indisponível', 'no-store'); }
};

export const handleRobots = (req: Req, res: Res) => send(res, 200, 'text/plain; charset=utf-8', buildRobots(siteUrl(req)), 's-maxage=86400');

export const handleRender = async (req: Req, res: Res) => {
  const base = siteUrl(req);
  const url = new URL(req.url || '/', base);
  if (url.searchParams.get('img')) return handleImg(req, res);
  const path = url.searchParams.get('path') || '/';
  try {
    const [htmlRes, meta] = await Promise.all([fetch(`${base}/index.html`, { headers: { 'x-seo-render': '1' } }), pageMeta(path, base)]);
    const html = await htmlRes.text();
    send(res, meta.notFound ? 404 : 200, 'text/html; charset=utf-8', injectMeta(html, meta, base), 's-maxage=600, stale-while-revalidate=86400');
  } catch {
    res.statusCode = 302; res.setHeader('Location', '/index.html'); res.end();
  }
};
