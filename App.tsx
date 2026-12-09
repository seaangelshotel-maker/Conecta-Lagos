import { installScrollMemory, scrollToTopAfterRender, restoreScrollAfterRender } from './services/scrollMemory';
import { bindNativeEvents, watchKeyboard, setInternalNavigator, installLinkInterceptor } from './services/native';
import { OfflineBanner } from './components/OfflineBanner';
import { ConsentBanner } from './components/ConsentBanner';
import { AppTour } from './components/AppTour';
import { PushOptIn } from './components/PushOptIn';
import { syncOnOpen } from './services/pushService';
import { recordNotifOpen } from './services/notifOpens';
import React, { useState, useEffect, Suspense, lazy } from 'react';
import { HelmetProvider } from 'react-helmet-async';
import { LanguageProvider } from './hooks/useLanguage';
import { NotificationProvider } from './components/NotificationSystem';
import { NavBar } from './components/NavBar';
import { Saleirinho } from './components/Saleirinho';
import { PushTapHandler } from './components/NotificationBell';
import { NotificationsPage } from './pages/Notifications';
import { AppDrawer } from './components/AppDrawer';
import { AppSplash, PullToRefresh } from './components/AppExtras';
import { Home } from './pages/Home';
import { TopBar } from './components/TopBar';
import { Login } from './pages/Login';
import { getCurrentUser, logout, getAppConfig, isAuthInitialized } from './services/dataService';
import { captureReferral } from './services/interactionService';
import { setNavigationOrigin } from './services/navigation';
import { User, UserRole } from './types';
import { LoadingState } from './components/ui/States';

// Telas carregadas sob demanda (divide o JavaScript em partes menores e acelera a abertura do app).
const UserDashboard = lazy(() => import('./pages/UserDashboard').then(m => ({ default: m.UserDashboard })));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const JournalistDashboard = lazy(() => import('./pages/JournalistDashboard').then(m => ({ default: m.JournalistDashboard })));
const JournalistPublicPage = lazy(() => import('./pages/JournalistPublicPage').then(m => ({ default: m.JournalistPublicPage })));
const ChatInbox = lazy(() => import('./pages/Chat').then(m => ({ default: m.ChatInbox })));
const ChatThreadPage = lazy(() => import('./pages/Chat').then(m => ({ default: m.ChatThreadPage })));
const NotFound = lazy(() => import('./pages/NotFound').then(m => ({ default: m.NotFound })));
const SearchPage = lazy(() => import('./pages/Search').then(m => ({ default: m.SearchPage })));
const BusinessGuide = lazy(() => import('./pages/BusinessGuide').then(m => ({ default: m.BusinessGuide })));
const PrivacyPolicy = lazy(() => import('./pages/Legal').then(m => ({ default: m.PrivacyPolicy })));
const TermsOfUse = lazy(() => import('./pages/Legal').then(m => ({ default: m.TermsOfUse })));
const RatePage = lazy(() => import('./pages/Rate').then(m => ({ default: m.RatePage })));
const LinksPage = lazy(() => import('./pages/Links').then(m => ({ default: m.LinksPage })));
const CreatorsPage = lazy(() => import('./pages/Creators').then(m => ({ default: m.CreatorsPage })));
const InstallIosPage = lazy(() => import('./pages/InstallIos').then(m => ({ default: m.InstallIosPage })));
const InstallPage = lazy(() => import('./pages/Install').then(m => ({ default: m.InstallPage })));
const DeleteAccountPage = lazy(() => import('./pages/Legal').then(m => ({ default: m.DeleteAccountPage })));
const BusinessDetail = lazy(() => import('./pages/BusinessDetail').then(m => ({ default: m.BusinessDetail })));
const Discover = lazy(() => import('./pages/Discover').then(m => ({ default: m.Discover })));
const GuideArticle = lazy(() => import('./pages/GuideArticle').then(m => ({ default: m.GuideArticle })));
const Blog = lazy(() => import('./pages/Blog').then(m => ({ default: m.Blog })));
const BlogDetail = lazy(() => import('./pages/BlogDetail').then(m => ({ default: m.BlogDetail })));
const Collections = lazy(() => import('./pages/Collections').then(m => ({ default: m.Collections })));
const CollectionDetail = lazy(() => import('./pages/CollectionDetail').then(m => ({ default: m.CollectionDetail })));
const MapPage = lazy(() => import('./pages/MapPage').then(m => ({ default: m.MapPage })));
const CreateBusiness = lazy(() => import('./pages/CreateBusiness').then(m => ({ default: m.CreateBusiness })));
const PricingPlans = lazy(() => import('./pages/PricingPlans').then(m => ({ default: m.PricingPlans })));
const OpportunitiesPage = lazy(() => import('./pages/Opportunities').then(m => ({ default: m.OpportunitiesPage })));
const Tours = lazy(() => import('./pages/Tours').then(m => ({ default: m.Tours })));
const TourDetail = lazy(() => import('./pages/TourDetail').then(m => ({ default: m.TourDetail })));
const MyBookings = lazy(() => import('./pages/MyBookings').then(m => ({ default: m.MyBookings })));
const Events = lazy(() => import('./pages/Events').then(m => ({ default: m.Events })));
const Cinema = lazy(() => import('./pages/Cinema').then(m => ({ default: m.Cinema })));
const Faq = lazy(() => import('./pages/Faq').then(m => ({ default: m.Faq })));
const EventDetail = lazy(() => import('./pages/EventDetail').then(m => ({ default: m.EventDetail })));
const OpportunityDetail = lazy(() => import('./pages/OpportunityDetail').then(m => ({ default: m.OpportunityDetail })));
const OpportunityForm = lazy(() => import('./pages/OpportunityForm').then(m => ({ default: m.OpportunityForm })));
const MyOpportunities = lazy(() => import('./pages/MyOpportunities').then(m => ({ default: m.MyOpportunities })));
const OpportunityManage = lazy(() => import('./pages/OpportunityManage').then(m => ({ default: m.OpportunityManage })));

import { cityLandingBySlug, cityLandingByCityId } from './services/seoRoutes';

type Route = { page: string; params: any };

const parseUrl = (): Route => {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';

  const previewMatch = path.match(/^\/previa\/([^/]+)/);
  if (previewMatch) return { page: 'business-detail', params: { businessId: decodeURIComponent(previewMatch[1]), previewKey: new URLSearchParams(window.location.search).get('k') || '' } };

  // Prévia privada de dica do feed com foto e crédito (ver data/privateFeedPreviews.ts)
  const feedPreviewMatch = path.match(/^\/previa-dica\/([^/]+)/);
  if (feedPreviewMatch) return { page: 'blog-detail', params: { postId: decodeURIComponent(feedPreviewMatch[1]), previewKey: new URLSearchParams(window.location.search).get('k') || '' } };

  const businessMatch = path.match(/^\/business\/([^/]+)/);
  if (businessMatch) return { page: 'business-detail', params: { businessId: decodeURIComponent(businessMatch[1]) } };

  const blogMatch = path.match(/^\/blog\/([^/]+)/);
  if (blogMatch) return { page: 'blog-detail', params: { postId: decodeURIComponent(blogMatch[1]) } };

  const guiaMatch = path.match(/^\/guia\/([^/]+)/);
  if (guiaMatch) return { page: 'guide-article', params: { slug: decodeURIComponent(guiaMatch[1]) } };

  const journalistMatch = path.match(/^\/journalist\/([^/]+)/);
  if (journalistMatch) return { page: 'journalist-profile', params: { journalistId: decodeURIComponent(journalistMatch[1]) } };

  const colMatch = path.match(/^\/collection\/([^/]+)/);
  if (colMatch) return { page: 'collection-detail', params: { collectionId: decodeURIComponent(colMatch[1]) } };

  // Agenda de eventos
  if (path === '/eventos') return { page: 'events', params: null };
  if (path === '/cinema') return { page: 'cinema', params: null };
  if (path === '/perguntas') return { page: 'faq', params: null };
  const faqMatch = path.match(/^\/perguntas\/([^/]+)/);
  if (faqMatch) return { page: 'faq', params: { slug: decodeURIComponent(faqMatch[1]) } };
  const eventMatch = path.match(/^\/eventos\/([^/]+)/);
  if (eventMatch) return { page: 'event-detail', params: { eventId: decodeURIComponent(eventMatch[1]) } };

  // Conversas com empresas (chat)
  if (path === '/conversas') return { page: 'chat-inbox', params: null };
  const chatMatch = path.match(/^\/conversas\/([^/]+)/);
  if (chatMatch) return { page: 'chat', params: { threadId: decodeURIComponent(chatMatch[1]) } };

  // Passeios
  if (path === '/passeios') return { page: 'tours', params: null };
  if (path === '/passeios/minhas') return { page: 'my-bookings', params: null };
  const tourMatch = path.match(/^\/passeios\/([^/]+)/);
  if (tourMatch) return { page: 'tour-detail', params: { tourId: decodeURIComponent(tourMatch[1]) } };

  // Ajuda Colaborativa
  if (path === '/ajuda') return { page: 'opportunities', params: null };
  if (path === '/ajuda/publicar') return { page: 'opportunity-form', params: null };
  if (path === '/ajuda/minhas') return { page: 'my-opportunities', params: null };
  if (path === '/ajuda/interesses') return { page: 'my-opportunities', params: { tab: 'interests' } };
  const editMatch = path.match(/^\/ajuda\/editar\/([^/]+)/);
  if (editMatch) return { page: 'opportunity-form', params: { opportunityId: decodeURIComponent(editMatch[1]) } };
  const manageMatch = path.match(/^\/ajuda\/gerenciar\/([^/]+)/);
  if (manageMatch) return { page: 'opportunity-manage', params: { opportunityId: decodeURIComponent(manageMatch[1]) } };
  const oppMatch = path.match(/^\/ajuda\/([^/]+)/);
  if (oppMatch) return { page: 'opportunity-detail', params: { opportunityId: decodeURIComponent(oppMatch[1]) } };

  switch (path) {
    case '/guide': return { page: 'guide', params: null };
    case '/search': return { page: 'search', params: null };
    case '/descubra': return { page: 'discover', params: null };
    case '/privacidade': return { page: 'privacy', params: null };
    case '/termos': return { page: 'terms', params: null };
    case '/excluir-conta': return { page: 'delete-account', params: null };
    case '/instalar': return { page: 'install', params: null };
    case '/links': return { page: 'links', params: null };
    case '/criadores': return { page: 'creators', params: null };
    case '/instalar-iphone': return { page: 'install-ios', params: null };
    case '/avaliar': return { page: 'rate', params: null };
    case '/avisos': return { page: 'notifications', params: null };
    case '/blog': return { page: 'blog', params: null };
    case '/collections': return { page: 'collections', params: null };
    case '/map': return { page: 'map', params: null };
    // Página antiga do "Clube" (botões sem ação e valores fictícios) foi retirada; o link leva aos planos.
    case '/subscribe': return { page: 'pricing-plans', params: null };
    case '/login': return { page: 'login', params: null };
    case '/user-dashboard': return { page: 'user-dashboard', params: null };
    case '/admin-dashboard': return { page: 'admin-dashboard', params: null };
    case '/super-admin-dashboard': return { page: 'admin-dashboard', params: null };
    case '/journalist-dashboard': return { page: 'journalist-dashboard', params: null };
    case '/create-business': return { page: 'create-business', params: null };
    case '/pricing-plans': return { page: 'pricing-plans', params: null };
    case '/': return { page: 'home', params: null };
    default: {
      // Páginas por cidade (/arraial-do-cabo, /cabo-frio, /buzios) abrem os lugares já filtrados.
      const city = cityLandingBySlug(path.slice(1));
      if (city) return { page: 'discover', params: { city: city.cityId, citySlug: city.slug } };
      return { page: 'not-found', params: null };
    }
  }
};

const buildUrl = (page: string, params?: any): string => {
  const id = (v?: string) => encodeURIComponent(v || '');
  switch (page) {
    case 'home': return '/';
    case 'guide': return '/guide';
    case 'search': return '/search';
    case 'blog': return '/blog' + (params?.tipo ? `?tipo=${encodeURIComponent(params.tipo)}` : '');
    case 'discover': {
      // Só a cidade escolhida: usa o endereço da página da cidade (melhor para o Google e para compartilhar).
      const landing = params?.citySlug ? { slug: params.citySlug } : (params?.city ? cityLandingByCityId(params.city) : undefined);
      if (landing && !['q', 'cat', 'f', 'am', 'n'].some(k => params?.[k])) return `/${landing.slug}`;
      const qs = new URLSearchParams();
      ['q', 'cat', 'f', 'city', 'n'].forEach(k => { if (params?.[k]) qs.set(k, params[k]); });
      const str = qs.toString();
      return '/descubra' + (str ? `?${str}` : '');
    }
    case 'guide-article': return `/guia/${id(params?.slug)}`;
    case 'collections': return '/collections';
    case 'privacy': return '/privacidade';
    case 'terms': return '/termos';
    case 'delete-account': return '/excluir-conta';
    case 'install': return '/instalar';
    case 'links': return '/links';
    case 'creators': return '/criadores';
    case 'install-ios': return '/instalar-iphone';
    case 'rate': return '/avaliar';
    case 'notifications': return '/avisos';
    case 'map': return '/map';
    case 'login': return '/login';
    case 'user-dashboard': return '/user-dashboard';
    case 'admin-dashboard': return '/admin-dashboard' + (params?.view ? `?view=${encodeURIComponent(params.view)}` : '');
    case 'chat-inbox': return '/conversas';
    case 'chat': return `/conversas/${id(params?.threadId)}`;
    case 'tours': return '/passeios';
    case 'my-bookings': return '/passeios/minhas';
    case 'tour-detail': return `/passeios/${id(params?.tourId)}`;
    case 'events': return '/eventos';
    case 'cinema': return '/cinema';
    case 'faq': return params?.slug ? `/perguntas/${id(params.slug)}` : '/perguntas';
    case 'event-detail': return `/eventos/${id(params?.eventId)}`;
    case 'journalist-dashboard': return '/journalist-dashboard';
    case 'create-business': return '/create-business';
    case 'pricing-plans': return '/pricing-plans';
    case 'business-detail': return `/business/${id(params?.businessId)}`;
    case 'blog-detail': return `/blog/${id(params?.postId)}`;
    case 'journalist-profile': return `/journalist/${id(params?.journalistId)}`;
    case 'collection-detail': return `/collection/${id(params?.collectionId)}`;
    case 'opportunities': return '/ajuda';
    case 'opportunity-detail': return `/ajuda/${id(params?.opportunityId)}`;
    case 'opportunity-form': return params?.opportunityId ? `/ajuda/editar/${id(params.opportunityId)}` : '/ajuda/publicar';
    case 'my-opportunities': return params?.tab === 'interests' ? '/ajuda/interesses' : '/ajuda/minhas';
    case 'opportunity-manage': return `/ajuda/gerenciar/${id(params?.opportunityId)}`;
    default: return '/';
  }
};

/** Telas que exigem login. Ao entrar, a pessoa volta para a tela que pediu. */
const AUTH_PAGES = new Set([
  'user-dashboard', 'admin-dashboard', 'journalist-dashboard', 'create-business',
  'opportunity-form', 'my-opportunities', 'opportunity-manage', 'my-bookings', 'chat-inbox', 'chat'
]);

/** Telas com cabeçalho próprio em tela cheia (sem barra superior no desktop). */
/** Telas de lista que ganham a barra fina do topo (menu, avisos, idioma) no celular. A Home já tem os três no cabeçalho dela. */
const TOPBAR_PAGES = new Set(['guide', 'discover', 'search', 'blog', 'collections', 'tours', 'events', 'cinema', 'faq', 'opportunities', 'my-bookings', 'chat-inbox', 'user-dashboard']);
const FULLSCREEN_PAGES = new Set(['chat', 'notifications', 'event-detail', 'tour-detail', 'business-detail', 'blog-detail', 'guide-article', 'collection-detail', 'map', 'pricing-plans', 'create-business', 'links', 'install-ios', 'creators']);

export default function App() {
  return (
    <HelmetProvider>
      <NotificationProvider>
        <LanguageProvider>
          <AppContent />
        </LanguageProvider>
      </NotificationProvider>
    </HelmetProvider>
  );
}

/** Redireciona depois da renderização (evita mudar estado durante o render). */
const Redirect: React.FC<{ to: string; onNavigate: (page: string) => void }> = ({ to, onNavigate }) => {
  useEffect(() => { onNavigate(to); }, [to]);
  return null;
};

installScrollMemory();

function AppContent() {
  const [route, setRoute] = useState<Route>(() => parseUrl());
  const [user, setUser] = useState<User | null>(getCurrentUser());
  const [loginSheet, setLoginSheet] = useState(false);
  const [isAuthReady, setIsAuthReady] = useState(isAuthInitialized());
  const [afterLogin, setAfterLogin] = useState<Route | null>(null);
  const { page, params: pageParams } = route;

  useEffect(() => {
    captureReferral();

    const handlePopState = () => {
        setRoute(parseUrl());
        restoreScrollAfterRender();
    };
    window.addEventListener('popstate', handlePopState);

    const handleDataUpdate = () => {
        setUser(getCurrentUser());
        setIsAuthReady(isAuthInitialized());
    };
    window.addEventListener('dataUpdated', handleDataUpdate);
    window.addEventListener('appConfigUpdated', updateBranding);

    updateBranding();

    return () => {
        window.removeEventListener('popstate', handlePopState);
        window.removeEventListener('dataUpdated', handleDataUpdate);
        window.removeEventListener('appConfigUpdated', updateBranding);
    }
  }, []);

  // Ponte nativa (Capacitor): links profundos, botão voltar do Android e teclado virtual. No navegador não faz nada além do teclado.
  useEffect(() => {
    const goTo = (path: string) => { window.history.pushState({}, '', path); setRoute(parseUrl()); scrollToTopAfterRender(); };
    setInternalNavigator(goTo);   // links do próprio Lagos GO abrem dentro do app, no app e na web
    const unbindNative = bindNativeEvents({
      goTo,
      canGoBack: () => window.history.length > 1 && window.location.pathname !== '/',
    });
    const unbindKb = watchKeyboard();
    const unbindLinks = installLinkInterceptor();
    return () => { unbindNative(); unbindKb(); unbindLinks(); setInternalNavigator(null); };
  }, []);

  // Ao abrir o app: sincroniza as escolhas de aviso com a conta e renova o registro do aparelho (no máximo a cada 12 h).
  useEffect(() => { syncOnOpen(user?.id).catch(() => undefined); }, [user?.id]);
  // Abriu o app a partir de um aviso (?ref=n_...): conta 1 abertura por aparelho e por aviso.
  useEffect(() => { recordNotifOpen(undefined, user?.id).catch(() => undefined); }, [user?.id]);

  // Guarda a tela protegida que pediu login, para voltar a ela depois de entrar.
  useEffect(() => {
    if (AUTH_PAGES.has(page) && !user) setAfterLogin({ page, params: pageParams });
  }, [page, user]);

  const updateBranding = () => {
      const config = getAppConfig();
      document.title = `${config.appName} ${config.appNameHighlight}`;
  };

  const handleNavigate = (newPage: string, params?: any) => {
      // Pedir login não tira a pessoa da página: abre o painel de entrar por cima.
      if (newPage === 'login' && !user && page !== 'login') { setLoginSheet(true); return; }
      const nextParams = params ?? null;
      if (page === newPage && JSON.stringify(nextParams) === JSON.stringify(pageParams)) return;
      setNavigationOrigin(page);
      const url = buildUrl(newPage, nextParams);
      window.history.pushState({}, '', url);
      setRoute({ page: newPage, params: nextParams });
      scrollToTopAfterRender();
  };

  const homeFor = (u: User | null) => {
    if (!u) return 'home';
    if (u.role === UserRole.SUPER_ADMIN || u.role === UserRole.COMPANY) return 'admin-dashboard';
    if (u.role === UserRole.JOURNALIST) return 'journalist-dashboard';
    return 'home';
  };

  const handleSheetLogin = () => {
    setLoginSheet(false);
    const u = getCurrentUser();
    setUser(u);
    try {
      const raw = u ? sessionStorage.getItem('lagosgo_return_coupon') : null;
      if (raw) {
        sessionStorage.removeItem('lagosgo_return_coupon');
        const { id } = JSON.parse(raw);
        if (typeof id === 'string' && id) handleNavigate('search', { couponId: id });
      }
    } catch { /* fica na mesma página */ }
  };

  const handleLoginSuccess = async () => {
    const u = getCurrentUser();
    setUser(u);
    // Quem pediu "pegar cupom" sem estar logado volta direto para o cupom.
    try {
      const raw = u ? sessionStorage.getItem('lagosgo_return_coupon') : null;
      if (raw) {
        sessionStorage.removeItem('lagosgo_return_coupon');
        const { id } = JSON.parse(raw);
        if (typeof id === 'string' && id) { setAfterLogin(null); handleNavigate('search', { couponId: id }); return; }
      }
    } catch { /* segue o fluxo normal */ }
    if (afterLogin && u) {
      const target = afterLogin;
      setAfterLogin(null);
      handleNavigate(target.page, target.params);
      return;
    }
    handleNavigate(homeFor(u));
  };

  const handleLogout = () => {
    logout();
    setUser(null);
    handleNavigate('home');
  };

  if (!isAuthReady) {
      return <div className="min-h-screen flex items-center justify-center bg-slate-50"><div className="animate-spin h-8 w-8 border-4 border-ocean-500 rounded-full border-t-transparent" aria-label="Carregando"></div></div>;
  }

  const requireLogin = () => <Login onLogin={handleLoginSuccess} onNavigate={handleNavigate} />;

  const renderPage = () => {
    if (AUTH_PAGES.has(page) && !user) return requireLogin();

    switch (page) {
      case 'home':
        return <Home currentUser={user} onNavigate={handleNavigate} />;
      case 'guide':
        return <BusinessGuide currentUser={user} initialCategory={pageParams?.category} initialSubcategory={pageParams?.subcategory} onNavigate={handleNavigate} />;
      case 'business-detail':
        return <BusinessDetail businessId={pageParams?.businessId} previewKey={pageParams?.previewKey} onNavigate={handleNavigate} />;
      case 'search':
        return <SearchPage initialCategory={pageParams?.category} initialQuery={pageParams?.query} initialCouponId={pageParams?.couponId} onNavigate={handleNavigate} />;
      case 'privacy':
        return <PrivacyPolicy onNavigate={handleNavigate} currentUser={user} />;
      case 'terms':
        return <TermsOfUse onNavigate={handleNavigate} />;
      case 'install':
        return <InstallPage onNavigate={handleNavigate} />;
      case 'links':
        return <LinksPage onNavigate={handleNavigate} />;
      case 'creators':
        return <CreatorsPage onNavigate={handleNavigate} />;
      case 'install-ios':
        return <InstallIosPage onNavigate={handleNavigate} />;
      case 'rate':
        return <RatePage currentUser={user} onNavigate={handleNavigate} />;
      case 'notifications':
        return <NotificationsPage currentUser={user} onNavigate={handleNavigate} />;
      case 'delete-account':
        return <DeleteAccountPage onNavigate={handleNavigate} currentUser={user} />;
      case 'discover':
        return <Discover onNavigate={handleNavigate} initialCity={pageParams?.city} />;
      case 'not-found':
        return <NotFound onNavigate={handleNavigate} />;
      case 'guide-article':
        return <GuideArticle slug={pageParams?.slug} onNavigate={handleNavigate} />;
      case 'blog':
        return <Blog onNavigate={handleNavigate} />;
      case 'blog-detail':
        return <BlogDetail postId={pageParams?.postId} previewKey={pageParams?.previewKey} onNavigate={handleNavigate} />;
      case 'journalist-profile':
        return <JournalistPublicPage journalistId={pageParams?.journalistId} onNavigate={handleNavigate} />;
      case 'collections':
        return <Collections onNavigate={handleNavigate} />;
      case 'collection-detail':
        return <CollectionDetail collectionId={pageParams?.collectionId} onNavigate={handleNavigate} />;
      case 'user-dashboard':
        return <UserDashboard currentUser={user!} onLogout={handleLogout} onNavigate={handleNavigate} />;
      case 'admin-dashboard':
        if (user!.role !== UserRole.COMPANY && user!.role !== UserRole.SUPER_ADMIN) {
            return <Redirect to="user-dashboard" onNavigate={handleNavigate} />;
        }
        return <AdminDashboard currentUser={user!} onNavigate={handleNavigate} onLogout={handleLogout} />;
      case 'journalist-dashboard':
        if (user!.role !== UserRole.JOURNALIST && user!.role !== UserRole.CONTENT_CREATOR && user!.role !== UserRole.SUPER_ADMIN) {
            return <Redirect to="user-dashboard" onNavigate={handleNavigate} />;
        }
        return <JournalistDashboard currentUser={user!} onNavigate={handleNavigate} onLogout={handleLogout} />;
      case 'create-business':
        return <CreateBusiness currentUser={user!} onNavigate={handleNavigate} />;
      case 'pricing-plans':
        return <PricingPlans currentUser={user} onNavigate={handleNavigate} />;
      case 'login':
        if (user) return <Redirect to={homeFor(user)} onNavigate={handleNavigate} />;
        return <Login onLogin={handleLoginSuccess} onNavigate={handleNavigate} />;
      case 'map':
         return <MapPage />;
      case 'opportunities':
        return <OpportunitiesPage currentUser={user} onNavigate={handleNavigate} />;
      case 'chat-inbox':
        return <ChatInbox currentUser={user!} onNavigate={handleNavigate} />;
      case 'chat':
        return <ChatThreadPage key={pageParams?.threadId} threadId={pageParams?.threadId} currentUser={user!} onNavigate={handleNavigate} />;
      case 'tours':
        return <Tours currentUser={user} onNavigate={handleNavigate} />;
      case 'tour-detail':
        return <TourDetail key={pageParams?.tourId} tourId={pageParams?.tourId} currentUser={user} onNavigate={handleNavigate} />;
      case 'my-bookings':
        return <MyBookings currentUser={user!} onNavigate={handleNavigate} />;
      case 'events':
        return <Events currentUser={user} onNavigate={handleNavigate} />;
      case 'cinema':
        return <Cinema onNavigate={handleNavigate} />;
      case 'faq':
        return <Faq slug={pageParams?.slug} onNavigate={handleNavigate} />;
      case 'event-detail':
        return <EventDetail eventId={pageParams?.eventId} currentUser={user} onNavigate={handleNavigate} />;
      case 'opportunity-detail':
        return <OpportunityDetail opportunityId={pageParams?.opportunityId} currentUser={user} onNavigate={handleNavigate} />;
      case 'opportunity-form':
        return <OpportunityForm key={pageParams?.opportunityId || 'new'} currentUser={user!} opportunityId={pageParams?.opportunityId} onNavigate={handleNavigate} />;
      case 'my-opportunities':
        return <MyOpportunities currentUser={user!} initialTab={pageParams?.tab === 'interests' ? 'interests' : 'posts'} onNavigate={handleNavigate} />;
      case 'opportunity-manage':
        return <OpportunityManage opportunityId={pageParams?.opportunityId} currentUser={user!} onNavigate={handleNavigate} />;
      default:
        return <Home currentUser={user} onNavigate={handleNavigate} />;
    }
  };

  const content = (
    <Suspense fallback={<LoadingState className="min-h-[60vh]" />}>
      {renderPage()}
    </Suspense>
  );

  if (page === 'login' || (AUTH_PAGES.has(page) && !user)) return content;

  const showChrome = !FULLSCREEN_PAGES.has(page);

  return (
    <div className="min-h-screen font-sans text-ocean-950 bg-slate-50 selection:bg-ocean-200">
      <AppSplash />
      <PullToRefresh />
      <OfflineBanner />
      <ConsentBanner onNavigate={handleNavigate} />
      <PushOptIn uid={user?.id} />
      {showChrome && <AppTour page={page} />}
      <PushTapHandler />
      {showChrome && page !== 'admin-dashboard' && <Saleirinho preview={user?.role === UserRole.SUPER_ADMIN} />}
      {showChrome && (
          <NavBar
            currentUser={user}
            onNavigate={handleNavigate}
            currentPage={page}
            onLogout={handleLogout}
          />
      )}
      {showChrome && <AppDrawer currentUser={user} currentPage={page} onNavigate={handleNavigate} onLogout={handleLogout} />}
      <main className={`animate-in fade-in duration-300 ${showChrome ? 'md:pt-16' : ''}`}>
        {showChrome && TOPBAR_PAGES.has(page) && <TopBar uid={user?.id} onNavigate={handleNavigate} />}
        {content}
      </main>
      {loginSheet && !user && (
        <div className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center bg-ocean-950/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Entrar na conta" data-testid="login-sheet"
          onClick={e => { if (e.target === e.currentTarget) setLoginSheet(false); }}>
          <div className="relative w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-[2rem] sm:rounded-[2rem] bg-white animate-in slide-in-from-bottom-8 duration-200">
            <button type="button" onClick={() => setLoginSheet(false)} aria-label="Fechar" data-testid="login-sheet-close"
              className="absolute right-3 top-3 z-10 w-9 h-9 rounded-full bg-slate-100 text-slate-600 font-black text-lg leading-none active:scale-95">×</button>
            <div className="[&>div]:min-h-0 [&>div]:bg-transparent [&>div]:p-2 [&>div]:md:py-4 [&>div>div]:shadow-none">
              <Login onLogin={handleSheetLogin} onNavigate={(pg, pr) => { setLoginSheet(false); handleNavigate(pg, pr); }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
