import { merchantImpact, formatBRL, couponSaving } from '../services/walletRules';
import { chatAllowed } from '../services/chatRules';
import { canOrder, menuProgress, menuBytes, MENU_BYTES_WARN } from '../services/orderModel';
import React, { useState, useEffect, useRef } from 'react';
import { useNotification } from '../components/NotificationSystem';
import { AmenityPicker } from '../components/AmenityPicker';
import { REGION_MUNICIPALITIES } from '../services/regionGeo';
import { affiliateLinkForBanner } from '../services/affiliateShelf';
import { User, Coupon, BusinessProfile, DEFAULT_AMENITIES, MenuSection, MenuItem, CompanyRequest, UserRole, PricingPlan, HomeHighlight, City, Neighborhood, AppCategory, AppAmenity, BlogAd, BlogPost } from '../types';
import { 
  getCoupons, saveCoupon, deleteCoupon, getBusinesses, getAllBusinesses, 
  saveBusiness, getBusinessStats, getCategories, saveCategory, 
  getCompanyRequests, approveCompanyRequest, rejectCompanyRequest, 
  getAllUsers, toggleBusinessStatus, deleteBusiness, sendPasswordResetForUser, isOwnerOfBusiness, 
  resetUserPassword, createAdminPlace, updateClaimableStatus, getPricingPlans, 
  savePricingPlan, deletePricingPlan, getAllHomeHighlights, saveHomeHighlight, 
  deleteHomeHighlight, getCities, getNeighborhoods, saveCity, saveNeighborhood, 
  deleteCity, deleteNeighborhood, updateBusinessPlan, getCollections, 
  saveCollection, deleteCollection, getPendingReviews, approveReview, 
  rejectReview, updateUser, getPaymentSettings, savePaymentSettings, 
  getRedemptionsByBusiness, getAllRedemptions, validateRedemption, decideRedemption, getAmenities, saveAmenity, ensureSubcategory,
  getBlogAds, saveBlogAd, deleteBlogAd, getBlogPosts, saveBlogPost, deleteBlogPost,
  getExpiredCoupons, renewExpiredCoupons, resetAllRatings,
  getDicasCategories, saveDicasCategory, deleteDicasCategory, deleteDicasSubcategory, saveDicasSubcategory
} from '../services/dataService';
import { seedTouristSpots } from '../services/seedService';
import { 
  Plus, Ticket, Store, Loader2, Star, Eye, 
  Settings, ChevronLeft, Save, Trash2, X,
  BarChart3, CheckCircle2, DollarSign, 
  TrendingUp, Share2, MousePointer2, PieChart as PieIcon,
  Navigation, Utensils, Instagram, Share, Globe, ShoppingCart, CalendarDays, Phone, MapPin, Check, Clock, MessageCircle, Layers, Zap,
  Mail, User as UserIcon, ShieldAlert, ShieldCheck, UserX, Key, Lock, Layout, ShoppingBag, Edit, PenTool, Users, Image as ImageIcon, CreditCard, LogIn, LogOut, QrCode, RefreshCw, Sparkles, Bot
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, BarChart, Bar, Legend } from 'recharts';
import { ImageUpload } from '../components/ImageUpload';
import { LocationPicker } from '../components/LocationPicker';
import { PinStatus } from '../components/PinStatus';
import { BusinessHoursEditor } from '../components/BusinessHoursEditor';
import { AdminSidebar } from '../components/admin/AdminSidebar';
import { GoogleDriveManager } from '../components/GoogleDriveManager';
import { BlogAdsManager } from '../components/admin/BlogAdsManager';
import { AdminFilterBar } from '../components/admin/AdminFilterBar';
import { BizFilter, CouponFilter, UserFilter, EMPTY_BIZ_FILTER, EMPTY_COUPON_FILTER, EMPTY_USER_FILTER, filterBusinesses, pinState, filterCoupons, filterUsers, distinct } from '../services/adminFilters';
import { BlogPostsManager } from '../components/admin/BlogPostsManager';
import { ModerationPanel } from '../components/admin/ModerationPanel';
import { EcosystemSettings } from '../components/admin/EcosystemSettings';
import { SeoDashboard } from '../components/admin/SeoDashboard';
import { PublicPlacesImport } from '../components/admin/PublicPlacesImport';
import { PinsManager } from '../components/admin/PinsManager';
import { AmenitiesBackfill } from '../components/admin/AmenitiesBackfill';
import { hasFewAmenities } from '../services/amenityScore';
import { FeaturedBusinessesImport } from '../components/admin/FeaturedBusinessesImport';
import { PublicServicesImport } from '../components/admin/PublicServicesImport';
import { PlanPreview } from '../components/PlanPreview';
import { PartnerBannersAdmin } from '../components/admin/PartnerBannersAdmin';
import { GuideContentAdmin } from '../components/admin/GuideContentAdmin';
import { HomeDiscoveryAdmin } from '../components/admin/HomeDiscoveryAdmin';
import { HomeEditorialAdmin } from '../components/admin/HomeEditorialAdmin';
import { EventsManager } from '../components/admin/EventsManager';
import { ToursManager } from '../components/admin/ToursManager';
import { LegalSettingsAdmin } from '../components/admin/LegalSettingsAdmin';
import { PrivacyRequestsAdmin } from '../components/admin/PrivacyRequestsAdmin';
import { PushAdmin } from '../components/admin/PushAdmin';
import { NotificationsPage } from '../components/admin/NotificationsPage';
import { LagosGoAds } from '../components/admin/LagosGoAds';
import { SaleirinhoAdmin } from '../components/admin/SaleirinhoAdmin';
import { ServerLogsAdmin } from '../components/admin/ServerLogsAdmin';
import { NewUsersAdmin } from '../components/admin/NewUsersAdmin';
import { LinksInsights } from '../components/admin/LinksInsights';
import { CreatorsAdmin } from '../components/admin/CreatorsAdmin';
import { EmailAdmin } from '../components/admin/EmailAdmin';
import { ClientLimitsAdmin } from '../components/admin/ClientLimitsAdmin';
import { ExpiredPlansCard } from '../components/admin/ExpiredPlansCard';
import { ClearCacheCard } from '../components/admin/ClearCacheCard';
import { ClaimReleaseCard } from '../components/admin/ClaimReleaseCard';
import { hasOwner, waLink } from '../services/claimRules';
import { brl, periodLabel, planTotal } from '../services/planRules';
import { PaymentSettings } from '../types';
import { auth } from '../services/firebase';

import { SEO } from '../components/SEO';
import { PlanFunnelPanel } from '../components/PlanFunnelPanel';
const COLORS = ['#0ea5e9', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6'];

const PLAN_BLANK: Partial<PricingPlan> = {
  name: '',
  price: 0,
  period: 'semiannual',
  maxCoupons: 5,
  maxEvents: 0,
  maxBusinesses: 1,
  isFeatured: false,
  showGallery: true,
  showMenu: true,
  showOrders: true,
  showSocialMedia: true,
  showReviews: true,
  hasFreeTrial: false,
  trialDays: 30,
  active: true
};

export const AdminDashboard: React.FC<{ currentUser: User; onNavigate: (page: string, params?: any) => void; onLogout: () => void }> = ({ currentUser, onNavigate, onLogout }) => {
  const { notify, confirm } = useNotification();
  const [showPlanPreview, setShowPlanPreview] = useState(false);
  const NUDGE_KEY = 'lagos_menu_nudge_v1';
  const [menuNudge, setMenuNudge] = useState(false);
  const [view, setView] = useState<'SEO' | 'HOME' | 'COUPONS' | 'PROFILE' | 'CREATE_COUPON' | 'MENU' | 'CATEGORIES' | 'REQUESTS' | 'BUSINESSES' | 'CREATE_PLACE' | 'PLANS' | 'HIGHLIGHTS' | 'LOCATIONS' | 'USERS' | 'NEW_USERS' | 'COLLECTIONS' | 'REVIEWS' | 'MY_PLAN' | 'PAYMENT_SETTINGS' | 'REDEMPTIONS' | 'GOOGLE_DRIVE' | 'BLOG_ADS' | 'BLOG_POSTS' | 'MODERATION' | 'ECOSYSTEM' | 'HOME_DISCOVERY' | 'HOME_EDITORIAL' | 'EVENTS' | 'TOURS' | 'NOTIFICATIONS' | 'ADS' | 'FUNNEL' | 'SALEIRINHO' | 'SERVER_LOGS' | 'LINKS' | 'CREATORS'>(() => {
    try { const v = new URLSearchParams(window.location.search).get('view'); return v === 'events' ? 'EVENTS' : v === 'tours' ? 'TOURS' : 'HOME'; } catch { return 'HOME'; }
  });
  const [blogAds, setBlogAds] = useState<BlogAd[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [dicasCategories, setDicasCategories] = useState<AppCategory[]>([]);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>({ isPaymentActive: false, isTestMode: true });
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [redemptions, setRedemptions] = useState<any[]>([]);
  const [isValidatingRedemption, setIsValidatingRedemption] = useState(false);
  const [myBusiness, setMyBusiness] = useState<BusinessProfile | null>(null);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);
  const [amenitiesList, setAmenitiesList] = useState<AppAmenity[]>([]);
  const [newSubcategory, setNewSubcategory] = useState<{ [key: string]: string }>({});
  const [requests, setRequests] = useState<CompanyRequest[]>([]);
  const [plans, setPlans] = useState<PricingPlan[]>([]);
  const [highlights, setHighlights] = useState<HomeHighlight[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [pendingReviews, setPendingReviews] = useState<any[]>([]);
        const [newUserObj, setNewUserObj] = useState({ name: '', email: '', password: '', role: 'JOURNALIST', plan: '' });
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  
  const [promotingUser, setPromotingUser] = useState<User | null>(null);
  const [selectedPlanForUser, setSelectedPlanForUser] = useState<string>('');

  const [editBusiness, setEditBusiness] = useState<Partial<BusinessProfile>>({});
  const [newPassword, setNewPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [showGalleryLinkInput, setShowGalleryLinkInput] = useState(false);
  const [showCouponGalleryLinkInput, setShowCouponGalleryLinkInput] = useState(false);
  const [passwordPrompt, setPasswordPrompt] = useState<{ businessId: string, businessName: string, email?: string } | null>(null);

  const [newCoupon, setNewCoupon] = useState<Partial<Coupon>>({
    title: '',
    description: '',
    originalPrice: 0,
    discountedPrice: 0,
    category: currentUser.category || 'Gastronomia',
    active: true,
    expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    rules: [
      'Válido apenas para consumo no local',
      'Não cumulativo com outras promoções',
      'Apresente este cupom antes de solicitar a conta',
      'Sujeito a disponibilidade e lotação'
    ],
    maxRedemptions: 100,
    currentRedemptions: 0,
    limitPerUser: 1,
    companyId: currentUser.role === UserRole.COMPANY ? currentUser.id : '',
    companyName: currentUser.role === UserRole.COMPANY ? (myBusiness?.name || currentUser.companyName || currentUser.name) : ''
  });
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  
  const [allBusinesses, setAllBusinesses] = useState<BusinessProfile[]>([]);
  const [bizFilter, setBizFilter] = useState<BizFilter>(EMPTY_BIZ_FILTER);
  const [userFilter, setUserFilter] = useState<UserFilter>(EMPTY_USER_FILTER);
  const [couponFilter, setCouponFilter] = useState<CouponFilter>(EMPTY_COUPON_FILTER);
  
  const [newPlace, setNewPlace] = useState<Partial<BusinessProfile>>({
    name: '',
    description: '',
    category: 'Passeios',
    coverImage: '',
    address: '',
    canBeClaimed: true,
    openingHours: {},
    plan: ''
  });

  const [newPlan, setNewPlan] = useState<Partial<PricingPlan>>({ ...PLAN_BLANK });

  const refreshData = async () => {
    const allCoupons = await getCoupons(true, true);
    const allBiz = await getAllBusinesses(true);
    setAllBusinesses(allBiz);
    // Empresas do usuário: legado (ID da empresa == UID) ou vínculo por ownerId.
    const myBusinesses = allBiz.filter(b => isOwnerOfBusiness(b, currentUser.id));
    const myBusinessIds = myBusinesses.map(b => b.id);

    if (currentUser.role === UserRole.SUPER_ADMIN) {
        setCoupons(allCoupons);
    } else {
        setCoupons(allCoupons.filter(c => myBusinessIds.includes(c.companyId)));
    }
    const biz = myBusinesses.find(b => b.id === currentUser.id) || myBusinesses[0];
    if (biz) {
        setMyBusiness(biz);
        setEditBusiness(prev => Object.keys(prev).length === 0 ? biz : prev);
        setNewCoupon(prev => ({
            ...prev,
            companyName: biz.name,
            companyId: biz.id
        }));
    } else if (currentUser.role === UserRole.COMPANY || currentUser.role === UserRole.JOURNALIST) {
        // Fallback for new businesses: initialize with user data
        const defaultBiz: Partial<BusinessProfile> = {
            id: currentUser.id,
            ownerId: currentUser.id,
            name: currentUser.name || '',
            email: currentUser.email || '',
            plan: currentUser.plan || 'free',
            status: 'PENDING',
            active: true,
            createdAt: new Date().toISOString()
        };
        setEditBusiness(prev => Object.keys(prev).length === 0 ? defaultBiz : prev);
    }
    const s = await getBusinessStats(biz ? biz.id : currentUser.id);
    setStats(s);
    
    const [cats, cts, nbs, ams] = await Promise.all([
        getCategories(true),
        getCities(),
        getNeighborhoods(),
        getAmenities()
    ]);
    setCategories(cats);
    setCities(cts);
    setNeighborhoods(nbs);
    setAmenitiesList(ams);
    
    if (currentUser.role === UserRole.SUPER_ADMIN) {
        const [allRequests, allPlans, allHighlights, allCollections, paySettings, ads, posts, dicasCats] = await Promise.all([
            getCompanyRequests(),
            getPricingPlans(),
            getAllHomeHighlights(),
            getCollections(),
            getPaymentSettings(),
            getBlogAds(),
            getBlogPosts(),
            getDicasCategories()
        ]);
        setRequests(allRequests.filter(r => r.status === 'PENDING'));
        setPlans(allPlans);
        setHighlights(allHighlights);
        setCollections(allCollections);
        setPaymentSettings(paySettings);
        setBlogAds(ads);
        setBlogPosts(posts);
        setDicasCategories(dicasCats);
        const allU = await getAllUsers();
        setUsers(allU);
        const pReviews = await getPendingReviews();
        setPendingReviews(pReviews);
    } else {
        // Empresas também precisam dos planos (para saber o que o plano delas libera, ex.: pedidos por WhatsApp).
        try { setPlans(await getPricingPlans()); } catch { /* segue sem planos */ }
    }
    setLoading(false);
  };

  useEffect(() => {
      if (view !== 'MENU') return;
      try { if (localStorage.getItem(NUDGE_KEY)) return; } catch { /* ok */ }
      if (editBusiness?.orderMode !== 'services' && !menuProgress(editBusiness?.menu).done) setMenuNudge(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  useEffect(() => {
    refreshData();
    const handleUpdate = () => refreshData();
    window.addEventListener('dataUpdated', handleUpdate);
    return () => window.removeEventListener('dataUpdated', handleUpdate);
  }, [currentUser]);

  // Admin vê os resgates de todas as empresas; empresa vê só os da sua.
  const loadRedemptions = async (): Promise<any[] | null> => {
    if (currentUser.role === UserRole.SUPER_ADMIN) return getAllRedemptions();
    const busId = myBusiness?.id || (currentUser.role === UserRole.COMPANY ? currentUser.id : '');
    return busId ? getRedemptionsByBusiness(busId) : null;
  };

  useEffect(() => {
    if (view === 'REDEMPTIONS') {
        loadRedemptions().then(r => { if (r) setRedemptions(r); }).catch(() => notify('error', 'Não foi possível carregar os resgates agora.'));
    }
  }, [view, myBusiness, currentUser]);

  useEffect(() => {
    if (view !== 'CREATE_COUPON') {
      setEditingCouponId(null);
    } else if (!editingCouponId) {
      setNewCoupon({
        title: '',
        description: '',
        originalPrice: 0,
        discountedPrice: 0,
        category: myBusiness?.category || 'Gastronomia',
        active: true,
        expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        rules: [
          'Válido apenas para consumo no local',
          'Não cumulativo com outras promoções',
          'Apresente este cupom antes de solicitar a conta',
          'Sujeito a disponibilidade e lotação'
        ],
        maxRedemptions: 100,
        currentRedemptions: 0,
        limitPerUser: 1,
        companyId: currentUser.role === UserRole.COMPANY ? currentUser.id : '',
        companyName: currentUser.role === UserRole.COMPANY ? (myBusiness?.name || currentUser.companyName || currentUser.name) : ''
      });
    }
  }, [view, myBusiness]);

  useEffect(() => {
    // Check for payment status in URL
    const params = new URLSearchParams(window.location.search);
    if (params.get('status') === 'success' && params.get('plan_id')) {
        notify('info', 'Recebemos seu retorno. O plano será ativado após a confirmação do pagamento.');
        window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    if (e) e.preventDefault();
    console.log("Iniciando salvamento do perfil...");
    
    // Use myBusiness, or editBusiness if it has an ID, or fallback to currentUser.id
    const targetId = myBusiness?.id || editBusiness.id || currentUser.id;
    const baseBusiness = myBusiness || (editBusiness.id ? editBusiness : {
        id: currentUser.id,
        ownerId: currentUser.id,
        name: currentUser.name || '',
        email: currentUser.email || '',
        plan: currentUser.plan || 'free',
        status: 'PENDING',
        active: true
    });

    console.log("ID de destino:", targetId);
    console.log("Dados base:", baseBusiness);
    console.log("Dados editados:", editBusiness);

    setIsSaving(true);
    try {
        const updatedData = { ...baseBusiness, ...editBusiness, id: targetId } as BusinessProfile;
        console.log("Objeto final para salvar:", updatedData);
        
        const reduzidas: string[] = [];
        const ouvir = (ev: Event) => reduzidas.push(...(((ev as CustomEvent).detail as string[]) || []));
        window.addEventListener('imagens-reduzidas', ouvir);
        try { await saveBusiness(updatedData); } finally { window.removeEventListener('imagens-reduzidas', ouvir); }
        if (pinState(updatedData) === 'none') notify('warning', 'Salvo, mas este lugar está SEM PINO. Marque o local no mapa para ele aparecer no "perto de mim" e na Rota.');
        else notify('success', reduzidas.length ? `Salvo. Para caber no limite, reduzi sozinho o peso destas fotos: ${reduzidas.join(', ')}.` : "Alterações salvas com sucesso!");
        
        // If it's a super admin editing another business, go back to BUSINESSES
        if (currentUser.role === UserRole.SUPER_ADMIN && targetId !== currentUser.id) {
            setView('BUSINESSES');
        } else {
            setView('HOME');
        }
        refreshData();
    } catch (error) {
        console.error("Erro ao salvar empresa:", error);
        notify('error', (error as any)?.userMessage || "Erro ao salvar alterações. Tente novamente.");
    } finally {
        setIsSaving(false);
    }
  };

  const handleValidateRedemptionAction = async (redemptionId: string, verificationCode: string) => {
    setIsValidatingRedemption(true);
    try {
        await validateRedemption(redemptionId, verificationCode);
        notify('success', "Cupom validado com sucesso!");
        const rdms = await loadRedemptions();
        if (rdms) setRedemptions(rdms);
    } catch (error: any) {
        notify('error', error.message || "Erro ao validar cupom.");
    } finally {
        setIsValidatingRedemption(false);
    }
  };

  const handleDecideRedemption = async (redemptionId: string, decision: 'confirm' | 'refuse') => {
    let reason = '';
    if (decision === 'refuse') {
        const typed = window.prompt('Motivo (opcional), ex.: a pessoa não apareceu:');
        if (typed === null) return;
        reason = typed;
    }
    setIsValidatingRedemption(true);
    try {
        await decideRedemption(redemptionId, decision, reason);
        notify('success', decision === 'confirm' ? 'Uso confirmado!' : 'Registrado: não foi usado.');
        const rdms = await loadRedemptions();
        if (rdms) setRedemptions(rdms);
    } catch (error: any) {
        notify('error', error.message || 'Não foi possível registrar agora.');
    } finally {
        setIsValidatingRedemption(false);
    }
  };

  const handleAddMenuSection = () => {
      const currentMenu = [...(editBusiness.menu || [])];
      currentMenu.push({ title: 'Nova Categoria', items: [] });
      setEditBusiness({ ...editBusiness, menu: currentMenu });
  };

  const handleAddMenuItem = (sectionIndex: number) => {
      const currentMenu = [...(editBusiness.menu || [])];
      currentMenu[sectionIndex].items.push({
          id: `item_${Date.now()}`,
          name: 'Novo Item',
          price: 0,
          description: ''
      });
      setEditBusiness({ ...editBusiness, menu: currentMenu });
  };

  const handleDeleteMenuItem = (sectionIndex: number, itemIndex: number) => {
      const currentMenu = [...(editBusiness.menu || [])];
      currentMenu[sectionIndex].items.splice(itemIndex, 1);
      setEditBusiness({ ...editBusiness, menu: currentMenu });
  };

  const handleAddSubcategory = async (categoryId: string) => {
    const subcategoryName = newSubcategory[categoryId]?.trim();
    if (!subcategoryName) return;

    const category = categories.find(c => c.id === categoryId);
    if (!category) return;

    const newSubcategoryObj = {
        id: subcategoryName.toLowerCase().replace(/\s+/g, '-'),
        name: subcategoryName
    };

    const updatedCategory = {
        ...category,
        subcategories: [...(category.subcategories || []), newSubcategoryObj]
    };

    await saveCategory(updatedCategory);
    setNewSubcategory({ ...newSubcategory, [categoryId]: '' });
    setCategories(await getCategories());
  };

  const handleDeleteSubcategory = async (categoryId: string, subcategoryId: string) => {
    const category = categories.find(c => c.id === categoryId);
    if (!category) return;

    const updatedCategory = {
        ...category,
        subcategories: (category.subcategories || []).filter((s: any) => s.id !== subcategoryId)
    };

    await saveCategory(updatedCategory);
    setCategories(await getCategories());
  };

  const handleApprove = async (requestId: string) => {
    const req = requests.find(r => r.id === requestId);
    if (req?.type === 'CLAIM' && !(await confirm({
      title: 'Aprovar reivindicação',
      message: `Você confirmou com a empresa "${req.companyName}" (telefone ${req.companyPhone || 'da página'}) que ${req.ownerName} realmente a representa? Ao aprovar, essa pessoa passa a ser a dona da página.`,
    }))) return;
    try {
      await approveCompanyRequest(requestId);
      notify('success', req?.type === 'CLAIM' ? 'Reivindicação aprovada. A pessoa já pode gerenciar a empresa.' : 'Solicitação aprovada.');
    } catch (e: any) { notify('error', e?.message || 'Não foi possível aprovar.'); }
    refreshData();
  };

  const handleReject = async (requestId: string) => {
    try { await rejectCompanyRequest(requestId); notify('success', 'Pedido recusado.'); }
    catch (e: any) { notify('error', e?.message || 'Não foi possível recusar.'); }
    refreshData();
  };

  const handleCreatePlace = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
        await createAdminPlace(newPlace);
        notify('success', "Lugar cadastrado com sucesso no guia!");
        setView('BUSINESSES');
        setNewPlace({
            name: '',
            description: '',
            category: 'Passeios',
            coverImage: '',
            address: '',
            canBeClaimed: true,
            openingHours: {},
            plan: ''
        });
        refreshData();
    } catch (err) {
        notify('error', "Erro ao cadastrar lugar.");
    } finally {
        setIsSaving(false);
    }
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const ints = [newPlan.maxCoupons, newPlan.maxEvents ?? 0, newPlan.maxBusinesses];
    if (!(Number(newPlan.price) >= 0) || ints.some(n => !Number.isFinite(Number(n)) || Number(n) < 0)) {
        notify('warning', 'Preço e limites precisam ser números iguais ou maiores que zero.');
        return;
    }
    setIsSaving(true);
    try {
        const wasEdit = !!newPlan.id;
        await savePricingPlan(newPlan);
        notify('success', wasEdit ? "Plano atualizado!" : "Plano salvo com sucesso!");
        setNewPlan({ ...PLAN_BLANK });
        refreshData();
    } catch (err) {
        notify('error', "Erro ao salvar plano.");
    } finally {
        setIsSaving(false);
    }
  };

  const handleSavePaymentSettings = async () => {
    setIsSaving(true);
    try {
        await savePaymentSettings(paymentSettings);
        notify('success', 'Configurações de pagamento salvas com sucesso!');
    } catch (error: any) {
        console.error("Error saving payment settings:", error);
        notify('error', error.message || 'Erro ao salvar configurações de pagamento.');
    } finally {
        setIsSaving(false);
    }
  };

  const handleManageSubscription = async () => {
    notify('info', 'Para gerenciar seu plano, fale com o suporte da Lagos GO.');
  };

  const handleDeletePlan = async (id: string) => {
    if (await confirm({ title: 'Excluir Plano', message: "Deseja excluir este plano?" })) {
        await deletePricingPlan(id);
        refreshData();
    }
  };

  // Link direto "?empresa=<id>": abre a edição dessa empresa (usado pelo EDITAR em nova guia).
  const openedFromUrl = useRef(false);
  useEffect(() => {
    if (openedFromUrl.current || allBusinesses.length === 0) return;
    try {
      const id = new URLSearchParams(window.location.search).get('empresa');
      if (!id) { openedFromUrl.current = true; return; }
      const biz = allBusinesses.find(b => b.id === id);
      if (biz) { openedFromUrl.current = true; setEditBusiness(biz); setView('PROFILE'); }
    } catch { openedFromUrl.current = true; }
  }, [allBusinesses]);

  if (loading && !stats) return <div className="h-screen flex items-center justify-center"><Loader2 className="animate-spin text-ocean-600" size={48} /></div>;

  const filteredBusinesses = filterBusinesses(allBusinesses, bizFilter);
  const filteredUsers = filterUsers(users, userFilter);
  const filteredCoupons = filterCoupons(coupons, couponFilter);


  const renderName = () => {
      const name = myBusiness?.name || (currentUser.companyName !== 'Minha Empresa' ? currentUser.companyName : null) || currentUser.name;
      return typeof name === 'string' ? name : 'Empresa';
  };

  const isSubscriptionExpired = () => {
      if (currentUser.role === UserRole.SUPER_ADMIN) return false;
      if (!myBusiness?.subscriptionEndsAt) return false;
      return new Date(myBusiness.subscriptionEndsAt) < new Date();
  };

  const activePlan = plans.find(p => p.id === myBusiness?.plan || p.name === myBusiness?.plan || p.id === currentUser.plan || p.name === currentUser.plan);
  const isExpired = isSubscriptionExpired();

  return (
    <div className="pb-32 pt-6 px-4 max-w-[1500px] mx-auto space-y-6 lg:space-y-0 lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8 lg:items-start animate-in fade-in">
      <SEO title="Painel administrativo" noindex />
      <AdminSidebar view={view} setView={setView} currentUser={currentUser} onNavigate={onNavigate} onLogout={onLogout} />
      <div className="min-w-0 space-y-8">
      
      {isExpired && view !== 'MY_PLAN' && (
          <div className="bg-red-50 border border-red-200 p-6 rounded-[2rem] flex flex-col md:flex-row items-center justify-between gap-6 animate-in fade-in">
              <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center shrink-0">
                      <Lock className="text-red-500" size={24} />
                  </div>
                  <div>
                      <h3 className="text-red-900 font-black text-lg">Assinatura Expirada</h3>
                      <p className="text-red-700 text-sm font-medium">Seu período de teste ou assinatura chegou ao fim. Renove agora para continuar usando todos os recursos.</p>
                  </div>
              </div>
              <button 
                  onClick={() => setView('MY_PLAN')}
                  className="bg-red-600 text-white px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-red-700 transition-colors whitespace-nowrap"
              >
                  Renovar Assinatura
              </button>
          </div>
      )}

      {/* HEADER DE PERFORMANCE */}
      <div className="bg-white p-4 md:p-8 rounded-[2rem] md:rounded-[2.5rem] shadow-sm border border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-4 md:gap-6 w-full md:w-auto">
              <div className="w-16 h-16 md:w-20 md:h-20 bg-ocean-600 rounded-2xl md:rounded-3xl overflow-hidden shadow-xl shrink-0">
                  {(editBusiness.coverImage || myBusiness?.coverImage) && <img src={editBusiness.coverImage || myBusiness?.coverImage} className="w-full h-full object-cover" referrerPolicy="no-referrer" />}
              </div>
              <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between md:justify-start gap-4">
                      <h1 className="text-xl md:text-3xl font-black text-ocean-950 tracking-tight truncate">
                          {renderName()}
                      </h1>
                      <button 
                          onClick={onLogout}
                          title="Sair da Conta"
                          className="flex items-center gap-1.5 bg-red-50 hover:bg-red-100 active:scale-95 text-red-600 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border border-red-100 transition-all shrink-0 cursor-pointer"
                      >
                          <LogOut size={12} className="stroke-[3]" />
                          <span>Sair</span>
                      </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                      <p className="text-[9px] md:text-[10px] text-ocean-600 font-black uppercase tracking-widest">Painel Administrativo</p>
                      {currentUser.role === UserRole.COMPANY && (myBusiness?.plan || currentUser.plan) && (
                          <span onClick={() => setView('MY_PLAN')} className="bg-gold-50 text-gold-600 px-2 py-0.5 rounded-md text-[8px] md:text-[10px] font-black uppercase tracking-widest border border-gold-100 flex items-center gap-1 cursor-pointer hover:bg-gold-100 transition-colors">
                              <Star size={8} className="md:w-[10px] md:h-[10px]" /> {myBusiness?.plan || currentUser.plan}
                          </span>
                      )}
                      {currentUser.role === UserRole.COMPANY && (
                          <button onClick={() => setShowPlanPreview(true)} data-testid="plan-preview-open" className="bg-ocean-600 text-white px-2.5 py-0.5 rounded-md text-[8px] md:text-[10px] font-black uppercase tracking-widest flex items-center gap-1 active:scale-95">
                              <Sparkles size={9} /> Ver versão completa
                          </button>
                      )}
                      {showPlanPreview && <PlanPreview onClose={() => setShowPlanPreview(false)} onChoose={() => { setShowPlanPreview(false); onNavigate('pricing-plans'); }} />}
                  </div>
              </div>
          </div>
      </div>

      {view === 'MY_PLAN' && currentUser.role === UserRole.COMPANY && myBusiness && (
          <div className="bg-white p-6 md:p-12 rounded-[3rem] shadow-xl border border-slate-100 animate-in slide-in-from-bottom-6 space-y-8">
              <div className="flex justify-between items-center">
                  <h2 className="text-3xl font-black text-ocean-950">Meu Plano</h2>
                  <button onClick={() => setView('HOME')} className="flex items-center gap-2 text-ocean-600 font-black text-xs uppercase">
                      <ChevronLeft size={16} /> Voltar
                  </button>
              </div>

              <div className="bg-slate-50 p-8 rounded-[2.5rem] border border-slate-100">
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                      <div>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Plano Atual</p>
                          <h3 className="text-4xl font-black text-ocean-950 mb-2">{myBusiness.plan || currentUser.plan}</h3>
                          {myBusiness.subscriptionEndsAt ? (
                              <p className="text-sm font-bold text-slate-600">
                                  Válido até: {new Date(myBusiness.subscriptionEndsAt).toLocaleDateString('pt-BR')}
                                  {new Date(myBusiness.subscriptionEndsAt) < new Date() && (
                                      <span className="ml-2 text-red-500 font-black uppercase text-[10px] bg-red-100 px-2 py-1 rounded-full">Expirado</span>
                                  )}
                              </p>
                          ) : (
                              <p className="text-sm font-bold text-slate-600">Assinatura Ativa</p>
                          )}
                      </div>
                      
                      <div className="flex flex-wrap gap-4">
                          <button 
                              onClick={() => window.location.href = '/pricing-plans'}
                              className="bg-ocean-600 text-white px-8 py-4 rounded-2xl font-black shadow-lg hover:bg-ocean-700 transition-all flex items-center gap-2"
                          >
                              <Star size={18} /> FAZER UPGRADE
                          </button>
                          {(currentUser.paymentCustomerId || myBusiness.paymentCustomerId) && (
                              <button 
                                  onClick={handleManageSubscription}
                                  disabled={isSaving}
                                  className="bg-white border-2 border-slate-100 text-ocean-950 px-8 py-4 rounded-2xl font-black hover:bg-slate-50 transition-all flex items-center gap-2 disabled:opacity-50"
                              >
                                  {isSaving ? <Loader2 className="animate-spin" size={18} /> : <Settings size={18} />} GERENCIAR ASSINATURA
                              </button>
                          )}
                      </div>
                  </div>
              </div>
          </div>
      )}

      {view === 'HOME' && stats && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8">
              {currentUser.role === UserRole.SUPER_ADMIN ? (
                  <div className="lg:col-span-12 space-y-6 md:space-y-8">
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 md:gap-6">
                          <div className="bg-amber-500 p-6 md:p-8 rounded-[2rem] md:rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden group cursor-pointer" onClick={() => setView('REQUESTS')}>
                              <Layers className="absolute -right-4 -bottom-4 w-20 h-20 md:w-24 md:h-24 text-white/10 group-hover:scale-110 transition-transform" />
                              <p className="text-[9px] md:text-[10px] font-black text-amber-100 uppercase tracking-widest mb-1 md:mb-2">Reivindicações</p>
                              <h3 className="text-3xl md:text-4xl font-black">{requests.filter(r => r.type === 'CLAIM').length}</h3>
                              <p className="text-amber-100 text-[9px] md:text-[10px] font-bold mt-1 md:mt-2">Empresas Reivindicadas</p>
                          </div>
                          <div className="bg-blue-600 p-6 md:p-8 rounded-[2rem] md:rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden group cursor-pointer" onClick={() => setView('REQUESTS')}>
                              <Layers className="absolute -right-4 -bottom-4 w-20 h-20 md:w-24 md:h-24 text-white/10 group-hover:scale-110 transition-transform" />
                              <p className="text-[9px] md:text-[10px] font-black text-blue-100 uppercase tracking-widest mb-1 md:mb-2">Leads de Cadastro</p>
                              <h3 className="text-3xl md:text-4xl font-black">{requests.filter(r => r.type === 'NEW_REGISTRATION').length}</h3>
                              <p className="text-blue-100 text-[9px] md:text-[10px] font-bold mt-1 md:mt-2">Novos Parceiros</p>
                          </div>
                          <div className="bg-ocean-600 p-6 md:p-8 rounded-[2rem] md:rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden group cursor-pointer" onClick={() => setView('CATEGORIES')}>
                              <Layers className="absolute -right-4 -bottom-4 w-20 h-20 md:w-24 md:h-24 text-white/10 group-hover:scale-110 transition-transform" />
                              <p className="text-[9px] md:text-[10px] font-black text-ocean-100 uppercase tracking-widest mb-1 md:mb-2">Total de Categorias</p>
                              <h3 className="text-3xl md:text-4xl font-black">{categories.length}</h3>
                              <p className="text-ocean-100 text-[9px] md:text-[10px] font-bold mt-1 md:mt-2">Gestão de Segmentos</p>
                          </div>
                          <div className="bg-white p-6 md:p-8 rounded-[2rem] md:rounded-[2.5rem] border border-slate-100 shadow-sm cursor-pointer hover:shadow-md transition-all group" onClick={() => setView('BUSINESSES')}>
                              <div className="flex justify-between items-start mb-1 md:mb-2">
                                 <p className="text-[9px] md:text-[10px] font-black text-slate-400 uppercase tracking-widest">Empresas Ativas</p>
                                 <Store size={14} className="md:w-4 md:h-4 text-ocean-500 group-hover:scale-110 transition-transform" />
                              </div>
                              <h3 className="text-3xl md:text-4xl font-black text-ocean-950">{allBusinesses.length}</h3>
                              <p className="text-slate-400 text-[9px] md:text-[10px] font-bold mt-1 md:mt-2">Gerenciar Lojistas</p>
                          </div>
                          <div className="bg-purple-600 p-6 md:p-8 rounded-[2rem] md:rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden group cursor-pointer" onClick={() => setView('PLANS')}>
                              <Zap className="absolute -right-4 -bottom-4 w-20 h-20 md:w-24 md:h-24 text-white/10 group-hover:scale-110 transition-transform" />
                              <p className="text-[9px] md:text-[10px] font-black text-purple-100 uppercase tracking-widest mb-1 md:mb-2">Planos de Assinatura</p>
                              <h3 className="text-3xl md:text-4xl font-black">{plans.length}</h3>
                              <p className="text-purple-100 text-[9px] md:text-[10px] font-bold mt-1 md:mt-2">Configurar Planos</p>
                          </div>
                          <div className="bg-pink-600 p-6 md:p-8 rounded-[2rem] md:rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden group cursor-pointer" onClick={() => setView('HIGHLIGHTS')}>
                              <Layout className="absolute -right-4 -bottom-4 w-20 h-20 md:w-24 md:h-24 text-white/10 group-hover:scale-110 transition-transform" />
                              <p className="text-[9px] md:text-[10px] font-black text-pink-100 uppercase tracking-widest mb-1 md:mb-2">Destaques Home</p>
                              <h3 className="text-3xl md:text-4xl font-black">{highlights.length}</h3>
                              <p className="text-pink-100 text-[9px] md:text-[10px] font-bold mt-1 md:mt-2">Gerenciar Banners</p>
                          </div>
                      </div>

                      <div className="bg-white p-6 md:p-8 rounded-[2rem] md:rounded-[3rem] border border-slate-100 shadow-sm">
                          <div className="flex justify-between items-center mb-6">
                              <h3 className="text-lg md:text-xl font-black text-ocean-950">Bem-vindo, Super Admin</h3>
                              {allBusinesses.filter(b => b.status === 'PENDING').length > 0 && (
                                  <span className="bg-red-100 text-red-600 px-3 py-1 rounded-full text-[10px] font-black uppercase flex items-center gap-2 animate-pulse">
                                      <ShieldAlert size={12} /> {allBusinesses.filter(b => b.status === 'PENDING').length} EMPRESAS PENDENTES
                                  </span>
                              )}
                          </div>
                          <p className="text-sm md:text-base text-slate-500 leading-relaxed">
                              Este é o seu painel de controle mestre. Aqui você pode gerenciar as solicitações de novas empresas, 
                              ajustar as categorias do sistema e monitorar o crescimento da plataforma.
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6 md:mt-8">
                              <button onClick={() => setView('REQUESTS')} className="bg-slate-50 hover:bg-amber-50 p-4 md:p-6 rounded-2xl border border-slate-100 transition-all text-left">
                                  <h4 className="font-bold text-amber-600 mb-1">Ver Solicitações</h4>
                                  <p className="text-[10px] md:text-xs text-slate-500">Aprove ou rejeite novos parceiros.</p>
                              </button>
                              <button onClick={() => setView('CATEGORIES')} className="bg-slate-50 hover:bg-ocean-50 p-4 md:p-6 rounded-2xl border border-slate-100 transition-all text-left">
                                  <h4 className="font-bold text-ocean-600 mb-1">Gerenciar Categorias</h4>
                                  <p className="text-[10px] md:text-xs text-slate-500">Adicione ou remova subcategorias.</p>
                              </button>
                              {currentUser.role === UserRole.SUPER_ADMIN && (
                              <button onClick={() => setView('FUNNEL')} data-testid="admin-funnel-tile" className="bg-slate-50 hover:bg-purple-50 p-4 md:p-6 rounded-2xl border border-slate-100 transition-all text-left">
                                  <h4 className="font-bold text-purple-600 mb-1">Funil dos planos</h4>
                                  <p className="text-[10px] md:text-xs text-slate-500">Quem viu cada plano e até onde chegou. Veja quem parou no meio.</p>
                              </button>
                              )}
                              <button onClick={() => setView('PLANS')} className="bg-slate-50 hover:bg-purple-50 p-4 md:p-6 rounded-2xl border border-slate-100 transition-all text-left">
                                  <h4 className="font-bold text-purple-600 mb-1">Planos de Assinatura</h4>
                                  <p className="text-[10px] md:text-xs text-slate-500">Crie planos personalizados para parceiros.</p>
                              </button>
                              <button onClick={() => setView('HOME_DISCOVERY')} data-testid="admin-home-discovery" className="bg-slate-50 hover:bg-ocean-50 p-4 md:p-6 rounded-2xl border border-slate-100 transition-all text-left">
                                  <h4 className="font-bold text-ocean-600 mb-1">Home: categorias e lugares</h4>
                                  <p className="text-[10px] md:text-xs text-slate-500">Quantos lugares por categoria, ordem, nomes, ícones e novas categorias.</p>
                              </button>
                              <button onClick={() => setView('HOME_EDITORIAL')} data-testid="admin-home-editorial" className="bg-slate-50 hover:bg-amber-50 p-4 md:p-6 rounded-2xl border border-slate-100 transition-all text-left">
                                  <h4 className="font-bold text-amber-600 mb-1">Home: destaque das matérias</h4>
                                  <p className="text-[10px] md:text-xs text-slate-500">Escolha a matéria grande da Home e os subdestaques ao lado.</p>
                              </button>
                              <button onClick={() => setView('NOTIFICATIONS')} data-testid="admin-notifications-tile" className="bg-slate-50 hover:bg-ocean-50 p-4 md:p-6 rounded-2xl border border-slate-100 transition-all text-left">
                                  <h4 className="font-bold text-ocean-600 mb-1">Notificações e automação <span className="ml-1 text-[9px] font-black bg-ocean-50 text-ocean-600 px-1.5 py-0.5 rounded-full align-middle">ORGÂNICO</span></h4>
                                  <p className="text-[10px] md:text-xs text-slate-500">Avisos por categoria, fila, regras de frequência, estado da automação e interruptor geral.</p>
                              </button>
                              <button onClick={() => setView('SALEIRINHO')} data-testid="admin-saleirinho-tile" className="bg-slate-50 hover:bg-sky-50 p-4 md:p-6 rounded-2xl border border-slate-100 transition-all text-left">
                                  <h4 className="font-bold text-sky-600 mb-1">Saleirinho <span className="ml-1 text-[9px] font-black bg-sky-50 text-sky-600 px-1.5 py-0.5 rounded-full align-middle">ASSISTENTE</span></h4>
                                  <p className="text-[10px] md:text-xs text-slate-500">Assistente virtual do app: chave do OpenRouter, modelo, instruções, teste de chat, uso, custos e logs.</p>
                              </button>
                              <button onClick={() => setView('SERVER_LOGS')} data-testid="admin-server-logs-tile" className="bg-slate-50 hover:bg-red-50 p-4 md:p-6 rounded-2xl border border-slate-100 transition-all text-left">
                                  <h4 className="font-bold text-red-600 mb-1">Logs do servidor</h4>
                                  <p className="text-[10px] md:text-xs text-slate-500">Erros das funções do site (chat do Saleirinho, e-mails, rotinas) para achar o problema rápido.</p>
                              </button>
                              <button onClick={() => setView('ADS')} data-testid="admin-ads-tile" className="bg-slate-50 hover:bg-orange-50 p-4 md:p-6 rounded-2xl border border-slate-100 transition-all text-left">
                                  <h4 className="font-bold text-orange-600 mb-1">Lagos GO Ads <span className="ml-1 text-[9px] font-black bg-orange-50 text-orange-600 px-1.5 py-0.5 rounded-full align-middle">COMERCIAL</span></h4>
                                  <p className="text-[10px] md:text-xs text-slate-500">Campanhas em nome de empresas parceiras (fase de teste, bonificação): criar, aprovar, enviar, ver números e interruptor do módulo.</p>
                              </button>
                              <button onClick={() => setView('TOURS')} data-testid="admin-tours-tile" className="bg-slate-50 hover:bg-ocean-50 p-4 md:p-6 rounded-2xl border border-slate-100 transition-all text-left">
                                  <h4 className="font-bold text-ocean-600 mb-1">Passeios e reservas</h4>
                                  <p className="text-[10px] md:text-xs text-slate-500">Cadastre passeios (Guida Trips e parceiros), agenda, vagas e confirme reservas.</p>
                              </button>
                              <button onClick={() => setView('EVENTS')} data-testid="admin-events-tile" className="bg-slate-50 hover:bg-ocean-50 p-4 md:p-6 rounded-2xl border border-slate-100 transition-all text-left">
                                  <h4 className="font-bold text-ocean-600 mb-1">Agenda de eventos</h4>
                                  <p className="text-[10px] md:text-xs text-slate-500">Aprove eventos dos comerciantes, publique os seus e defina as cotas.</p>
                              </button>
                              <button onClick={() => setView('HIGHLIGHTS')} className="bg-slate-50 hover:bg-pink-50 p-4 md:p-6 rounded-2xl border border-slate-100 transition-all text-left">
                                  <h4 className="font-bold text-pink-600 mb-1">Destaques da Home</h4>
                                  <p className="text-[10px] md:text-xs text-slate-500">Gerencie o carrossel de banners da home.</p>
                              </button>
                              <button onClick={() => setView('BLOG_ADS')} className="bg-slate-50 hover:bg-emerald-50 p-4 md:p-6 rounded-2xl border border-slate-100 transition-all text-left">
                                  <h4 className="font-bold text-emerald-600 mb-1">Patrocínios Dicas</h4>
                                  <p className="text-[10px] md:text-xs text-slate-500">Controle o carrosel patrocinado de dicas.</p>
                              </button>
                              <button onClick={() => setView('BLOG_POSTS')} className="bg-slate-50 hover:bg-sky-50 p-4 md:p-6 rounded-2xl border border-slate-100 transition-all text-left">
                                  <h4 className="font-bold text-sky-600 mb-1">Feed de Dicas & News</h4>
                                  <p className="text-[10px] md:text-xs text-slate-500">Gerencie matérias e categorias de notícias.</p>
                              </button>
                          </div>
                      </div>
                  </div>
              ) : (
                  <>
                      {/* KPIs DE CONVERSÃO */}
                      <div className="lg:col-span-8 space-y-6 md:space-y-8">
                          {/* WELCOME / GETTING STARTED FOR NEW BUSINESSES */}
                          {myBusiness?.status === 'PENDING' && (
                              <div className="bg-amber-500 p-6 md:p-10 rounded-[2rem] md:rounded-[3rem] text-white shadow-2xl relative overflow-hidden mb-6 md:mb-8 animate-in zoom-in-95">
                                  <div className="relative z-10">
                                      <div className="flex items-center gap-3 mb-4 md:mb-6">
                                          <div className="w-10 h-10 md:w-12 md:h-12 bg-white/20 backdrop-blur-md rounded-xl md:rounded-2xl flex items-center justify-center">
                                              <Clock size={24} className="text-white md:w-[28px] md:h-[28px]" />
                                          </div>
                                          <h2 className="text-xl md:text-3xl font-black tracking-tight">Seu perfil está em análise! ⌛</h2>
                                      </div>
                                      <p className="text-amber-50 font-medium text-sm md:text-lg mb-6 md:mb-8 max-w-xl leading-relaxed">
                                          Nossa equipe recebeu suas informações e está revisando os dados. 
                                          Sua empresa aparecerá automaticamente no Guia Lagos GO assim que for aprovada!
                                      </p>
                                      <div className="flex items-center gap-4">
                                          <div className="flex -space-x-2">
                                              {[1, 2, 3].map(i => (
                                                  <div key={i} className="w-8 h-8 rounded-full border-2 border-amber-500 bg-amber-100 flex items-center justify-center text-amber-600 font-black text-[10px]">
                                                      {i}
                                                  </div>
                                              ))}
                                          </div>
                                          <p className="text-[10px] md:text-xs font-black uppercase tracking-widest text-amber-100">Processo de verificação ativado</p>
                                      </div>
                                  </div>
                                  <div className="absolute top-0 right-0 w-64 h-64 md:w-96 md:h-96 bg-white/10 rounded-full -mr-32 -mt-32 md:-mr-48 md:-mt-48 blur-3xl"></div>
                              </div>
                          )}

                          {coupons.length === 0 && (
                              <div className="bg-gradient-to-br from-ocean-600 to-ocean-800 p-6 md:p-10 rounded-[2rem] md:rounded-[3rem] text-white shadow-2xl relative overflow-hidden animate-in fade-in slide-in-from-top-4 duration-700">
                                  <div className="relative z-10">
                                      <div className="flex items-center gap-3 mb-4 md:mb-6">
                                          <div className="w-10 h-10 md:w-12 md:h-12 bg-white/20 backdrop-blur-md rounded-xl md:rounded-2xl flex items-center justify-center">
                                              <Zap size={24} className="text-ocean-200 md:w-[28px] md:h-[28px]" />
                                          </div>
                                          <h2 className="text-xl md:text-3xl font-black tracking-tight">Vamos começar a crescer?</h2>
                                      </div>
                                      <p className="text-ocean-100 font-medium text-sm md:text-lg mb-6 md:mb-8 max-w-xl">
                                          Sua empresa já está no ar! Agora, siga estes passos simples para atrair seus primeiros clientes.
                                      </p>
                                      
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                          <button 
                                              onClick={() => setView('CREATE_COUPON')}
                                              className="bg-white text-ocean-950 p-4 md:p-6 rounded-2xl flex items-center gap-4 hover:bg-ocean-50 transition-all text-left group"
                                          >
                                              <div className="w-10 h-10 bg-ocean-100 rounded-xl flex items-center justify-center text-ocean-600 group-hover:scale-110 transition-transform shrink-0">
                                                  <Ticket size={20} />
                                              </div>
                                              <div>
                                                  <p className="font-black text-xs md:text-sm uppercase tracking-tight">Criar Primeiro Cupom</p>
                                                  <p className="text-[10px] md:text-xs text-slate-500 font-bold">Atraia clientes com ofertas</p>
                                              </div>
                                          </button>
                                          <button 
                                              onClick={() => setView('PROFILE')}
                                              className="bg-white/10 backdrop-blur-md text-white p-4 md:p-6 rounded-2xl flex items-center gap-4 hover:bg-white/20 transition-all text-left group border border-white/10"
                                          >
                                              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center text-white group-hover:scale-110 transition-transform shrink-0">
                                                  <PenTool size={20} />
                                              </div>
                                              <div>
                                                  <p className="font-black text-xs md:text-sm uppercase tracking-tight">Completar Empresa</p>
                                                  <p className="text-[10px] md:text-xs text-ocean-200 font-bold">Adicione fotos e horários</p>
                                              </div>
                                          </button>
                                      </div>
                                  </div>
                                  <div className="absolute top-0 right-0 w-64 h-64 md:w-96 md:h-96 bg-white/5 rounded-full -mr-32 -mt-32 md:-mr-48 md:-mt-48 blur-3xl"></div>
                              </div>
                          )}

                          <div className="bg-ocean-50 border border-ocean-100 rounded-2xl px-4 py-3 text-[11px] font-bold text-ocean-800">
                              Resultados reais dos últimos {stats.periodDays || 30} dias, registrados pela Lagos GO.
                              {stats.measuringSince
                                  ? ` Primeiro registro no período: ${new Date(stats.measuringSince).toLocaleDateString('pt-BR')}.`
                                  : ' Ainda não há interações registradas no período.'}
                              {stats.measurementError && <span className="block text-red-600 mt-1">Não foi possível carregar os resultados: {stats.measurementError}</span>}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6">
                              <div className="bg-ocean-950 p-6 md:p-8 rounded-[2rem] md:rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden group">
                                  <MousePointer2 className="absolute -right-4 -bottom-4 w-20 h-20 md:w-24 md:h-24 text-white/5 group-hover:scale-110 transition-transform" />
                                  <p className="text-[9px] md:text-[10px] font-black text-ocean-400 uppercase tracking-widest mb-1 md:mb-2">Cupons resgatados</p>
                                  <h3 className="text-3xl md:text-4xl font-black">{stats.totalConversions}</h3>
                                  <p className="text-ocean-200 text-[9px] md:text-[10px] font-bold mt-1 md:mt-2">Total desde o início (todos os cupons)</p>
                              </div>
                              <div className="bg-white p-6 md:p-8 rounded-[2rem] md:rounded-[2.5rem] border border-slate-100 shadow-sm">
                                  <div className="flex justify-between items-start mb-1 md:mb-2">
                                     <p className="text-[9px] md:text-[10px] font-black text-slate-400 uppercase tracking-widest">Contatos gerados</p>
                                     <Share2 size={14} className="md:w-4 md:h-4 text-ocean-500" />
                                  </div>
                                  <h3 className="text-3xl md:text-4xl font-black text-ocean-950">{(stats.totalInteractions || 0) - (stats.views || 0)}</h3>
                                  <p className="text-slate-400 text-[9px] md:text-[10px] font-bold mt-1 md:mt-2">WhatsApp, telefone, rota, site e outros (30 dias)</p>
                              </div>
                              <div className="bg-white p-6 md:p-8 rounded-[2rem] md:rounded-[2.5rem] border border-slate-100 shadow-sm">
                                  <div className="flex justify-between items-start mb-1 md:mb-2">
                                     <p className="text-[9px] md:text-[10px] font-black text-slate-400 uppercase tracking-widest">Visualizações do perfil</p>
                                     <Eye size={14} className="md:w-4 md:h-4 text-ocean-500" />
                                  </div>
                                  <h3 className="text-3xl md:text-4xl font-black text-ocean-950">{stats.views}</h3>
                                  <p className="text-slate-400 text-[9px] md:text-[10px] font-bold mt-1 md:mt-2">{stats.uniqueVisitors || 0} visitantes distintos (30 dias)</p>
                              </div>
                          </div>

                          {/* GRÁFICO DE TENDÊNCIA DE CONVERSÃO */}
                          <div className="bg-white p-6 md:p-8 rounded-[2rem] md:rounded-[3rem] border border-slate-100 shadow-sm">
                              <h3 className="text-base md:text-lg font-black text-ocean-950 mb-6 md:mb-8 flex items-center gap-3">
                                  <TrendingUp className="text-ocean-600 md:w-5 md:h-5" size={18} /> Interações por dia (últimos 7 dias)
                              </h3>
                              <div className="h-48 md:h-72 w-full">
                                  <ResponsiveContainer width="100%" height="100%">
                                      <AreaChart data={stats.conversionTrend}>
                                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                          <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{fontSize: 10, fontWeight: 'bold', fill: '#94a3b8'}} />
                                          <YAxis hide />
                                          <Tooltip 
                                            contentStyle={{ borderRadius: '15px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                                            labelStyle={{ fontWeight: 'black', color: '#0f172a' }}
                                          />
                                          <Area type="monotone" dataKey="valor" stroke="#0ea5e9" strokeWidth={3} fillOpacity={1} fill="url(#colorRes)" />
                                          <defs>
                                              <linearGradient id="colorRes" x1="0" y1="0" x2="0" y2="1">
                                                  <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.2}/>
                                                  <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0}/>
                                              </linearGradient>
                                          </defs>
                                      </AreaChart>
                                  </ResponsiveContainer>
                              </div>
                          </div>
                      </div>

                      {/* GRÁFICOS LATERAIS - ORIGEM E HEATMAP */}
                      <div className="lg:col-span-4 space-y-6 md:space-y-8">
                          {/* HEATMAP DE CLIQUES - AGORA COM DADOS REAIS DE BOTÕES */}
                          <div className="bg-white p-6 md:p-8 rounded-[2rem] md:rounded-[3rem] border border-slate-100 shadow-sm">
                              <h3 className="text-base md:text-lg font-black text-ocean-950 mb-4 md:mb-6 flex items-center gap-3">
                                  <BarChart3 className="text-ocean-600 md:w-5 md:h-5" size={18} /> Comportamento (Botões)
                              </h3>
                              <div className="h-[300px] md:h-[400px] w-full">
                                  <ResponsiveContainer width="100%" height="100%">
                                      <BarChart data={stats.actionHeatmap} layout="vertical">
                                          <XAxis type="number" hide />
                                          <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{fontSize: 9, fontWeight: 'bold'}} width={80} />
                                          <Tooltip 
                                            cursor={{fill: 'transparent'}}
                                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                          />
                                          <Bar dataKey="cliques" radius={[0, 10, 10, 0]}>
                                              {stats.actionHeatmap.map((_: any, index: number) => (
                                                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                              ))}
                                          </Bar>
                                      </BarChart>
                                  </ResponsiveContainer>
                              </div>
                              <p className="text-[9px] md:text-[10px] text-slate-400 mt-2 md:mt-4 text-center font-bold uppercase">Cliques registrados nos últimos 30 dias</p>
                          </div>

                          {/* ORIGEM DO TRÁFEGO */}
                          <div className="bg-white p-6 md:p-8 rounded-[2rem] md:rounded-[3rem] border border-slate-100 shadow-sm">
                              <h3 className="text-base md:text-lg font-black text-ocean-950 mb-4 md:mb-6 flex items-center gap-3">
                                  <PieIcon className="text-ocean-600 md:w-5 md:h-5" size={18} /> Origem das Visitas
                              </h3>
                              {stats.trafficSource.length === 0 ? (
                                  <p className="text-xs font-bold text-slate-400 text-center py-10">Sem visitas registradas nos últimos 30 dias.</p>
                              ) : (
                              <div className="h-48 md:h-64 w-full">
                                  <ResponsiveContainer width="100%" height="100%">
                                      <PieChart>
                                          <Pie
                                            data={stats.trafficSource}
                                            innerRadius={50}
                                            outerRadius={70}
                                            paddingAngle={8}
                                            dataKey="value"
                                          >
                                            {stats.trafficSource.map((_: any, index: number) => (
                                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                            ))}
                                          </Pie>
                                          <Tooltip />
                                          <Legend verticalAlign="bottom" align="center" iconType="circle" wrapperStyle={{fontSize: '10px'}} />
                                      </PieChart>
                                  </ResponsiveContainer>
                              </div>
                              )}
                          </div>
                      </div>
                  </>
              )}
          </div>
      )}
      {view === 'NEW_USERS' && <NewUsersAdmin />}
      {view === 'LINKS' && <LinksInsights />}
      {view === 'CREATORS' && <CreatorsAdmin />}
      {view === 'USERS' && (
          <div className="space-y-8">
              <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-slate-100 shadow-sm">
                  <h3 className="text-lg font-black text-ocean-950 mb-4">Criar Novo Usuário</h3>
                  <p className="text-sm text-slate-500 mb-6">Crie um novo usuário, atribuindo o cargo de Jornalista ou Empresa.</p>
                  
                  <form 
                      onSubmit={async (e) => {
                          e.preventDefault();
                          if (!newUserObj.name || !newUserObj.email || !newUserObj.password) {
                              notify('warning', 'Preencha todos os campos.');
                              return;
                          }
                          setIsSaving(true);
                          try {
                              const { createUserByAdmin } = await import('../services/dataService');
                              await createUserByAdmin(newUserObj.name, newUserObj.email, newUserObj.password, newUserObj.role, newUserObj.plan);
                              notify('success', 'Usuário criado com sucesso!');
                              setNewUserObj({ name: '', email: '', password: '', role: 'JOURNALIST', plan: '' });
                              refreshData();
                          } catch (error: any) {
                              notify('error', 'Erro ao criar usuário: ' + error.message);
                          } finally {
                              setIsSaving(false);
                          }
                      }}
                      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 items-end"
                  >
                      <div>
                          <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Nome</label>
                          <input 
                              required 
                              className="w-full bg-slate-50 p-3 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-ocean-500" 
                              value={newUserObj.name} 
                              onChange={e => setNewUserObj({...newUserObj, name: e.target.value})} 
                          />
                      </div>
                      <div>
                          <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Email</label>
                          <input 
                              required 
                              type="email"
                              className="w-full bg-slate-50 p-3 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-ocean-500" 
                              value={newUserObj.email} 
                              onChange={e => setNewUserObj({...newUserObj, email: e.target.value})} 
                          />
                      </div>
                      <div>
                          <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Senha</label>
                          <input 
                              required 
                              type="password"
                              className="w-full bg-slate-50 p-3 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-ocean-500" 
                              value={newUserObj.password} 
                              onChange={e => setNewUserObj({...newUserObj, password: e.target.value})} 
                          />
                      </div>
                      <div>
                          <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Cargo</label>
                          <select 
                              className="w-full bg-slate-50 p-3 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-ocean-500" 
                              value={newUserObj.role} 
                              onChange={e => setNewUserObj({...newUserObj, role: e.target.value, plan: ''})} 
                          >
                              <option value="JOURNALIST">Jornalista</option>
                              <option value="COMPANY">Empresa</option>
                          </select>
                      </div>
                      {newUserObj.role === 'COMPANY' && (
                          <div>
                              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Plano</label>
                              <select 
                                  className="w-full bg-slate-50 p-3 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-ocean-500" 
                                  value={newUserObj.plan} 
                                  onChange={e => setNewUserObj({...newUserObj, plan: e.target.value})} 
                              >
                                  <option value="">(Sem plano ativo)</option>
                                  {plans.filter(p => p.active).map(p => (
                                      <option key={p.id} value={p.id}>{p.name}</option>
                                  ))}
                              </select>
                          </div>
                      )}
                      <div className={newUserObj.role === 'COMPANY' ? "lg:col-span-1" : "lg:col-span-2"}>
                          <button 
                              type="submit" 
                              disabled={isSaving}
                              className="w-full bg-indigo-600 text-white p-3 rounded-xl font-bold text-sm shadow-md hover:bg-indigo-700 transition-colors disabled:opacity-50"
                          >
                              {isSaving ? 'Criando...' : 'Criar Usuário'}
                          </button>
                      </div>
                  </form>
              </div>

              <AdminFilterBar
                  testId="filters-users"
                  search={userFilter.q}
                  onSearch={q => setUserFilter({ ...userFilter, q })}
                  placeholder="Buscar nome ou e-mail…"
                  shown={filteredUsers.length}
                  total={users.length}
                  onClear={() => setUserFilter(EMPTY_USER_FILTER)}
                  selects={[{ key: 'role', label: 'Cargo', value: userFilter.role, onChange: role => setUserFilter({ ...userFilter, role }),
                      options: distinct(users.map(u => String(u.role))).map(r => ({ value: r, label: r })) }]}
              />

              <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden">
                  {/* Desktop Table View */}
                  <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left">
                          <thead className="bg-slate-50">
                              <tr>
                                  <th className="px-6 py-5 text-[10px] font-black text-slate-400 uppercase">Usuário</th>
                                  <th className="px-6 py-5 text-[10px] font-black text-slate-400 uppercase">Cargo</th>
                                  <th className="px-6 py-5 text-[10px] font-black text-slate-400 uppercase text-center">Ações</th>
                              </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50">
                              {filteredUsers.map(u => (
                                  <tr key={u.id} className="hover:bg-slate-50/50">
                                      <td className="px-6 py-5">
                                          <div className="flex items-center gap-3">
                                              <div className="w-10 h-10 rounded-full bg-ocean-50 text-ocean-600 flex items-center justify-center font-black text-sm">
                                                  {u.avatarUrl ? <img src={u.avatarUrl} className="w-full h-full rounded-full object-cover" /> : (u.name?.[0] || '?')}
                                              </div>
                                              <div>
                                                <p className="font-bold text-ocean-950 text-sm">{u.name || 'Sem nome'}</p>
                                                <p className="text-[10px] text-slate-400">{u.email || 'Sem e-mail'}</p>
                                              </div>
                                          </div>
                                      </td>
                                      <td className="px-6 py-5">
                                          <div className="flex flex-col gap-1">
                                            <span className={`text-[10px] font-black px-3 py-1.5 rounded-full uppercase w-fit ${u.role === UserRole.SUPER_ADMIN ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-slate-100 text-slate-500'}`}>
                                              {u.role === UserRole.SUPER_ADMIN ? '🛡️ SUPER ADMIN' : u.role}
                                            </span>
                                            {u.email === 'sea.angelshotel@gmail.com' && (
                                              <span className="text-[8px] font-black text-red-400 uppercase tracking-tighter ml-1">Conta Mestra (Imutável)</span>
                                            )}
                                          </div>
                                      </td>
                                      <td className="px-6 py-5">
                                          <div className="flex justify-center items-center gap-2">
                                              {u.role !== UserRole.SUPER_ADMIN && u.email !== 'sea.angelshotel@gmail.com' && (
                                                  <div className="flex gap-1.5 justify-center">
                                                      {u.role !== UserRole.JOURNALIST && u.role !== UserRole.COMPANY && (
                                                          <>
                                                              <button 
                                                                  onClick={async () => {
                                                                      if (await confirm({ title: 'Promover a Jornalista', message: `Deseja transformar ${u.name} em Jornalista?` })) {
                                                                          try {
                                                                              const { updateUser } = await import('../services/dataService');
                                                                              await updateUser({ ...u, role: UserRole.JOURNALIST });
                                                                              notify('success', `${u.name} agora é um Jornalista!`);
                                                                              refreshData();
                                                                          } catch (err: any) {
                                                                              console.error(err);
                                                                              notify('error', 'Erro ao atualizar usuário: ' + (err.message || 'Falha na comunicação'));
                                                                          }
                                                                      }
                                                                  }}
                                                                  className="p-3 bg-white text-indigo-600 rounded-xl hover:bg-indigo-600 hover:text-white transition-all shadow-sm border border-indigo-100 flex items-center gap-1 font-bold text-[10px]"
                                                                  title="Tornar Jornalista"
                                                              >
                                                                  <PenTool size={16} /> <span className="hidden lg:inline">Jornalista</span>
                                                              </button>
                                                              <button 
                                                                  onClick={() => {
                                                                      setPromotingUser(u);
                                                                      setSelectedPlanForUser(u.plan || '');
                                                                  }}
                                                                  className="p-3 bg-white text-ocean-600 rounded-xl hover:bg-ocean-600 hover:text-white transition-all shadow-sm border border-ocean-100 flex items-center gap-1 font-bold text-[10px]"
                                                                  title="Tornar Empresa"
                                                              >
                                                                  <Store size={16} /> <span className="hidden lg:inline">Empresa</span>
                                                              </button>
                                                          </>
                                                      )}
                                                      {u.role === UserRole.JOURNALIST && (
                                                          <button 
                                                              onClick={async () => {
                                                                  if (await confirm({ title: 'Remover Jornalista', message: `Deseja remover o acesso de Jornalista de ${u.name}?` })) {
                                                                      try {
                                                                          const { updateUser } = await import('../services/dataService');
                                                                          await updateUser({ ...u, role: UserRole.CUSTOMER });
                                                                          notify('success', `${u.name} agora é um Cliente comum.`);
                                                                          refreshData();
                                                                      } catch (err: any) {
                                                                          console.error(err);
                                                                          notify('error', 'Erro ao atualizar usuário: ' + (err.message || 'Falha na comunicação'));
                                                                      }
                                                                  }
                                                              }}
                                                              className="p-3 bg-indigo-50 text-indigo-600 rounded-xl hover:bg-red-600 hover:text-white transition-all shadow-sm border border-indigo-100 flex items-center gap-1 font-bold text-[10px]"
                                                              title="Remover Acesso de Jornalista"
                                                          >
                                                              <PenTool size={16} /> <span className="hidden lg:inline">Remover Jornalista</span>
                                                          </button>
                                                      )}
                                                      {u.role === UserRole.COMPANY && (
                                                          <>
                                                              <button 
                                                                  onClick={() => {
                                                                      setPromotingUser(u);
                                                                      setSelectedPlanForUser(u.plan || '');
                                                                  }}
                                                                  className="p-3 bg-ocean-50 text-ocean-600 rounded-xl hover:bg-ocean-600 hover:text-white transition-all shadow-sm border border-ocean-100 flex items-center gap-1 font-bold text-[10px]"
                                                                  title="Alterar Plano da Empresa"
                                                              >
                                                                  <Zap size={16} /> <span className="hidden lg:inline">Alterar Plano</span>
                                                              </button>
                                                              <button 
                                                                  onClick={async () => {
                                                                      if (await confirm({ title: 'Remover Acesso de Empresa', message: `Deseja remover o acesso de Empresa de ${u.name}? Ele voltará a ser um cliente comum.` })) {
                                                                          try {
                                                                              const { updateUser } = await import('../services/dataService');
                                                                              await updateUser({ ...u, role: UserRole.CUSTOMER, plan: '' });
                                                                              notify('success', `${u.name} agora é um Cliente comum.`);
                                                                              refreshData();
                                                                          } catch (err: any) {
                                                                              console.error(err);
                                                                              notify('error', 'Erro ao atualizar usuário: ' + (err.message || 'Falha na comunicação'));
                                                                          }
                                                                      }
                                                                  }}
                                                                  className="p-3 bg-red-50 text-red-600 rounded-xl hover:bg-red-600 hover:text-white transition-all shadow-sm border border-red-100 flex items-center gap-1 font-bold text-[10px]"
                                                                  title="Remover Acesso de Empresa"
                                                              >
                                                                  <UserX size={16} /> <span className="hidden lg:inline">Remover Empresa</span>
                                                              </button>
                                                          </>
                                                      )}
                                                  </div>
                                              )}
                                          </div>
                                      </td>
                                  </tr>
                              ))}
                          </tbody>
                      </table>
                  </div>

                  {/* Mobile Card View */}
                  <div className="md:hidden divide-y divide-slate-50">
                      {filteredUsers.map(u => (
                          <div key={u.id} className="p-5 space-y-4">
                              <div className="flex items-center gap-4">
                                  <div className="w-12 h-12 rounded-full bg-ocean-50 text-ocean-600 flex items-center justify-center font-black text-lg shrink-0">
                                      {u.avatarUrl ? <img src={u.avatarUrl} className="w-full h-full rounded-full object-cover" /> : (u.name?.[0] || '?')}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                      <p className="font-black text-ocean-950 text-sm truncate">{u.name || 'Sem nome'}</p>
                                      <p className="text-[10px] text-slate-400 font-bold truncate">{u.email || 'Sem e-mail'}</p>
                                      <div className="flex items-center gap-2 mt-1">
                                          <span className={`inline-block text-[8px] font-black px-2 py-0.5 rounded-full uppercase ${u.role === UserRole.SUPER_ADMIN ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-slate-100 text-slate-500'}`}>
                                              {u.role === UserRole.SUPER_ADMIN ? '🛡️ SUPER ADMIN' : u.role}
                                          </span>
                                          {u.email === 'sea.angelshotel@gmail.com' && (
                                              <span className="text-[7px] font-black text-red-500 uppercase">Mestre</span>
                                          )}
                                      </div>
                                    </div>
                                </div>
                                <div className="flex flex-col gap-2">
                                  {u.role !== UserRole.SUPER_ADMIN && u.email !== 'sea.angelshotel@gmail.com' && (
                                      <div className="grid grid-cols-2 gap-2">
                                          {u.role !== UserRole.JOURNALIST && u.role !== UserRole.COMPANY && (
                                              <>
                                                  <button 
                                                      onClick={async () => {
                                                          if (await confirm({ title: 'Promover a Jornalista', message: `Deseja transformar ${u.name} em Jornalista?` })) {
                                                              try {
                                                                  const { updateUser } = await import('../services/dataService');
                                                                  await updateUser({ ...u, role: UserRole.JOURNALIST });
                                                                  notify('success', `${u.name} agora é um Jornalista!`);
                                                                  refreshData();
                                                              } catch (err: any) {
                                                                  console.error(err);
                                                                  notify('error', 'Erro ao atualizar usuário: ' + (err.message || 'Falha na comunicação'));
                                                              }
                                                          }
                                                      }}
                                                      className="flex items-center justify-center gap-1.5 py-3 bg-indigo-50 text-indigo-600 rounded-xl font-black text-[10px] uppercase tracking-wider"
                                                  >
                                                      <PenTool size={14} /> JORNALISTA
                                                  </button>
                                                  <button 
                                                      onClick={() => {
                                                          setPromotingUser(u);
                                                          setSelectedPlanForUser(u.plan || '');
                                                      }}
                                                      className="flex items-center justify-center gap-1.5 py-3 bg-ocean-50 text-ocean-600 rounded-xl font-black text-[10px] uppercase tracking-wider border border-ocean-100"
                                                  >
                                                      <Store size={14} /> EMPRESA
                                                  </button>
                                              </>
                                          )}
                                          {u.role === UserRole.JOURNALIST && (
                                              <button 
                                                  onClick={async () => {
                                                      if (await confirm({ title: 'Remover Jornalista', message: `Deseja remover o acesso de Jornalista de ${u.name}?` })) {
                                                          try {
                                                              const { updateUser } = await import('../services/dataService');
                                                              await updateUser({ ...u, role: UserRole.CUSTOMER });
                                                              notify('success', `${u.name} agora é um Cliente comum.`);
                                                              refreshData();
                                                          } catch (err: any) {
                                                              console.error(err);
                                                              notify('error', 'Erro ao atualizar usuário: ' + (err.message || 'Falha na comunicação'));
                                                          }
                                                      }
                                                  }}
                                                  className="col-span-2 flex items-center justify-center gap-1.5 py-3 bg-red-50 text-red-500 rounded-xl font-black text-[10px] uppercase tracking-wider"
                                              >
                                                  <PenTool size={14} /> REMOVER JORNALISTA
                                              </button>
                                          )}
                                          {u.role === UserRole.COMPANY && (
                                              <>
                                                  <button 
                                                      onClick={() => {
                                                          setPromotingUser(u);
                                                          setSelectedPlanForUser(u.plan || '');
                                                      }}
                                                      className="flex items-center justify-center gap-1.5 py-3 bg-ocean-50 text-ocean-600 rounded-xl font-black text-[10px] uppercase tracking-wider"
                                                  >
                                                      <Zap size={14} /> ALTERAR PLANO
                                                  </button>
                                                  <button 
                                                      onClick={async () => {
                                                          if (await confirm({ title: 'Remover Acesso de Empresa', message: `Deseja remover o acesso de Empresa de ${u.name}? Ele voltará a ser um cliente comum.` })) {
                                                              try {
                                                                  const { updateUser } = await import('../services/dataService');
                                                                  await updateUser({ ...u, role: UserRole.CUSTOMER, plan: '' });
                                                                  notify('success', `${u.name} agora é um Cliente comum.`);
                                                                  refreshData();
                                                              } catch (err: any) {
                                                                  console.error(err);
                                                                  notify('error', 'Erro ao atualizar usuário: ' + (err.message || 'Falha na comunicação'));
                                                              }
                                                          }
                                                      }}
                                                      className="flex items-center justify-center gap-1.5 py-3 bg-red-50 text-red-500 rounded-xl font-black text-[10px] uppercase tracking-wider"
                                                  >
                                                      <UserX size={14} /> REMOVER EMPRESA
                                                  </button>
                                              </>
                                          )}
                                      </div>
                                  )}
                              </div>
                          </div>
                      ))}
                  </div>
              </div>
      </div>
      )}

      {view === 'PROFILE' && (
          <div className="bg-white p-6 md:p-12 rounded-[3rem] shadow-xl border border-slate-100 animate-in slide-in-from-bottom-6 space-y-12 relative">
              {isExpired && (
                  <div className="absolute inset-0 bg-white/80 backdrop-blur-sm z-50 rounded-[3rem] flex items-center justify-center">
                      <div className="bg-white p-8 rounded-3xl shadow-2xl text-center max-w-md border border-slate-100">
                          <Lock className="w-16 h-16 text-red-500 mx-auto mb-4" />
                          <h3 className="text-2xl font-black text-ocean-950 mb-2">Recurso Bloqueado</h3>
                          <p className="text-slate-500 mb-6">Sua assinatura está expirada. Renove para editar sua empresa e galeria.</p>
                          <button onClick={() => setView('MY_PLAN')} className="bg-ocean-600 text-white px-8 py-4 rounded-2xl font-black w-full">RENOVAR AGORA</button>
                      </div>
                  </div>
              )}
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <button onClick={() => setView(currentUser.role === UserRole.SUPER_ADMIN ? 'BUSINESSES' : 'HOME')} className="flex items-center gap-2 text-ocean-600 font-black text-xs uppercase">
                    <ChevronLeft size={16} /> Voltar
                  </button>
              </div>

              <form id="profile-form" onSubmit={handleUpdateProfile} className="space-y-12">
                  {editBusiness.status === 'PENDING' && (
                      <div className="bg-amber-50 border border-amber-200 p-6 rounded-3xl mb-8 flex items-start gap-4">
                          <ShieldAlert className="text-amber-600 shrink-0" size={24} />
                          <div>
                              <h4 className="text-amber-900 font-black text-sm uppercase tracking-tight">Empresa em Análise</h4>
                              <p className="text-amber-800/70 text-xs font-medium leading-relaxed">
                                  Sua empresa está sendo analisada por nossa equipe. Ela ficará visível no guia assim que for aprovada. 
                                  Você ainda pode editar as informações abaixo.
                              </p>
                          </div>
                      </div>
                  )}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
                      {/* COLUNA ESQUERDA: VISUAL */}
                      <div className="lg:col-span-1 space-y-8">
                          <ImageUpload 
                            label="Imagem de Capa (Ideal: 1200x600px)" 
                            currentImage={editBusiness.coverImage} 
                            onImageSelect={img => setEditBusiness({...editBusiness, coverImage: img})} 
                          />

                          <div className="space-y-4">
                              <div className="flex justify-between items-center bg-slate-50 p-2 rounded-xl border border-slate-100">
                                  <div>
                                      <label className="block text-xs font-black text-slate-800 uppercase tracking-widest pl-2">Galeria de Fotos</label>
                                      <span className="text-[10px] font-bold text-slate-500 pl-2">
                                          {(editBusiness.gallery || []).length} fotos adicionadas
                                      </span>
                                  </div>
                                  <div className="flex gap-2">
                                      <button 
                                          type="button"
                                          onClick={() => setShowGalleryLinkInput(false)}
                                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${!showGalleryLinkInput ? 'bg-white shadow text-ocean-600' : 'text-slate-400 hover:text-slate-600'}`}
                                      >
                                          Upload
                                      </button>
                                      <button 
                                          type="button"
                                          onClick={() => setShowGalleryLinkInput(true)}
                                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${showGalleryLinkInput ? 'bg-white shadow text-ocean-600' : 'text-slate-400 hover:text-slate-600'}`}
                                      >
                                          Usar Links
                                      </button>
                                  </div>
                              </div>
                              
                              {!showGalleryLinkInput ? (
                                  <ImageUpload 
                                      allowMultiple={true}
                                      label="Adicionar Fotos Localmente"
                                      onBatchSelect={(images) => {
                                          setEditBusiness(prev => ({
                                              ...prev,
                                              gallery: [...(prev.gallery || []), ...images]
                                          }));
                                      }}
                                  />
                              ) : (
                                  <textarea 
                                      className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 text-xs font-mono font-bold text-ocean-900 focus:ring-2 focus:ring-ocean-500 outline-none transition-all resize-none"
                                      rows={4}
                                      placeholder="Cole aqui os links das imagens da galeria (um por linha)..."
                                      value={(editBusiness.gallery || []).join('\n')}
                                      onChange={e => {
                                          const links = e.target.value.split('\n').filter(link => link.trim() !== '');
                                          setEditBusiness({...editBusiness, gallery: links});
                                      }}
                                  />
                              )}

                              <div className="grid grid-cols-3 gap-3">
                                  {(editBusiness.gallery || []).map((img, idx) => (
                                      <div key={idx} className="relative aspect-square rounded-xl overflow-hidden group shadow-sm border border-slate-100 bg-slate-50">
                                          <img 
                                              src={img} 
                                              alt={`Galeria ${idx+1}`} 
                                              className="w-full h-full object-cover transition-transform group-hover:scale-110" 
                                              onError={(e) => {
                                                  (e.target as HTMLImageElement).src = 'https://placehold.co/400x400?text=Link+Inválido';
                                              }}
                                          />
                                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                              <button 
                                                  type="button"
                                                  onClick={() => {
                                                      const newGallery = [...(editBusiness.gallery || [])];
                                                      newGallery.splice(idx, 1);
                                                      setEditBusiness({...editBusiness, gallery: newGallery});
                                                  }}
                                                  className="bg-red-500 text-white p-2 rounded-full shadow-lg hover:scale-110 transition-transform"
                                              >
                                                  <Trash2 size={14} />
                                              </button>
                                          </div>
                                          <div className="absolute bottom-1 left-1 bg-black/60 text-white text-[8px] px-1.5 py-0.5 rounded-md font-bold">
                                              #{idx + 1}
                                          </div>
                                      </div>
                                  ))}
                                  <div className="aspect-square rounded-xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center gap-2 bg-slate-50/50">
                                      <ImageIcon size={20} className="text-slate-300" />
                                      <span className="text-[8px] font-black text-slate-400 uppercase text-center px-2">Preview Automático</span>
                                  </div>
                              </div>
                              
                              <div className="bg-ocean-50 p-4 rounded-2xl border border-ocean-100">
                                  <p className="text-[10px] text-ocean-700 font-bold leading-relaxed flex items-center gap-2">
                                      <Zap size={14} /> DICA: Cada link colado acima vira uma miniatura instantânea. Use fotos reais para aumentar as vendas!
                                  </p>
                              </div>
                          </div>
                      </div>

                      {/* COLUNA CENTRAL: INFO BÁSICA & CONTATO */}
                      <div className="lg:col-span-2 space-y-10">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <div className="col-span-full">
                                  <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Nome da Empresa</label>
                                  <input required className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-lg focus:ring-2 focus:ring-ocean-500 outline-none transition-all" value={editBusiness.name} onChange={e => setEditBusiness({...editBusiness, name: e.target.value})} />
                              </div>

                              <div>
                                  <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Categoria Principal</label>
                                  <select 
                                    className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none"
                                    value={editBusiness.category}
                                    onChange={e => setEditBusiness({...editBusiness, category: e.target.value})}
                                  >
                                      {categories.map(cat => <option key={cat.id} value={cat.name}>{cat.name}</option>)}
                                  </select>
                              </div>

                              <div className="space-y-2">
                                  <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Subcategoria (Opcional)</label>
                                  <div className="flex gap-2">
                                      <select 
                                        className="flex-1 bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none"
                                        value={editBusiness.subcategory}
                                        onChange={e => setEditBusiness({...editBusiness, subcategory: e.target.value})}
                                        disabled={!editBusiness.category || !categories.find(c => c.name.toLowerCase() === editBusiness.category.toLowerCase())?.subcategories?.length}
                                      >
                                          <option value="">Selecione</option>
                                          {categories.find(c => c.name.toLowerCase() === editBusiness.category.toLowerCase())?.subcategories?.map((sub: any) => (
                                              <option key={sub.id || sub.name} value={sub.name || sub}>{sub.name || sub}</option>
                                          ))}
                                      </select>
                                      {currentUser.role === UserRole.SUPER_ADMIN && (
                                          <input 
                                              type="text"
                                              placeholder="Nova..."
                                              className="w-24 bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-[10px] outline-none focus:ring-2 focus:ring-ocean-500"
                                              onKeyDown={async (e) => {
                                                  if (e.key === 'Enter') {
                                                      const val = (e.target as HTMLInputElement).value;
                                                      if (val && editBusiness.category) {
                                                          await ensureSubcategory(editBusiness.category, val);
                                                          setEditBusiness({...editBusiness, subcategory: val});
                                                          (e.target as HTMLInputElement).value = '';
                                                          const updatedCats = await getCategories();
                                                          setCategories(updatedCats);
                                                      }
                                                  }
                                              }}
                                          />
                                      )}
                                  </div>
                              </div>

                              <div className="col-span-full">
                                  <div className="flex justify-between items-center mb-2">
                                      <label className="block text-xs font-black text-slate-400 uppercase tracking-widest">Descrição / História</label>
                                      <span className={`text-[10px] font-black ${(editBusiness.description?.length || 0) < 1200 ? 'text-amber-500' : 'text-green-500'}`}>
                                          {editBusiness.description?.length || 0} / 1200+ (Mínimo p/ SEO)
                                      </span>
                                  </div>
                                  <textarea 
                                      className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 leading-relaxed text-sm outline-none focus:ring-2 focus:ring-ocean-500" 
                                      rows={6} 
                                      placeholder="Conte a história do local, use palavras-chave, detalhes para o turista..." 
                                      value={editBusiness.description} 
                                      onChange={e => setEditBusiness({...editBusiness, description: e.target.value})} 
                                  />
                                  <p className="text-[10px] text-slate-400 italic mt-1">Dica: Textos longos e com personalidade atraem mais visualizações e melhoram o ranking.</p>
                              </div>
                          </div>

                              <div className="pt-8 border-t border-slate-100">
                                  <div className="flex justify-between items-center mb-6">
                                      <h3 className="font-black text-ocean-950 text-sm flex items-center gap-2">
                                        <Phone size={18} className="text-ocean-600" /> Contato & Redes Sociais
                                      </h3>
                                      <div className="bg-rose-50 text-rose-700 text-[10px] font-bold px-3 py-1 rounded-full border border-rose-100 flex items-center gap-2">
                                          <ShieldAlert size={12} /> PROIBIDO INVENTAR LINKS! Deixe em branco se não encontrar.
                                      </div>
                                  </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                  <div>
                                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Telefone Fixo</label>
                                      <input className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 text-sm font-bold" placeholder="(21) 0000-0000" value={editBusiness.phone} onChange={e => setEditBusiness({...editBusiness, phone: e.target.value})} />
                                  </div>
                                  <div>
                                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">WhatsApp (Link Direto)</label>
                                      <div className="relative">
                                          <MessageCircle size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-green-500" />
                                          <input className="w-full bg-slate-50 pl-12 pr-4 py-4 rounded-xl border border-slate-100 text-sm font-bold" placeholder="21999999999" value={editBusiness.whatsapp} onChange={e => setEditBusiness({...editBusiness, whatsapp: e.target.value})} />
                                      </div>
                                  </div>
                                  <div>
                                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Instagram (Usuário)</label>
                                      <div className="relative">
                                          <Instagram size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-pink-500" />
                                          <input className="w-full bg-slate-50 pl-12 pr-4 py-4 rounded-xl border border-slate-100 text-sm font-bold" placeholder="@suaempresa" value={editBusiness.instagram} onChange={e => setEditBusiness({...editBusiness, instagram: e.target.value})} />
                                      </div>
                                  </div>
                                  <div>
                                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Site Oficial</label>
                                      <div className="relative">
                                          <Globe size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ocean-500" />
                                          <input className="w-full bg-slate-50 pl-12 pr-4 py-4 rounded-xl border border-slate-100 text-sm font-bold" placeholder="https://seusite.com.br" value={editBusiness.website} onChange={e => setEditBusiness({...editBusiness, website: e.target.value})} />
                                      </div>
                                  </div>
                                  <div>
                                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Link de Delivery (iFood, etc)</label>
                                      <div className="relative">
                                          <ShoppingCart size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-red-500" />
                                          <input className="w-full bg-slate-50 pl-12 pr-4 py-4 rounded-xl border border-slate-100 text-sm font-bold" placeholder="Link do cardápio/delivery" value={editBusiness.deliveryUrl} onChange={e => setEditBusiness({...editBusiness, deliveryUrl: e.target.value})} />
                                      </div>
                                  </div>
                                  <div>
                                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Link de Reserva</label>
                                      <div className="relative">
                                          <CalendarDays size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-orange-500" />
                                          <input className="w-full bg-slate-50 pl-12 pr-4 py-4 rounded-xl border border-slate-100 text-sm font-bold" placeholder="Link para agendamento" value={editBusiness.bookingUrl} onChange={e => setEditBusiness({...editBusiness, bookingUrl: e.target.value})} />
                                      </div>
                                  </div>
                              </div>
                          </div>

                          <div className="pt-8 border-t border-slate-100">
                              <h3 className="font-black text-ocean-950 text-sm flex items-center gap-2 mb-6">
                                <MapPin size={18} className="text-ocean-600" /> Localização & GPS
                              </h3>
                              <div className="space-y-4">
                                  <div>
                                    <LocationPicker 
                                        initialLat={editBusiness.lat} 
                                        initialLng={editBusiness.lng} 
                                        addressHint={editBusiness.address}
                                        onLocationSelect={(lat, lng, source) => setEditBusiness({...editBusiness, lat, lng, locationApprox: false, ...(source ? { locationSource: source, locationSetAt: new Date().toISOString() } : {})})} 
                                    />
                                    <PinStatus lat={editBusiness.lat} lng={editBusiness.lng} approx={editBusiness.locationApprox} />
                                  </div>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                      <select 
                                          required
                                          className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none"
                                          value={editBusiness.cityId || ''}
                                          onChange={e => setEditBusiness({...editBusiness, cityId: e.target.value, neighborhoodId: ''})}
                                      >
                                          <option value="">Selecione a Cidade</option>
                                          {cities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                      </select>
                                      <select 
                                          required
                                          className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none"
                                          value={editBusiness.neighborhoodId || ''}
                                          onChange={e => setEditBusiness({...editBusiness, neighborhoodId: e.target.value})}
                                          disabled={!editBusiness.cityId}
                                      >
                                          <option value="">Selecione o Bairro</option>
                                          {neighborhoods.filter(n => n.cityId === editBusiness.cityId).map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
                                      </select>
                                  </div>
                                  <input 
                                    required 
                                    className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm" 
                                    placeholder="Endereço Completo (Rua, Número, Bairro, Cidade)" 
                                    value={editBusiness.address} 
                                    onChange={e => setEditBusiness({...editBusiness, address: e.target.value})} 
                                  />
                              </div>
                          </div>

                          <div className="pt-8 border-t border-slate-100">
                              <div className="flex justify-between items-center mb-6">
                                  <h3 className="font-black text-ocean-950 text-sm flex items-center gap-2">
                                    <Clock size={18} className="text-ocean-600" /> Horário de Funcionamento
                                  </h3>
                                  <div className="bg-amber-50 text-amber-700 text-[10px] font-bold px-3 py-1 rounded-full border border-amber-100 flex items-center gap-2">
                                      <Zap size={12} /> BOM SENSO: Se for Praia, Mirante ou Local Público, deixe Aberto!
                                  </div>
                              </div>
                              <BusinessHoursEditor 
                                hours={editBusiness.openingHours || {}} 
                                onChange={newHours => setEditBusiness({ ...editBusiness, openingHours: newHours })} 
                              />
                          </div>

                          <div className="pt-8 border-t border-slate-100">
                              <h3 className="font-black text-ocean-950 text-sm flex items-center gap-2 mb-6">
                                <Check size={18} className="text-ocean-600" /> Comodidades & Diferenciais
                              </h3>
                              <div className="space-y-5">
                                  <AmenityPicker
                                    category={editBusiness.category}
                                    subcategory={editBusiness.subcategory}
                                    name={editBusiness.name}
                                    defs={amenitiesList}
                                    selected={editBusiness.amenities || []}
                                    onChange={next => setEditBusiness({ ...editBusiness, amenities: next })}
                                  />
                                  <div className="flex gap-2 items-center p-2 bg-slate-50 border border-slate-100 rounded-2xl">
                                      <input 
                                          className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold outline-none"
                                          placeholder="Nova comodidade (Enter para adicionar)..."
                                          onKeyDown={async (e) => {
                                              if (e.key === 'Enter') {
                                                  e.preventDefault();
                                                  const val = e.currentTarget.value.trim();
                                                  if (val) {
                                                      const newId = await saveAmenity(val);
                                                      const newList = await getAmenities();
                                                      setAmenitiesList(newList);
                                                      const current = [...(editBusiness.amenities || [])];
                                                      if (!current.includes(newId)) {
                                                          setEditBusiness({...editBusiness, amenities: [...current, newId]});
                                                      }
                                                      e.currentTarget.value = '';
                                                  }
                                              }
                                          }}
                                      />
                                  </div>
                              </div>
                          </div>

                          <div className="pt-8 border-t border-slate-100 flex justify-end">
                              <button 
                                type="button" 
                                onClick={handleUpdateProfile} 
                                disabled={isSaving} 
                                className="w-full md:w-auto bg-green-600 text-white px-12 py-5 rounded-2xl font-black shadow-lg flex items-center justify-center gap-2 hover:bg-green-700 transition-all text-lg"
                              >
                                  {isSaving ? <Loader2 className="animate-spin" size={24}/> : <Save size={24} />} SALVAR CONFIGURAÇÕES
                              </button>
                          </div>
                      </div>
                  </div>
              </form>
          </div>
      )}

      {view === 'MENU' && menuNudge && (
          <div data-testid="menu-nudge" role="dialog" aria-modal="true" className="fixed inset-0 z-[70] bg-black/50 flex items-center justify-center p-4">
              <div className="bg-white rounded-[2rem] max-w-md w-full p-8 space-y-4 shadow-2xl">
                  <h3 className="text-2xl font-black text-ocean-950">Cadastre pelo menos 15 pratos 🍽️</h3>
                  <p className="text-sm text-slate-600">O Lagos GO vai lançar uma vitrine de pratos, com foto e preço, para turistas e moradores escolherem o que comer. Quem já estiver com o cardápio completo entra primeiro.</p>
                  <ul className="text-sm text-slate-700 space-y-1 list-disc pl-5">
                      <li>Pelo menos 15 itens</li>
                      <li>Uma foto boa de cada prato</li>
                      <li>Descrição curta (ingredientes, tamanho)</li>
                      <li>Preço de cada item</li>
                  </ul>
                  <p className="text-xs text-slate-500">Seu cardápio já aparece na sua página e recebe pedidos no WhatsApp, sem comissão.</p>
                  <button type="button" onClick={() => { try { localStorage.setItem(NUDGE_KEY, '1'); } catch { /* ok */ } setMenuNudge(false); }} className="w-full bg-ocean-600 text-white py-3 rounded-2xl font-black">ENTENDI, VOU CADASTRAR</button>
              </div>
          </div>
      )}
      {view === 'MENU' && (
          <div className="bg-white p-6 md:p-12 rounded-[3rem] shadow-xl border border-slate-100 animate-in slide-in-from-bottom-6 space-y-8 relative">
              {isExpired && (
                  <div className="absolute inset-0 bg-white/80 backdrop-blur-sm z-50 rounded-[3rem] flex items-center justify-center">
                      <div className="bg-white p-8 rounded-3xl shadow-2xl text-center max-w-md border border-slate-100">
                          <Lock className="w-16 h-16 text-red-500 mx-auto mb-4" />
                          <h3 className="text-2xl font-black text-ocean-950 mb-2">Recurso Bloqueado</h3>
                          <p className="text-slate-500 mb-6">Sua assinatura está expirada. Renove para gerenciar seu cardápio.</p>
                          <button onClick={() => setView('MY_PLAN')} className="bg-ocean-600 text-white px-8 py-4 rounded-2xl font-black w-full">RENOVAR AGORA</button>
                      </div>
                  </div>
              )}
              <div className="flex justify-between items-center">
                  <button onClick={() => setView('HOME')} className="flex items-center gap-2 text-ocean-600 font-black text-xs uppercase">
                    <ChevronLeft size={16} /> Voltar
                  </button>
                  <button onClick={handleUpdateProfile} disabled={isSaving} className="bg-ocean-600 text-white px-8 py-4 rounded-2xl font-black flex items-center gap-2">
                      {isSaving ? <Loader2 className="animate-spin" size={18}/> : <Save size={18} />} SALVAR CARDÁPIO
                  </button>
              </div>

              <div className="space-y-10">
                  <div className="flex justify-between items-center">
                    <h2 className="text-3xl font-black text-ocean-950">Gestão de {editBusiness.orderMode === 'services' ? 'Serviços' : 'Cardápio'}</h2>
                    <button onClick={handleAddMenuSection} className="bg-slate-100 text-slate-700 px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2">
                        <Plus size={16} /> NOVA SEÇÃO
                    </button>
                  </div>

                  {editBusiness.orderMode !== 'services' && (() => {
                      const mp = menuProgress(editBusiness.menu);
                      const heavy = menuBytes(editBusiness.menu) > MENU_BYTES_WARN;
                      return (
                          <div data-testid="menu-progress" className="bg-amber-50 border border-amber-200 p-6 rounded-[2rem] space-y-3">
                              <div className="flex items-center justify-between gap-3">
                                  <h3 className="font-black text-ocean-950">{mp.done ? 'Cardápio completo! 🎉' : `Complete seu cardápio: ${mp.complete} de ${mp.goal} itens`}</h3>
                                  <span className="text-xs font-black text-amber-700">{mp.pct}%</span>
                              </div>
                              <div className="h-2 bg-white rounded-full overflow-hidden"><div className="h-full bg-amber-500 transition-all" style={{ width: `${mp.pct}%` }} /></div>
                              <p className="text-xs text-slate-600">
                                  {mp.done
                                      ? 'Seu cardápio está pronto para entrar na vitrine de pratos do Lagos GO quando ela for lançada.'
                                      : `Faltam ${mp.missingItems} itens com foto, preço e descrição (pelo menos 10 letras). Em breve o Lagos GO terá uma vitrine de pratos, e quem já estiver com o cardápio completo entra primeiro.`}
                              </p>
                              <p className="text-[11px] text-slate-500">{mp.total} itens cadastrados · {mp.withPhoto} com foto · {mp.withDescription} com descrição</p>
                              {heavy && <p className="text-[11px] font-bold text-red-600">O cardápio está ficando pesado. Use fotos simples e evite repetir imagens.</p>}
                          </div>
                      );
                  })()}

                  <div className="bg-ocean-50 border border-ocean-100 p-6 rounded-[2rem] space-y-4" data-testid="orders-settings">
                      <div>
                          <h3 className="font-black text-ocean-950">Pedidos pelo WhatsApp</h3>
                          <p className="text-xs text-slate-500">O cliente monta o pedido no seu perfil e a mensagem pronta chega no seu WhatsApp. Sem pagamento e sem comissão.</p>
                      </div>
                      <div className="grid md:grid-cols-2 gap-4">
                          <label className="space-y-1 block">
                              <span className="text-[10px] font-black uppercase text-slate-500">O que você cadastra aqui</span>
                              <select data-testid="order-mode" className="w-full bg-white border border-slate-200 rounded-xl p-3 text-sm font-bold"
                                  value={editBusiness.orderMode || 'menu'}
                                  onChange={e => setEditBusiness({ ...editBusiness, orderMode: e.target.value as 'menu' | 'services' })}>
                                  <option value="menu">Cardápio (comidas, bebidas, produtos)</option>
                                  <option value="services">Serviços (passeios, diárias, atendimentos)</option>
                              </select>
                          </label>
                          <label className="space-y-1 block">
                              <span className="text-[10px] font-black uppercase text-slate-500">WhatsApp que recebe os pedidos</span>
                              <input data-testid="order-whatsapp" className="w-full bg-white border border-slate-200 rounded-xl p-3 text-sm font-bold" placeholder="(22) 99999-9999"
                                  value={editBusiness.orderWhatsapp ?? ''}
                                  onChange={e => setEditBusiness({ ...editBusiness, orderWhatsapp: e.target.value })} />
                              <span className="text-[10px] text-slate-400">Vazio = usa o WhatsApp do seu perfil.</span>
                          </label>
                      </div>
                      {canOrder(activePlan) || currentUser.role === UserRole.SUPER_ADMIN ? (<>
                          <label className="flex items-center gap-3 cursor-pointer">
                              <input data-testid="orders-enabled" type="checkbox" className="w-5 h-5 rounded text-ocean-600"
                                  checked={editBusiness.ordersEnabled === true}
                                  onChange={e => setEditBusiness({ ...editBusiness, ordersEnabled: e.target.checked })} />
                              <span className="text-sm font-bold text-ocean-950">Receber pedidos pelo app</span>
                          </label>
                          {(chatAllowed(editBusiness, activePlan) || currentUser.role === UserRole.SUPER_ADMIN) && editBusiness.ordersEnabled === true && (
                              <label className="space-y-1 block">
                                  <span className="text-[10px] font-black uppercase text-slate-500">Como o cliente envia o pedido</span>
                                  <select data-testid="order-channels" className="w-full bg-white border border-slate-200 rounded-xl p-3 text-sm font-bold"
                                      value={editBusiness.orderChannels || 'whatsapp'}
                                      onChange={e => setEditBusiness({ ...editBusiness, orderChannels: e.target.value as 'whatsapp' | 'chat' | 'both' })}>
                                      <option value="whatsapp">Só pelo WhatsApp</option>
                                      <option value="both">WhatsApp ou chat do Lagos GO (o cliente escolhe)</option>
                                      <option value="chat">Só pelo chat do Lagos GO</option>
                                  </select>
                                  {currentUser.role === UserRole.SUPER_ADMIN && (
                                      <span className="block pt-2">
                                          <span className="text-[10px] font-black uppercase text-slate-500">Chat (controle do admin)</span>
                                          <select data-testid="chat-access" className="w-full bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm font-bold"
                                              value={editBusiness.chatAccess || 'plan'}
                                              onChange={e => setEditBusiness({ ...editBusiness, chatAccess: e.target.value as 'plan' | 'allow' | 'deny' })}>
                                              <option value="plan">Seguir o plano da empresa</option>
                                              <option value="allow">Liberar o chat (mesmo sem o plano)</option>
                                              <option value="deny">Bloquear o chat (mesmo com o plano)</option>
                                          </select>
                                      </span>
                                  )}
                                  <span className="text-[10px] text-slate-400">No chat, o cliente vê um aviso de que a tratativa é de responsabilidade da empresa. Você responde em "Conversas" e recebe aviso por e-mail.</span>
                              </label>
                          )}
                      </>) : (
                          <div data-testid="orders-locked" className="bg-white border border-amber-200 rounded-xl p-4 text-xs text-amber-800 font-bold flex items-center justify-between gap-3">
                              <span>Pedidos por WhatsApp estão nos planos Pro e Premium. Seu cardápio continua visível para os clientes.</span>
                              <button type="button" onClick={() => setView('MY_PLAN')} className="bg-amber-500 text-white px-3 py-2 rounded-lg whitespace-nowrap">VER PLANOS</button>
                          </div>
                      )}
                  </div>

                  {editBusiness.menu?.map((section, sIdx) => (
                      <div key={sIdx} className="space-y-4 bg-slate-50 p-6 rounded-[2rem] border border-slate-100">
                          <div className="flex justify-between items-center">
                              <input 
                                className="bg-transparent text-xl font-black text-ocean-950 focus:outline-none border-b-2 border-transparent focus:border-ocean-300 w-full"
                                value={section.title}
                                onChange={e => {
                                    const newMenu = [...(editBusiness.menu || [])];
                                    newMenu[sIdx].title = e.target.value;
                                    setEditBusiness({ ...editBusiness, menu: newMenu });
                                }}
                              />
                              <button onClick={() => handleAddMenuItem(sIdx)} className="bg-ocean-100 text-ocean-600 p-2 rounded-lg ml-4" aria-label="Adicionar item">
                                  <Plus size={20} />
                              </button>
                              <button onClick={() => { const m = [...(editBusiness.menu || [])]; m.splice(sIdx, 1); setEditBusiness({ ...editBusiness, menu: m }); }} className="text-red-300 hover:text-red-500 p-2 ml-1" aria-label="Remover seção">
                                  <Trash2 size={18} />
                              </button>
                          </div>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {section.items.map((item, iIdx) => (
                                  <div key={item.id} className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex gap-4">
                                      <div className="flex-1 space-y-2">
                                          <div className="flex justify-between">
                                            <input 
                                                className="font-bold text-sm text-ocean-950 bg-transparent focus:outline-none w-full"
                                                value={item.name}
                                                onChange={e => {
                                                    const newMenu = [...(editBusiness.menu || [])];
                                                    newMenu[sIdx].items[iIdx].name = e.target.value;
                                                    setEditBusiness({ ...editBusiness, menu: newMenu });
                                                }}
                                            />
                                            <input 
                                                type="number" min={0} step="0.01"
                                                className="font-black text-green-600 bg-transparent focus:outline-none text-right w-24"
                                                value={item.price}
                                                onChange={e => {
                                                    const newMenu = [...(editBusiness.menu || [])];
                                                    newMenu[sIdx].items[iIdx].price = Number(e.target.value);
                                                    setEditBusiness({ ...editBusiness, menu: newMenu });
                                                }}
                                            />
                                          </div>
                                          <input 
                                            className="text-xs text-slate-400 bg-transparent focus:outline-none w-full"
                                            placeholder="Descrição curta..."
                                            value={item.description}
                                            onChange={e => {
                                                const newMenu = [...(editBusiness.menu || [])];
                                                newMenu[sIdx].items[iIdx].description = e.target.value;
                                                setEditBusiness({ ...editBusiness, menu: newMenu });
                                            }}
                                          />
                                      </div>
                                      <div className="w-24 shrink-0" data-testid="item-photo">
                                          <ImageUpload label="" maxWidth={360} className="w-24" currentImage={item.imageUrl}
                                              onImageSelect={(img: string) => {
                                                  const newMenu = [...(editBusiness.menu || [])];
                                                  newMenu[sIdx].items[iIdx].imageUrl = img || undefined;
                                                  setEditBusiness({ ...editBusiness, menu: newMenu });
                                              }} />
                                      </div>
                                      <div className="flex flex-col items-end justify-between">
                                          <button onClick={() => handleDeleteMenuItem(sIdx, iIdx)} className="text-red-300 hover:text-red-500" aria-label="Remover item">
                                              <Trash2 size={16} />
                                          </button>
                                          <label className="flex items-center gap-1 text-[10px] font-black uppercase text-slate-400 cursor-pointer">
                                              <input type="checkbox" checked={item.available !== false} data-testid="item-available"
                                                  onChange={e => {
                                                      const newMenu = [...(editBusiness.menu || [])];
                                                      newMenu[sIdx].items[iIdx].available = e.target.checked;
                                                      setEditBusiness({ ...editBusiness, menu: newMenu });
                                                  }} />
                                              Disponível
                                          </label>
                                      </div>
                                  </div>
                              ))}
                          </div>
                      </div>
                  ))}
              </div>
          </div>
      )}

      {view === 'CREATE_COUPON' && (
          <div className="bg-white p-6 md:p-12 rounded-[3rem] shadow-xl border border-slate-100 animate-in slide-in-from-bottom-6 space-y-10 relative">
              {isExpired && (
                  <div className="absolute inset-0 bg-white/80 backdrop-blur-sm z-50 rounded-[3rem] flex items-center justify-center">
                      <div className="bg-white p-8 rounded-3xl shadow-2xl text-center max-w-md border border-slate-100">
                          <Lock className="w-16 h-16 text-red-500 mx-auto mb-4" />
                          <h3 className="text-2xl font-black text-ocean-950 mb-2">Recurso Bloqueado</h3>
                          <p className="text-slate-500 mb-6">Sua assinatura está expirada. Renove para criar novos cupons.</p>
                          <button onClick={() => setView('MY_PLAN')} className="bg-ocean-600 text-white px-8 py-4 rounded-2xl font-black w-full">RENOVAR AGORA</button></div></div>)}<div className="flex justify-between items-center">
                  <button onClick={() => setView(editingCouponId ? 'COUPONS' : 'HOME')} className="flex items-center gap-2 text-ocean-600 font-black text-xs uppercase">
                    <ChevronLeft size={16} /> Voltar ao Painel
                  </button>
                  <h2 className="text-3xl font-black text-ocean-950 hidden md:block">{editingCouponId ? 'Editar Oferta' : 'Lançar Nova Oferta'}</h2>
              </div>

              <form onSubmit={async (e) => { 
                  e.preventDefault(); 
                  const orig = Number(newCoupon.originalPrice), disc = Number(newCoupon.discountedPrice);
                  if (!(orig > 0) || !(disc >= 0) || disc >= orig) {
                      notify('warning', "O preço com desconto precisa ser menor que o preço normal. É essa diferença que o cliente vê como economia.");
                      return;
                  }
                  if (!newCoupon.imageUrl) {
                      notify('warning', "Por favor, adicione uma imagem para a oferta.");
                      return;
                  }
                  setIsSaving(true); 
                  const isEdit = !!editingCouponId;
                  const couponId = isEdit ? editingCouponId : `c_${Date.now()}`;
                  const couponCode = isEdit ? (newCoupon.code || `CR-${Math.random().toString(36).substring(2, 8).toUpperCase()}`) : `CR-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
                  const status = currentUser.role === UserRole.SUPER_ADMIN ? (newCoupon.status || 'approved') : 'pending';

                  const couponData = {
                      ...newCoupon, 
                      id: couponId, 
                      companyId: newCoupon.companyId || currentUser.id, 
                      companyName: newCoupon.companyName || renderName(),
                      companyLogo: myBusiness?.coverImage || newCoupon.companyLogo,
                      discountPercentage: Math.round(((newCoupon.originalPrice! - newCoupon.discountedPrice!) / newCoupon.originalPrice!) * 100),
                      code: couponCode,
                      active: newCoupon.active !== undefined ? newCoupon.active : true,
                      status: status
                  } as Coupon;
                  try {
                      const saved = await saveCoupon(couponData); 
                      setView(isEdit ? 'COUPONS' : 'HOME'); 
                      refreshData(); 
                      notify('success', !isEdit ? 'Cupom enviado para aprovação do administrador!'
                          : saved && saved.sentToReview ? 'Alterações enviadas para aprovação. O cupom sai do ar até o administrador aprovar de novo.'
                          : 'Cupom atualizado com sucesso!');
                  } catch (err: any) {
                      notify('error', err?.message || 'Não foi possível salvar o cupom. Tente novamente.');
                  } finally {
                      setIsSaving(false); 
                  }
              }} className="space-y-12">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                      <div className="space-y-8">
                          <div className="space-y-4">
                              <div className="flex justify-between items-center bg-slate-50 p-2 rounded-xl border border-slate-100">
                                  <div>
                                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest pl-2">Galeria da Oferta</label>
                                      <span className="text-[10px] font-bold text-slate-500 pl-2">
                                          {(newCoupon.gallery || (newCoupon.imageUrl ? [newCoupon.imageUrl] : [])).length} fotos
                                      </span>
                                  </div>
                                  <div className="flex gap-2">
                                      <button 
                                          type="button"
                                          onClick={() => setShowCouponGalleryLinkInput(false)}
                                          className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all uppercase tracking-wider ${!showCouponGalleryLinkInput ? 'bg-white shadow text-ocean-600' : 'text-slate-400 hover:text-slate-600'}`}
                                      >
                                          Upload
                                      </button>
                                      <button 
                                          type="button"
                                          onClick={() => setShowCouponGalleryLinkInput(true)}
                                          className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all uppercase tracking-wider ${showCouponGalleryLinkInput ? 'bg-white shadow text-ocean-600' : 'text-slate-400 hover:text-slate-600'}`}
                                      >
                                          Link
                                      </button>
                                  </div>
                              </div>
                              
                              {!showCouponGalleryLinkInput ? (
                                  <ImageUpload 
                                      label="Fotos da Oferta (A 1ª será a principal)" 
                                      allowMultiple={true}
                                      onBatchSelect={images => {
                                          const prevGallery = newCoupon.gallery || (newCoupon.imageUrl ? [newCoupon.imageUrl] : []);
                                          const nextGallery = [...prevGallery, ...images];
                                          setNewCoupon({...newCoupon, gallery: nextGallery, imageUrl: nextGallery[0] || ''});
                                      }} 
                                  />
                              ) : (
                                  <textarea 
                                      className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 text-xs font-mono font-bold text-ocean-900 focus:ring-2 focus:ring-ocean-500 outline-none transition-all resize-none"
                                      rows={4}
                                      placeholder="Cole os links das imagens (um por linha)..."
                                      value={(newCoupon.gallery || (newCoupon.imageUrl ? [newCoupon.imageUrl] : [])).join('\n')}
                                      onChange={e => {
                                          const links = e.target.value.split('\n').filter(link => link.trim() !== '');
                                          setNewCoupon({...newCoupon, gallery: links, imageUrl: links[0] || ''});
                                      }}
                                  />
                              )}

                              <div className="grid grid-cols-3 gap-3">
                                  {(newCoupon.gallery || (newCoupon.imageUrl ? [newCoupon.imageUrl] : [])).map((img, idx) => (
                                      <div key={idx} className="relative aspect-square rounded-xl overflow-hidden group shadow-sm border border-slate-100 bg-slate-50">
                                          <img 
                                              src={img} 
                                              alt={`Oferta ${idx+1}`} 
                                              className="w-full h-full object-cover"
                                          />
                                          <div className="absolute top-2 left-2 bg-black/60 px-2 py-0.5 rounded text-[10px] font-bold text-white">
                                              {idx === 0 ? 'Principal' : `#${idx+1}`}
                                          </div>
                                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                              <button 
                                                  type="button"
                                                  onClick={() => {
                                                      const g = (newCoupon.gallery || (newCoupon.imageUrl ? [newCoupon.imageUrl] : [])).filter((_, i) => i !== idx);
                                                      setNewCoupon({...newCoupon, gallery: g, imageUrl: g[0] || ''});
                                                  }}
                                                  className="p-1.5 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
                                              >
                                                  <Trash2 size={14} />
                                              </button>
                                              {idx > 0 && (
                                                  <button
                                                      type="button"
                                                      onClick={() => {
                                                          const g = [...(newCoupon.gallery || (newCoupon.imageUrl ? [newCoupon.imageUrl] : []))];
                                                          const temp = g[0];
                                                          g[0] = g[idx];
                                                          g[idx] = temp;
                                                          setNewCoupon({...newCoupon, gallery: g, imageUrl: g[0]});
                                                      }}
                                                      className="p-1.5 bg-ocean-500 text-white rounded-lg hover:bg-ocean-600 transition-colors"
                                                  >
                                                      <span className="text-[10px] font-bold">↑</span>
                                                  </button>
                                              )}
                                          </div>
                                      </div>
                                  ))}
                              </div>
                          </div>
                          
                          <div className="bg-slate-50 p-8 rounded-[2rem] border border-slate-100 space-y-6">
                              <h3 className="text-sm font-black text-ocean-950 uppercase tracking-widest flex items-center gap-2">
                                  <DollarSign size={18} className="text-green-600" /> Valores & Desconto
                              </h3>
                              <div className="grid grid-cols-2 gap-6">
                                  <div>
                                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Preço Original</label>
                                      <div className="relative">
                                          <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-slate-400">R$</span>
                                          <input type="number" required className="w-full bg-white pl-12 pr-4 py-4 rounded-xl border border-slate-200 font-bold" placeholder="0.00" value={newCoupon.originalPrice} onChange={e => setNewCoupon({...newCoupon, originalPrice: Number(e.target.value)})} />
                                      </div>
                                  </div>
                                  <div>
                                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Preço com Desconto</label>
                                      <div className="relative">
                                          <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-green-600">R$</span>
                                          <input type="number" required className="w-full bg-white pl-12 pr-4 py-4 rounded-xl border border-green-200 text-green-600 font-black" placeholder="0.00" value={newCoupon.discountedPrice} onChange={e => setNewCoupon({...newCoupon, discountedPrice: Number(e.target.value)})} />
                                      </div>
                                  </div>
                              </div>
                              {newCoupon.originalPrice! > 0 && newCoupon.discountedPrice! > 0 && (
                                  <div className="bg-green-100 text-green-700 p-4 rounded-xl text-center font-black text-xs uppercase tracking-widest">
                                      Economia de {Math.round(((newCoupon.originalPrice! - newCoupon.discountedPrice!) / newCoupon.originalPrice!) * 100)}% para o cliente ({formatBRL(couponSaving({ originalPrice: newCoupon.originalPrice!, discountedPrice: newCoupon.discountedPrice! }))} aparecem na carteira dele quando você confirmar o código)
                                  </div>
                              )}
                          </div>
                      </div>

                      <div className="space-y-8">
                          <div className="space-y-4">
                              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest">Informações da Oferta</label>
                              <input required className="w-full bg-slate-50 p-5 rounded-2xl border border-slate-100 font-black text-lg focus:ring-2 focus:ring-ocean-500 outline-none" placeholder="Título da Oferta (Ex: 50% de Desconto no Rodízio)" value={newCoupon.title} onChange={e => setNewCoupon({...newCoupon, title: e.target.value})} />
                              <textarea required className="w-full bg-slate-50 p-5 rounded-2xl border border-slate-100 text-sm leading-relaxed outline-none" rows={3} placeholder="Descreva o que está incluído nesta oferta..." value={newCoupon.description} onChange={e => setNewCoupon({...newCoupon, description: e.target.value})} />
                          </div>

                          <div className="space-y-4">
                              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest">Categoria do Cupom</label>
                              <select 
                                className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none focus:ring-2 focus:ring-ocean-500"
                                value={newCoupon.category || 'Gastronomia'}
                                onChange={e => setNewCoupon({...newCoupon, category: e.target.value})}
                              >
                                  {categories.map(cat => (
                                      <option key={cat.id} value={cat.name}>{cat.name}</option>
                                  ))}
                              </select>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <div>
                                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Data de Expiração</label>
                                  <input type="date" required className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm" value={newCoupon.expiryDate} onChange={e => setNewCoupon({...newCoupon, expiryDate: e.target.value})} />
                              </div>
                              <div>
                                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Limite de Resgates</label>
                                  <input type="number" className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm" value={newCoupon.maxRedemptions} onChange={e => setNewCoupon({...newCoupon, maxRedemptions: Number(e.target.value)})} />
                              </div>
                          </div>

                          <div className="space-y-4">
                              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest">Regras & Condições</label>
                              <textarea 
                                className="w-full bg-slate-50 p-5 rounded-2xl border border-slate-100 text-xs leading-relaxed outline-none" 
                                rows={4} 
                                placeholder="Uma regra por linha. Ex:&#10;Válido apenas de segunda a quinta&#10;Não cumulativo com outras promoções&#10;Necessário reserva prévia" 
                                value={newCoupon.rules?.join('\n')} 
                                onChange={e => setNewCoupon({...newCoupon, rules: e.target.value.split('\n').filter(r => r.trim() !== '')})} 
                              />
                          </div>

                          <div className="bg-ocean-50 p-6 rounded-2xl border border-ocean-100 space-y-3">
                              <h4 className="text-[10px] font-black text-ocean-700 uppercase tracking-widest flex items-center gap-2">
                                  <ShieldCheck size={14} /> Regras da Plataforma
                              </h4>
                              <ul className="text-[10px] text-ocean-600/80 font-bold space-y-2 list-disc pl-4">
                                  <li>O desconto real deve ser de no mínimo 10%.</li>
                                  <li>A imagem deve ser de alta qualidade e representar o produto real.</li>
                                  <li>O estabelecimento deve honrar o cupom durante todo o período de validade.</li>
                                  <li>Cupons abusivos ou enganosos serão removidos e a conta poderá ser suspensa.</li>
                                  <li>Todo cupom requer aprovação manual da nossa equipe antes de ficar ativo.</li>
                              </ul>
                          </div>
                      </div>
                  </div>

                  <button type="submit" disabled={isSaving} className="w-full bg-ocean-600 text-white font-black py-8 rounded-[2rem] shadow-2xl shadow-ocean-600/30 flex items-center justify-center gap-4 text-xl hover:bg-ocean-700 active:scale-[0.98] transition-all">
                      {isSaving ? <Loader2 className="animate-spin" size={28} /> : <CheckCircle2 size={28} />} PUBLICAR OFERTA EM LAGOS
                  </button>
              </form>
          </div>
      )}

      {view === 'CATEGORIES' && (
        <div className="bg-white p-6 md:p-12 rounded-[3rem] shadow-xl border border-slate-100 animate-in slide-in-from-bottom-6 space-y-8">
            <div className="flex justify-between items-center">
                <h2 className="text-3xl font-black text-ocean-950">Gerenciar Subcategorias</h2>
                <button onClick={() => setView('HOME')} className="flex items-center gap-2 text-ocean-600 font-black text-xs uppercase">
                    <ChevronLeft size={16} /> Voltar
                </button>
            </div>

            <div className="space-y-6">
                {categories.map(category => (
                    <div key={category.id} className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                        <h3 className="font-bold text-ocean-900 mb-4">{category.name}</h3>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                            {(category.subcategories || []).map((sub: any) => (
                                <div key={sub.id || sub} className="flex items-center justify-between bg-white p-2 rounded-lg text-xs font-bold text-slate-600 border">
                                    <span>{sub.name || sub}</span>
                                    <button onClick={() => handleDeleteSubcategory(category.id, sub.id || sub)} className="text-red-400 hover:text-red-600 p-1">
                                        <X size={14} />
                                    </button>
                                </div>
                            ))}
                        </div>
                        <div className="flex gap-2">
                            <input 
                                className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold outline-none"
                                placeholder="Nova subcategoria..."
                                value={newSubcategory[category.id] || ''}
                                onChange={e => setNewSubcategory({ ...newSubcategory, [category.id]: e.target.value })}
                            />
                            <button onClick={() => handleAddSubcategory(category.id)} className="bg-ocean-500 text-white px-4 py-2 rounded-lg text-xs font-black">
                                Adicionar
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
      )}

      {view === 'BUSINESSES' && (
        <div className="bg-white p-6 md:p-12 rounded-[3rem] shadow-xl border border-slate-100 animate-in slide-in-from-bottom-6 space-y-8">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
                <h2 className="text-3xl font-black text-ocean-950">Gestão de Empresas</h2>
                <button 
                    onClick={() => setView('CREATE_PLACE')}
                    className="bg-gold-500 text-white px-4 py-2 rounded-xl font-black text-[10px] uppercase shadow-lg shadow-gold-500/20 hover:bg-gold-600 transition-all flex items-center gap-2"
                >
                    <Plus size={16} /> CADASTRAR LUGAR
                </button>
            </div>
            <button onClick={() => setView('HOME')} className="flex items-center gap-2 text-ocean-600 font-black text-xs uppercase">
                <ChevronLeft size={16} /> Voltar
            </button>
          </div>

          {(() => { const np = allBusinesses.filter(b => pinState(b) === 'none').length; const ap = allBusinesses.filter(b => pinState(b) === 'approx').length; return (np + ap) > 0 ? (
            <div data-testid="pins-alert" className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-900 space-y-2">
              <p className="font-black">📍 {np} lugares sem pino · {ap} com pino aproximado</p>
              <p className="text-xs">Sem pino o lugar não entra no "perto de mim" nem na Rota. Como resolver: filtre por "Sem pino", abra o lugar (Editar), em "Localização & GPS" busque o endereço ou toque no mapa em cima do local exato e salve. O selo verde "Pino registrado" confirma. No card "Pinos de localização" (Guias e importações) tem o link do Google Maps de cada um.</p>
              <div className="flex gap-2">
                <button onClick={() => setBizFilter({ ...EMPTY_BIZ_FILTER, kind: 'needinfo' })} className="px-3 py-1.5 rounded-full bg-amber-800 text-white text-xs font-bold">Ver tudo que falta ({allBusinesses.filter(b => pinState(b) !== 'ok' || hasFewAmenities(b)).length})</button>
                <button onClick={() => setBizFilter({ ...EMPTY_BIZ_FILTER, kind: 'nopin' })} className="px-3 py-1.5 rounded-full bg-amber-600 text-white text-xs font-bold">Ver sem pino</button>
                <button onClick={() => setBizFilter({ ...EMPTY_BIZ_FILTER, kind: 'pinapprox' })} className="px-3 py-1.5 rounded-full bg-white border border-amber-300 text-amber-800 text-xs font-bold">Ver aproximados</button>
                <button onClick={() => setBizFilter({ ...EMPTY_BIZ_FILTER, kind: 'fewamen' })} className="px-3 py-1.5 rounded-full bg-white border border-amber-300 text-amber-800 text-xs font-bold">Ver poucas comodidades ({allBusinesses.filter(hasFewAmenities).length})</button>
              </div>
            </div>
          ) : null; })()}

          <AdminFilterBar
            testId="filters-businesses"
            search={bizFilter.q}
            onSearch={q => setBizFilter({ ...bizFilter, q })}
            placeholder="Buscar empresa, categoria ou telefone…"
            shown={filteredBusinesses.length}
            total={allBusinesses.length}
            onClear={() => setBizFilter(EMPTY_BIZ_FILTER)}
            selects={[
              { key: 'kind', label: 'Tipo', value: bizFilter.kind, onChange: kind => setBizFilter({ ...bizFilter, kind }),
                options: [{ value: 'partner', label: 'Empresas parceiras (lote inicial)' }, { value: 'paid', label: 'Pagantes (Pro/Premium)' }, { value: 'free', label: 'Gratuitas' }, { value: 'public', label: 'Serviços públicos' }, { value: 'unclaimed', label: 'Lugares sem dono' }, { value: 'claimed', label: 'Reivindicadas' }, { value: 'nopin', label: '📍 Sem pino' }, { value: 'pinapprox', label: '📍 Pino aproximado' }, { value: 'fewamen', label: '🧩 Poucas comodidades' }, { value: 'needinfo', label: '📋 Falta informação (pino ou comodidades)' }] },
              { key: 'category', label: 'Categoria', value: bizFilter.category, onChange: category => setBizFilter({ ...bizFilter, category }),
                options: distinct(allBusinesses.map(b => b.category)).map(c => ({ value: c, label: c })) },
              { key: 'city', label: 'Cidade', value: bizFilter.cityId, onChange: cityId => setBizFilter({ ...bizFilter, cityId }),
                options: cities.filter(c => allBusinesses.some(b => b.cityId === c.id)).map(c => ({ value: c.id, label: c.name })) },
              { key: 'plan', label: 'Plano', value: bizFilter.plan, onChange: plan => setBizFilter({ ...bizFilter, plan }),
                options: [{ value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' }, { value: 'premium', label: 'Premium' }] },
              { key: 'status', label: 'Situação', value: bizFilter.status, onChange: status => setBizFilter({ ...bizFilter, status }),
                options: [{ value: 'active', label: 'Ativas' }, { value: 'blocked', label: 'Inativas' }, { value: 'pending', label: 'Pendentes' }] },
            ]}
          />

          <div className="space-y-4">
            {allBusinesses.length === 0 ? (
              <p className="text-slate-500 text-center py-10">Nenhuma empresa cadastrada.</p>
            ) : filteredBusinesses.length === 0 ? (
              <p className="text-slate-500 text-center py-10">Nenhuma empresa com esses filtros.</p>
            ) : (
              filteredBusinesses.map(biz => {
                const owner = users.find(u => u.id === biz.id);
                return (
                  <div key={biz.id} className={`p-6 rounded-[2rem] border transition-all flex flex-col md:flex-row justify-between items-start md:items-center gap-6 ${biz.isBlocked ? 'bg-red-50 border-red-100 opacity-80' : 'bg-slate-50 border-slate-100'}`}>
                    <div className="flex items-center gap-4 flex-1">
                        <div className="w-16 h-16 rounded-2xl overflow-hidden bg-slate-200 shrink-0">
                            {biz.coverImage && <img src={biz.coverImage} className="w-full h-full object-cover" />}
                        </div>
                        <div className="space-y-1">
                            <div className="flex items-center gap-2">
                                <h3 className="font-black text-lg text-ocean-950 flex items-center gap-2">
                                    {biz.name}
                                    {biz.deliveryUrl && (
                                        <span title="Delivery Disponível" className="bg-ocean-100 text-ocean-600 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0">
                                            Tem Entrega
                                        </span>
                                    )}
                                </h3>
                                {biz.isBlocked && <span className="bg-red-500 text-white text-[8px] font-black px-2 py-0.5 rounded-full uppercase">Inativa</span>}
                                {pinState(biz) === 'none' && <span className="bg-red-100 text-red-600 text-[10px] font-black px-2 py-0.5 rounded-full">📍 Sem pino</span>}
                                {pinState(biz) === 'approx' && <span className="bg-amber-100 text-amber-700 text-[10px] font-black px-2 py-0.5 rounded-full">📍 Aproximado</span>}
                                {hasFewAmenities(biz) && <span className="bg-orange-100 text-orange-700 text-[10px] font-black px-2 py-0.5 rounded-full">🧩 Poucas comodidades</span>}
                                {biz.status === 'PENDING' && (
                                    <span className="bg-amber-100 text-amber-600 text-[10px] font-black px-3 py-1 rounded-full uppercase flex items-center gap-1 animate-pulse">
                                        <ShieldAlert size={12} /> Pendente
                                    </span>
                                )}
                                <span className={`text-[10px] font-black px-3 py-1 rounded-full uppercase ${
                                    biz.plan === 'premium' ? 'bg-purple-100 text-purple-600' :
                                    biz.plan === 'pro' ? 'bg-ocean-100 text-ocean-600' :
                                    'bg-slate-100 text-slate-500'
                                }`}>
                                    Plano {biz.plan?.toUpperCase() || 'FREE'}
                                </span>
                                {biz.isClaimed && (
                                    <span className="bg-emerald-100 text-emerald-600 text-[10px] font-black px-3 py-1 rounded-full uppercase">
                                        Reivindicada
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">{biz.category}</p>
                            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                                <p className="text-[10px] text-slate-400 flex items-center gap-1 font-bold"><Mail size={12} /> {owner?.email || 'Email não vinculado'}</p>
                                <p className="text-[10px] text-slate-400 flex items-center gap-1 font-bold"><Phone size={12} /> {biz.phone}</p>
                            </div>
                        </div>
                    </div>
                    
                    <div className="flex gap-2 w-full md:w-auto">
                        <a
                            href={`/admin-dashboard?empresa=${encodeURIComponent(biz.id)}`}
                            data-testid="edit-business-link"
                            onClick={(e) => {
                                // Clique normal edita aqui; Ctrl/Cmd/botão do meio/botão direito abrem em outra guia.
                                if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
                                e.preventDefault();
                                setEditBusiness(biz);
                                setView('PROFILE');
                            }}
                            className="flex-1 md:flex-none bg-ocean-600 text-white px-4 py-3 rounded-xl font-black text-[10px] flex items-center justify-center gap-2 hover:bg-ocean-700 transition-all shadow-lg shadow-ocean-600/20"
                        >
                            <PenTool size={16} /> EDITAR
                        </a>

                        <button 
                            onClick={async () => {
                                if (await confirm({ title: 'Alterar Status', message: `Deseja ${biz.isBlocked ? 'ativar' : 'inativar'} esta empresa e seu usuário?` })) {
                                    await toggleBusinessStatus(biz.id, !biz.isBlocked);
                                    refreshData();
                                }
                            }}
                            className={`flex-1 md:flex-none px-4 py-3 rounded-xl font-black text-[10px] flex items-center justify-center gap-2 transition-all ${biz.isBlocked ? 'bg-green-500 text-white' : 'bg-amber-100 text-amber-600 hover:bg-amber-200'}`}
                        >
                            {biz.isBlocked ? <ShieldCheck size={16} /> : <ShieldAlert size={16} />}
                            {biz.isBlocked ? 'ATIVAR' : 'INATIVAR'}
                        </button>

                        {biz.status === 'PENDING' && (
                            <button 
                                onClick={async () => {
                                    if (await confirm({ title: 'Aprovar Empresa', message: `Deseja aprovar a empresa "${biz.name}"?` })) {
                                        const { approveBusiness } = await import('../services/dataService');
                                        await approveBusiness(biz.id);
                                        notify('success', `Empresa "${biz.name}" aprovada!`);
                                        refreshData();
                                    }
                                }}
                                className="flex-1 md:flex-none bg-emerald-500 text-white px-4 py-3 rounded-xl font-black text-[10px] flex items-center justify-center gap-2 hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/20"
                            >
                                <CheckCircle2 size={16} /> APROVAR
                            </button>
                        )}

                        <button 
                            onClick={async () => {
                                if (await confirm({ title: 'Alterar Reivindicação', message: `Deseja ${biz.canBeClaimed ? 'desativar' : 'ativar'} a possibilidade de reivindicação para este lugar?` })) {
                                    await updateClaimableStatus(biz.id, !biz.canBeClaimed);
                                    refreshData();
                                }
                            }}
                            className={`flex-1 md:flex-none px-4 py-3 rounded-xl font-black text-[10px] flex items-center justify-center gap-2 transition-all ${biz.canBeClaimed ? 'bg-blue-100 text-blue-600 hover:bg-blue-200' : 'bg-slate-200 text-slate-500 hover:bg-slate-300'}`}
                        >
                            <CheckCircle2 size={16} />
                            {biz.canBeClaimed ? 'REIVINDICÁVEL' : 'NÃO REIVINDICÁVEL'}
                        </button>

                        <div className="flex-1 md:flex-none flex items-center gap-2 bg-white border border-slate-200 px-3 py-2 rounded-xl">
                            <span className="text-[9px] font-black text-slate-400 uppercase">Plano:</span>
                            <select 
                                className="bg-transparent text-[10px] font-black text-ocean-600 outline-none cursor-pointer"
                                value={biz.plan || ''}
                                onChange={async (e) => {
                                    const newPlanId = e.target.value;
                                    if (await confirm({ title: 'Alterar Plano', message: `Deseja alterar o plano de "${biz.name}" para "${newPlanId}"?` })) {
                                        await updateBusinessPlan(biz.id, newPlanId);
                                        refreshData();
                                    }
                                }}
                            >
                                <option value="">Sem Plano</option>
                                {plans.map(p => (
                                    <option key={p.id} value={p.id}>{p.name}</option>
                                ))}
                            </select>
                        </div>

                        <button 
                            onClick={() => setPasswordPrompt({ businessId: biz.id, businessName: biz.name, email: users.find(u => u.id === (biz.ownerId || biz.id))?.email || biz.email })}
                            className="flex-1 md:flex-none bg-white border border-ocean-100 text-ocean-600 px-4 py-3 rounded-xl font-black text-[10px] flex items-center justify-center gap-2 hover:bg-ocean-50 transition-all"
                        >
                            <Key size={16} /> SENHA
                        </button>
                        
                        <button 
                            onClick={async () => {
                                if (await confirm({ title: 'EXCLUSÃO PERMANENTE', message: "ATENÇÃO: Esta ação é permanente e excluirá a empresa e todos os seus cupons. A conta do responsável continua ativa. Deseja continuar?" })) {
                                    await deleteBusiness(biz.id);
                                    refreshData();
                                }
                            }}
                            className="flex-1 md:flex-none bg-white border border-red-100 text-red-500 px-4 py-3 rounded-xl font-black text-[10px] flex items-center justify-center gap-2 hover:bg-red-50 transition-all"
                        >
                            <UserX size={16} /> EXCLUIR
                        </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {passwordPrompt && (
        <div className="fixed inset-0 bg-ocean-950/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl p-8 space-y-6 animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center">
              <h3 className="text-xl font-black text-ocean-950">Redefinir senha</h3>
              <button onClick={() => setPasswordPrompt(null)} className="text-slate-400 hover:text-ocean-600" aria-label="Fechar">
                <X size={24} />
              </button>
            </div>
            <p className="text-sm text-slate-600 font-medium leading-relaxed">
              Por segurança, a Lagos GO não define nem guarda senhas. Vamos enviar o e-mail oficial de redefinição para o responsável por <span className="font-black text-ocean-600">{passwordPrompt.businessName}</span>.
            </p>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-sm font-bold text-ocean-950 break-all">
              {passwordPrompt.email || 'Nenhum e-mail cadastrado para este responsável.'}
            </div>
            <div className="flex gap-4">
              <button 
                type="button" 
                onClick={() => setPasswordPrompt(null)} 
                className="flex-1 px-6 py-4 rounded-2xl font-black text-xs text-slate-500 bg-slate-100"
              >
                CANCELAR
              </button>
              <button 
                type="button"
                disabled={!passwordPrompt.email || isSaving}
                onClick={async () => {
                  setIsSaving(true);
                  try {
                    await sendPasswordResetForUser(passwordPrompt.email || '');
                    notify('success', "E-mail de redefinição enviado.");
                    setPasswordPrompt(null);
                  } catch (err: any) {
                    notify('error', err?.message || "Erro ao enviar e-mail de redefinição.");
                  } finally {
                    setIsSaving(false);
                  }
                }}
                className="flex-1 px-6 py-4 rounded-2xl font-black text-xs text-white bg-ocean-600 shadow-lg shadow-ocean-600/20 disabled:opacity-50"
              >
                {isSaving ? <Loader2 className="animate-spin mx-auto" size={18} /> : "ENVIAR E-MAIL"}
              </button>
            </div>
          </div>
        </div>
      )}

      {view === 'REQUESTS' && (
        <div className="bg-white p-6 md:p-12 rounded-[3rem] shadow-xl border border-slate-100 animate-in slide-in-from-bottom-6 space-y-8">
          <div className="flex justify-between items-center">
            <h2 className="text-3xl font-black text-ocean-950">Solicitações & Aprovações</h2>
            <button onClick={() => setView('HOME')} className="flex items-center gap-2 text-ocean-600 font-black text-xs uppercase">
                <ChevronLeft size={16} /> Voltar
            </button>
          </div>
          
          <ClaimReleaseCard businesses={allBusinesses as any} onDone={refreshData} />

          <div className="space-y-4">
            {requests.length === 0 && allBusinesses.filter(b => b.status === 'PENDING').length === 0 ? (
              <div className="text-center py-20 bg-slate-50 rounded-[2rem] border border-dashed border-slate-200">
                <Layers size={48} className="mx-auto text-slate-300 mb-4" />
                <p className="text-slate-500 font-bold">Nenhuma solicitação pendente no momento.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Seção de Empresas Pendentes (Novos Cadastros) */}
                {allBusinesses.filter(b => b.status === 'PENDING').map(biz => {
                  const planInfo = plans.find(p => p.id === biz.plan);
                  return (
                    <div key={biz.id} className="bg-white p-6 rounded-[2rem] border border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 hover:shadow-md transition-all shadow-sm">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-3 flex-wrap">
                            <h3 className="font-black text-xl text-ocean-950">{biz.name}</h3>
                            <span className="px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-ocean-100 text-ocean-600 flex items-center gap-1">
                                <Zap size={10} /> Empresa ({planInfo?.name || biz.plan || 'Free'})
                            </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1">
                            <p className="text-sm text-slate-600 flex items-center gap-2"><Mail size={14} className="text-slate-400" /> {biz.email}</p>
                            <p className="text-sm text-slate-600 flex items-center gap-2"><Phone size={14} className="text-slate-400" /> {biz.phone}</p>
                            <p className="text-sm text-slate-600 flex items-center gap-2"><MapPin size={14} className="text-slate-400" /> {biz.address}</p>
                            <p className="text-sm text-slate-600 flex items-center gap-2"><CalendarDays size={14} className="text-slate-400" /> Cadastro Direto</p>
                        </div>
                      </div>
                      <div className="flex gap-3 w-full md:w-auto">
                        <button 
                            onClick={async () => {
                                if (await confirm({ title: 'Aprovar Empresa', message: `Deseja aprovar a empresa "${biz.name}"?` })) {
                                    const { approveBusiness } = await import('../services/dataService');
                                    await approveBusiness(biz.id);
                                    notify('success', `Empresa "${biz.name}" aprovada!`);
                                    refreshData();
                                }
                            }}
                            className="flex-1 md:flex-none bg-green-500 hover:bg-green-600 text-white px-6 py-4 rounded-2xl font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-green-500/20 transition-all"
                        >
                          <Check size={18} /> APROVAR
                        </button>
                        <button 
                            onClick={async () => {
                                if (await confirm({ title: 'Rejeitar Empresa', message: `Deseja rejeitar e excluir o cadastro de "${biz.name}"?` })) {
                                    const { deleteBusiness } = await import('../services/dataService');
                                    await deleteBusiness(biz.id);
                                    notify('success', "Cadastro rejeitado e removido.");
                                    refreshData();
                                }
                            }}
                            className="flex-1 md:flex-none bg-white border border-red-100 text-red-500 px-6 py-4 rounded-2xl font-black text-xs flex items-center justify-center gap-2 hover:bg-red-50 transition-all"
                        >
                          <X size={18} /> REJEITAR
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* Seção de Leads e Reivindicações */}
                {requests.map(req => (
                  <div key={req.id} className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 hover:shadow-md transition-all">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-3 flex-wrap">
                          <h3 className="font-black text-xl text-ocean-950">{req.companyName}</h3>
                          <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${req.type === 'CLAIM' ? 'bg-amber-100 text-amber-600' : 'bg-blue-100 text-blue-600'}`}>
                              {req.type === 'CLAIM' ? 'Reivindicação' : 'Novo Lead'}
                          </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1">
                          <p className="text-sm text-slate-600 flex items-center gap-2"><UserIcon size={14} className="text-slate-400" /> {req.ownerName}</p>
                          <p className="text-sm text-slate-600 flex items-center gap-2"><Mail size={14} className="text-slate-400" /> {req.email}</p>
                          <p className="text-sm text-slate-600 flex items-center gap-2"><Phone size={14} className="text-slate-400" /> {req.phone}</p>
                          <p className="text-sm text-slate-600 flex items-center gap-2"><CalendarDays size={14} className="text-slate-400" /> {new Date(req.requestDate).toLocaleDateString('pt-BR')}</p>
                      </div>
                      {req.type === 'CLAIM' && (() => {
                          const target = allBusinesses.find(b => b.id === req.companyId);
                          const taken = !!target && hasOwner(target as any);
                          const callTo = waLink(req.companyPhone || target?.phone || '', `Olá! Aqui é da equipe Lagos GO. Recebemos um pedido de ${req.ownerName} para gerenciar a página de ${req.companyName}. Você confirma?`);
                          return (
                            <div className="mt-2 space-y-2" data-testid="claim-details">
                              <p className="text-xs font-bold text-slate-600">{req.claimerRole || 'Relação não informada'} · WhatsApp de quem pede: {req.whatsapp || req.phone || '—'}</p>
                              {taken && <p className="text-xs font-black text-red-600" data-testid="claim-taken">Esta empresa já tem dono. Recuse este pedido.</p>}
                              {callTo
                                ? <a href={callTo} target="_blank" rel="noopener noreferrer" data-testid="claim-call-company" className="inline-block text-xs font-black text-emerald-700 underline">Confirmar com a empresa no WhatsApp ({req.companyPhone || target?.phone})</a>
                                : <p className="text-xs font-bold text-amber-700">A empresa não tem telefone cadastrado: confirme por outro meio antes de aprovar.</p>}
                            </div>
                          );
                      })()}
                      {req.description && (
                          <p className="text-xs text-slate-400 mt-2 bg-white p-3 rounded-xl border border-slate-100 italic">&quot;{req.description}&quot;</p>
                      )}
                    </div>
                    <div className="flex gap-3 w-full md:w-auto">
                      <button 
                          onClick={() => handleApprove(req.id)} 
                          className="flex-1 md:flex-none bg-green-500 hover:bg-green-600 text-white px-6 py-4 rounded-2xl font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-green-500/20 transition-all"
                      >
                        <Check size={18} /> APROVAR
                      </button>
                      <button 
                          onClick={() => handleReject(req.id)} 
                          className="flex-1 md:flex-none bg-white border border-red-100 text-red-500 px-6 py-4 rounded-2xl font-black text-xs flex items-center justify-center gap-2 hover:bg-red-50 transition-all"
                      >
                        <X size={18} /> REJEITAR
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {view === 'CREATE_PLACE' && (
        <div className="bg-white p-6 md:p-12 rounded-[3rem] shadow-xl border border-slate-100 animate-in slide-in-from-bottom-6 space-y-8">
            <div className="flex justify-between items-center">
                <h2 className="text-3xl font-black text-ocean-950">Cadastrar Novo Lugar</h2>
                <button onClick={() => setView('BUSINESSES')} className="flex items-center gap-2 text-ocean-600 font-black text-xs uppercase">
                    <ChevronLeft size={16} /> Voltar
                </button>
            </div>

            <form onSubmit={handleCreatePlace} className="space-y-8">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <div className="space-y-6">
                        <div>
                            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Nome do Lugar / Empresa</label>
                            <input 
                                required 
                                className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-lg outline-none" 
                                value={newPlace.name} 
                                onChange={e => setNewPlace({...newPlace, name: e.target.value})} 
                                placeholder="Ex: Praia de Sepetiba, Teatro Municipal..."
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Categoria</label>
                                <select 
                                    className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none"
                                    value={newPlace.category}
                                    onChange={e => setNewPlace({...newPlace, category: e.target.value})}
                                >
                                    {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Plano Inicial</label>
                                <select 
                                    className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none"
                                    value={newPlace.plan || ''}
                                    onChange={e => {
                                        const planId = e.target.value;
                                        const plan = plans.find(p => p.id === planId);
                                        setNewPlace({
                                            ...newPlace, 
                                            plan: planId,
                                            isFeatured: plan ? plan.isFeatured : false
                                        });
                                    }}
                                >
                                    <option value="">Sem Plano</option>
                                    {plans.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Permitir Reivindicação?</label>
                                <select 
                                    className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none"
                                    value={newPlace.canBeClaimed ? 'true' : 'false'}
                                    onChange={e => setNewPlace({...newPlace, canBeClaimed: e.target.value === 'true'})}
                                >
                                    <option value="true">Sim (Empresas podem pedir acesso)</option>
                                    <option value="false">Não (Lugar público / Admin apenas)</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Descrição Curta</label>
                            <textarea 
                                required
                                rows={4}
                                className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none" 
                                value={newPlace.description} 
                                onChange={e => setNewPlace({...newPlace, description: e.target.value})}
                                placeholder="Descreva brevemente o local..."
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Endereço / Localização</label>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                <select 
                                    required
                                    className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none"
                                    value={newPlace.cityId || ''}
                                    onChange={e => setNewPlace({...newPlace, cityId: e.target.value, neighborhoodId: ''})}
                                >
                                    <option value="">Selecione a Cidade</option>
                                    {cities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                                <select 
                                    required
                                    className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none"
                                    value={newPlace.neighborhoodId || ''}
                                    onChange={e => setNewPlace({...newPlace, neighborhoodId: e.target.value})}
                                    disabled={!newPlace.cityId}
                                >
                                    <option value="">Selecione o Bairro</option>
                                    {neighborhoods.filter(n => n.cityId === newPlace.cityId).map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
                                </select>
                            </div>
                            <input 
                                required
                                className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none" 
                                value={newPlace.address} 
                                onChange={e => setNewPlace({...newPlace, address: e.target.value})}
                                placeholder="Rua, Número, Bairro..."
                            />
                        </div>
                    </div>

                    <div className="space-y-6">
                        <ImageUpload 
                            label="Foto de Capa"
                            currentImage={newPlace.coverImage}
                            onImageSelect={img => setNewPlace({...newPlace, coverImage: img})}
                        />

                        <div className="bg-amber-50 p-6 rounded-2xl border border-amber-100">
                            <h4 className="text-amber-700 font-black text-xs uppercase mb-2 flex items-center gap-2">
                                <ShieldAlert size={16} /> Nota para o Admin
                            </h4>
                            <p className="text-amber-600 text-[10px] font-bold leading-relaxed">
                                Você está cadastrando um lugar diretamente no guia. Se você marcar como &quot;Reivindicável&quot;, empresas que se identificarem como donas deste local poderão solicitar acesso através do botão &quot;Reivindicar Empresa&quot; na página de detalhes.
                            </p>
                        </div>
                    </div>
                </div>
                <button type="submit" className="w-full bg-ocean-600 hover:bg-ocean-700 text-white p-4 rounded-2xl font-black text-sm transition-all shadow-lg shadow-ocean-600/20">
                    CADASTRAR LUGAR
                </button>
            </form>
        </div>
      )}


      {view === 'PLANS' && (
        <div className="bg-white p-6 md:p-12 rounded-[3rem] shadow-xl border border-slate-100 animate-in slide-in-from-bottom-6 space-y-8">
            <div className="flex justify-between items-center">
                <h2 className="text-3xl font-black text-ocean-950">Gerenciar Planos</h2>
                <button onClick={() => setView('HOME')} className="flex items-center gap-2 text-ocean-600 font-black text-xs uppercase">
                    <ChevronLeft size={16} /> Voltar
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1 bg-slate-50 p-8 rounded-[2.5rem] border border-slate-100 h-fit">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-xl font-black text-ocean-950" data-testid="plan-form-title">{newPlan.id ? 'Editar Plano' : 'Criar Novo Plano'}</h3>
                        {newPlan.id && (
                            <button type="button" onClick={() => setNewPlan({ ...PLAN_BLANK })} className="text-[10px] font-black uppercase text-slate-400 hover:text-ocean-600">Cancelar</button>
                        )}
                    </div>
                    <form onSubmit={handleSavePlan} className="space-y-6">
                        <div>
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Nome do Plano</label>
                            <input 
                                required 
                                className="w-full bg-white p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none" 
                                value={newPlan.name} 
                                onChange={e => setNewPlan({...newPlan, name: e.target.value})} 
                                placeholder="Ex: Plano Premium"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Preço por mês (R$)</label>
                                <input 
                                    type="number"
                                    required 
                                    className="w-full bg-white p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none" 
                                    value={newPlan.price} 
                                    onChange={e => setNewPlan({...newPlan, price: Number(e.target.value)})} 
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Período</label>
                                <select 
                                    className="w-full bg-white p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none"
                                    value={newPlan.period}
                                    onChange={e => setNewPlan({...newPlan, period: e.target.value as any})}
                                >
                                    <option value="semiannual">6 meses</option>
                                    <option value="yearly">1 ano</option>
                                    {newPlan.period === 'monthly' && <option value="monthly">1 mês (antigo)</option>}
                                </select>
                            </div>
                        </div>

                        <div className="space-y-4 bg-white p-6 rounded-2xl border border-slate-100">
                            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Recursos e Limites</h4>
                            
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-slate-600">Max. Cupons</span>
                                <input 
                                    type="number"
                                    className="w-16 bg-slate-50 p-2 rounded-lg border border-slate-100 font-bold text-xs text-center"
                                    value={newPlan.maxCoupons}
                                    onChange={e => setNewPlan({...newPlan, maxCoupons: Number(e.target.value)})}
                                />
                            </div>

                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-slate-600">Max. Eventos ativos <span className="text-slate-400 font-medium">(0 = não inclui)</span></span>
                                <input
                                    type="number"
                                    min={0}
                                    data-testid="plan-max-events"
                                    className="w-16 bg-slate-50 p-2 rounded-lg border border-slate-100 font-bold text-xs text-center"
                                    value={newPlan.maxEvents ?? 0}
                                    onChange={e => setNewPlan({...newPlan, maxEvents: Math.max(0, Number(e.target.value) || 0)})}
                                />
                            </div>

                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-slate-600">Max. Empresas</span>
                                <input
                                    type="number"
                                    min={1}
                                    data-testid="plan-max-businesses"
                                    className="w-16 bg-slate-50 p-2 rounded-lg border border-slate-100 font-bold text-xs text-center"
                                    value={newPlan.maxBusinesses ?? 1}
                                    onChange={e => setNewPlan({...newPlan, maxBusinesses: Math.max(1, Number(e.target.value) || 1)})}
                                />
                            </div>

                            <div>
                                <span className="text-xs font-bold text-slate-600">Itens extras na página de planos <span className="text-slate-400 font-medium">(um por linha)</span></span>
                                <textarea
                                    data-testid="plan-extra"
                                    rows={3}
                                    className="mt-2 w-full bg-slate-50 p-3 rounded-lg border border-slate-100 font-bold text-xs"
                                    placeholder="Ex: 1 vídeo por mês nas redes da Lagos GO"
                                    value={newPlan.extra ?? ''}
                                    onChange={e => setNewPlan({...newPlan, extra: e.target.value})}
                                />
                            </div>

                            <label className="flex items-center gap-3 cursor-pointer group">
                                <input 
                                    type="checkbox" 
                                    className="w-5 h-5 rounded-lg border-slate-200 text-ocean-600 focus:ring-ocean-500"
                                    checked={newPlan.isFeatured}
                                    onChange={e => setNewPlan({...newPlan, isFeatured: e.target.checked})}
                                />
                                <span className="text-xs font-bold text-slate-600 group-hover:text-ocean-600 transition-colors">Plano Popular (Destaque no Site)</span>
                            </label>

                            <label className="flex items-center gap-3 cursor-pointer group">
                                <input 
                                    type="checkbox" 
                                    className="w-5 h-5 rounded-lg border-slate-200 text-ocean-600 focus:ring-ocean-500"
                                    checked={newPlan.showGallery}
                                    onChange={e => setNewPlan({...newPlan, showGallery: e.target.checked})}
                                />
                                <span className="text-xs font-bold text-slate-600 group-hover:text-ocean-600 transition-colors">Exibir Galeria</span>
                            </label>

                            <label className="flex items-center gap-3 cursor-pointer group">
                                <input 
                                    type="checkbox" 
                                    className="w-5 h-5 rounded-lg border-slate-200 text-ocean-600 focus:ring-ocean-500"
                                    checked={newPlan.showMenu}
                                    onChange={e => setNewPlan({...newPlan, showMenu: e.target.checked})}
                                />
                                <span className="text-xs font-bold text-slate-600 group-hover:text-ocean-600 transition-colors">Exibir Cardápio</span>
                            </label>

                            <label className="flex items-center gap-3 cursor-pointer group">
                                <input 
                                    type="checkbox" 
                                    className="w-5 h-5 rounded-lg border-slate-200 text-ocean-600 focus:ring-ocean-500"
                                    checked={newPlan.showOrders ?? canOrder(newPlan)}
                                    onChange={e => setNewPlan({...newPlan, showOrders: e.target.checked})}
                                />
                                <span className="text-xs font-bold text-slate-600 group-hover:text-ocean-600 transition-colors">Pedidos por WhatsApp</span>
                            </label>

                            <label className="flex items-center gap-3 cursor-pointer group">
                                <input
                                    type="checkbox"
                                    data-testid="plan-show-chat"
                                    className="w-5 h-5 rounded-lg border-slate-200 text-ocean-600 focus:ring-ocean-500"
                                    checked={newPlan.showChat ?? false}
                                    onChange={e => setNewPlan({...newPlan, showChat: e.target.checked})}
                                />
                                <span className="text-xs font-bold text-slate-600 group-hover:text-ocean-600 transition-colors">Chat com clientes (pedidos)</span>
                            </label>

                            <label className="flex items-center gap-3 cursor-pointer group">
                                <input 
                                    type="checkbox" 
                                    className="w-5 h-5 rounded-lg border-slate-200 text-ocean-600 focus:ring-ocean-500"
                                    checked={newPlan.showSocialMedia}
                                    onChange={e => setNewPlan({...newPlan, showSocialMedia: e.target.checked})}
                                />
                                <span className="text-xs font-bold text-slate-600 group-hover:text-ocean-600 transition-colors">Exibir Redes Sociais</span>
                            </label>

                            <label className="flex items-center gap-3 cursor-pointer group">
                                <input 
                                    type="checkbox" 
                                    className="w-5 h-5 rounded-lg border-slate-200 text-ocean-600 focus:ring-ocean-500"
                                    checked={newPlan.showReviews}
                                    onChange={e => setNewPlan({...newPlan, showReviews: e.target.checked})}
                                />
                                <span className="text-xs font-bold text-slate-600 group-hover:text-ocean-600 transition-colors">Exibir Avaliações</span>
                            </label>

                            <div className="pt-4 border-t border-slate-100">
                                <label className="flex items-center gap-3 cursor-pointer group mb-3">
                                    <input 
                                        type="checkbox" 
                                        className="w-5 h-5 rounded-lg border-slate-200 text-ocean-600 focus:ring-ocean-500"
                                        checked={newPlan.hasFreeTrial}
                                        onChange={e => setNewPlan({...newPlan, hasFreeTrial: e.target.checked})}
                                    />
                                    <span className="text-xs font-bold text-slate-600 group-hover:text-ocean-600 transition-colors">Oferecer Período de Teste Grátis</span>
                                </label>
                                
                                {newPlan.hasFreeTrial && (
                                    <div className="flex items-center justify-between pl-8">
                                        <span className="text-xs font-bold text-slate-600">Dias de Teste</span>
                                        <input 
                                            type="number"
                                            className="w-20 bg-slate-50 p-2 rounded-lg border border-slate-100 font-bold text-xs text-center"
                                            value={newPlan.trialDays}
                                            onChange={e => setNewPlan({...newPlan, trialDays: Number(e.target.value)})}
                                        />
                                    </div>
                                )}
                            </div>
                        </div>

                        <button 
                            type="submit" 
                            disabled={isSaving}
                            className="w-full bg-ocean-600 text-white py-4 rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-ocean-600/20 hover:bg-ocean-700 transition-all flex justify-center items-center gap-2"
                        >
                            {isSaving ? <Loader2 className="animate-spin" size={16} /> : <CheckCircle2 size={16} />} SALVAR PLANO
                        </button>
                    </form>
                </div>

                <div className="lg:col-span-2 space-y-6">
                    <h3 className="text-xl font-black text-ocean-950">Planos Ativos</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {plans.length === 0 ? (
                            <p className="text-slate-400 text-sm italic col-span-2">Nenhum plano cadastrado.</p>
                        ) : (
                            plans.map(plan => (
                                <div key={plan.id} className={`p-8 rounded-[2.5rem] border transition-all relative group ${plan.isFeatured ? 'bg-ocean-50 border-ocean-100' : 'bg-white border-slate-100'}`}>
                                    <div className="flex justify-between items-start mb-4">
                                        <div>
                                            <h4 className="text-xl font-black text-ocean-950">{plan.name}</h4>
                                            <p className="text-ocean-600 font-bold">R$ {plan.price} <span className="text-[10px] text-slate-400">/mês · {periodLabel(plan.period)} = {brl(planTotal(plan))}</span></p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => { setNewPlan({ ...plan }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                                            data-testid={`plan-edit-${plan.id}`}
                                            className="mr-2 px-3 h-10 bg-white text-ocean-600 rounded-xl text-[10px] font-black uppercase shadow-sm hover:bg-ocean-50"
                                        >
                                            Editar
                                        </button>
                                        <button 
                                            onClick={() => handleDeletePlan(plan.id)}
                                            className="w-10 h-10 bg-white text-red-500 rounded-xl flex items-center justify-center shadow-sm opacity-0 group-hover:opacity-100 transition-all hover:bg-red-50"
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    </div>

                                    <div className="space-y-2 mb-6">
                                        <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500">
                                            <Check size={12} className="text-green-500" /> Max. {plan.maxCoupons} cupons
                                        </div>
                                        <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500">
                                            <Check size={12} className="text-green-500" /> {plan.maxEvents ? `Até ${plan.maxEvents} eventos ativos` : 'Sem eventos na agenda'}
                                        </div>
                                        {plan.isFeatured && <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500"><Check size={12} className="text-green-500" /> Destaque nas buscas</div>}
                                        {plan.showGallery && <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500"><Check size={12} className="text-green-500" /> Galeria de fotos</div>}
                                        {plan.showMenu && <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500"><Check size={12} className="text-green-500" /> Cardápio digital</div>}
                                        {canOrder(plan) && <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500"><Check size={12} className="text-green-500" /> Pedidos por WhatsApp</div>}
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <span className={`px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest ${plan.active ? 'bg-green-100 text-green-600' : 'bg-slate-100 text-slate-400'}`}>
                                            {plan.active ? 'Ativo' : 'Inativo'}
                                        </span>
                                        {plan.isFeatured && (
                                            <span className="bg-amber-100 text-amber-600 px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest flex items-center gap-1">
                                                <Star size={8} fill="currentColor" /> Popular
                                            </span>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            <ExpiredPlansCard onDone={refreshData} />

            <ClearCacheCard />

            <div className="pt-8 border-t border-slate-100">
                <ClientLimitsAdmin users={users} plans={plans} coupons={coupons} onChanged={refreshData} />
            </div>
        </div>
      )}
      {view === 'HOME_DISCOVERY' && currentUser.role === UserRole.SUPER_ADMIN && (
          <HomeDiscoveryAdmin onBack={() => setView('HOME')} />
      )}

      {view === 'EVENTS' && (currentUser.role === UserRole.SUPER_ADMIN || currentUser.role === UserRole.COMPANY) && (
          <EventsManager currentUser={currentUser} myBusiness={myBusiness} onNavigate={onNavigate} />
      )}

      {view === 'FUNNEL' && currentUser.role === UserRole.SUPER_ADMIN && (
          <PlanFunnelPanel onBack={() => setView('HOME')} />
      )}

      {view === 'TOURS' && currentUser.role === UserRole.SUPER_ADMIN && (
          <ToursManager />
      )}

      {view === 'NOTIFICATIONS' && currentUser.role === UserRole.SUPER_ADMIN && (
          <NotificationsPage onBack={() => setView('HOME')} />
      )}

      {view === 'SERVER_LOGS' && currentUser.role === UserRole.SUPER_ADMIN && (
          <ServerLogsAdmin onBack={() => setView('HOME')} />
      )}
      {view === 'SALEIRINHO' && currentUser.role === UserRole.SUPER_ADMIN && (
          <SaleirinhoAdmin onBack={() => setView('HOME')} />
      )}

      {view === 'ADS' && currentUser.role === UserRole.SUPER_ADMIN && (
          <LagosGoAds onBack={() => setView('HOME')} />
      )}

      {view === 'HOME_EDITORIAL' && currentUser.role === UserRole.SUPER_ADMIN && (
          <HomeEditorialAdmin onBack={() => setView('HOME')} />
      )}

      {view === 'HIGHLIGHTS' && currentUser.role === UserRole.SUPER_ADMIN && (
          <HighlightsManager 
            highlights={highlights} 
            onBack={() => setView('HOME')} 
            onRefresh={refreshData} 
          />
      )}

      {view === 'LOCATIONS' && currentUser.role === UserRole.SUPER_ADMIN && (
          <LocationsManager 
            cities={cities}
            neighborhoods={neighborhoods}
            onBack={() => setView('HOME')} 
            onRefresh={refreshData} 
          />
      )}
      {view === 'COLLECTIONS' && currentUser.role === UserRole.SUPER_ADMIN && (
          <CollectionsManager 
            collections={collections}
            businesses={allBusinesses}
            onBack={() => setView('HOME')} 
            onRefresh={refreshData} 
          />
      )}
      {view === 'REVIEWS' && currentUser.role === UserRole.SUPER_ADMIN && (
          <div className="space-y-6 animate-fade-in">
              <div className="flex items-center justify-between mb-8">
                  <div className="flex items-center gap-4">
                      <button onClick={() => setView('HOME')} className="p-3 bg-white rounded-2xl shadow-sm border border-slate-100 text-slate-400 hover:text-ocean-600 transition-colors">
                          <ChevronLeft size={20} />
                      </button>
                      <div>
                          <h2 className="text-2xl font-black text-ocean-950 tracking-tight">Avaliações Pendentes</h2>
                          <p className="text-sm font-medium text-slate-500">Aprove ou rejeite as avaliações dos usuários</p>
                      </div>
                  </div>
              </div>

              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-wrap items-center justify-between gap-3" data-testid="reset-ratings">
                  <div className="max-w-xl">
                      <p className="font-black text-amber-900 text-sm">Zerar todas as notas</p>
                      <p className="text-xs text-amber-800">Remove as notas antigas (importadas do Google ou de teste) de todas as empresas e arquiva as avaliações antigas. Baixa um backup antes. Depois disso só valem avaliações verificadas (cupom usado ou check-in).</p>
                  </div>
                  <button data-testid="reset-ratings-btn" onClick={async () => {
                      if (!(await confirm({ title: 'Zerar todas as notas', message: 'Vai zerar a nota e as avaliações de TODAS as empresas e baixar um backup. Continuar?', confirmText: 'Zerar tudo', type: 'danger' }))) return;
                      try {
                          const out = await resetAllRatings();
                          const url = URL.createObjectURL(new Blob([out.backup], { type: 'application/json' }));
                          const a = document.createElement('a');
                          a.href = url; a.download = `backup-avaliacoes-${new Date().toISOString().slice(0, 10)}.json`;
                          document.body.appendChild(a); a.click(); a.remove();
                          setTimeout(() => URL.revokeObjectURL(url), 5000);
                          notify('success', `Notas zeradas em ${out.businesses} empresa(s); ${out.reviewsArchived} avaliação(ões) antiga(s) arquivada(s). Backup baixado.`);
                          await refreshData();
                      } catch (e: any) { notify('error', e?.message || 'Não foi possível zerar as notas.'); }
                  }} className="h-10 px-4 rounded-xl bg-amber-500 text-white text-sm font-black">Zerar notas (com backup)</button>
              </div>

              {pendingReviews.length === 0 ? (
                  <div className="bg-white rounded-[2.5rem] p-12 text-center border border-slate-100 shadow-sm">
                      <div className="w-20 h-20 bg-ocean-50 rounded-full flex items-center justify-center mx-auto mb-6">
                          <CheckCircle2 size={32} className="text-ocean-500" />
                      </div>
                      <h3 className="text-xl font-black text-ocean-950 mb-2">Tudo limpo!</h3>
                      <p className="text-slate-500">Não há avaliações pendentes no momento.</p>
                  </div>
              ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {pendingReviews.map(review => (
                          <div key={review.id} className="bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 flex flex-col gap-4">
                              <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-3">
                                      {review.userAvatar ? (
                                          <img src={review.userAvatar} alt="" className="w-10 h-10 rounded-full object-cover" />
                                      ) : (
                                          <div className="w-10 h-10 bg-ocean-100 text-ocean-600 rounded-full flex items-center justify-center font-bold">
                                              {review.userName[0]}
                                          </div>
                                      )}
                                      <div>
                                          <p className="font-bold text-ocean-950">{review.userName}</p>
                                          <p className="text-xs text-slate-500">{new Date(review.date).toLocaleDateString()}</p>
                                      </div>
                                  </div>
                                  <div className="flex items-center gap-1 text-gold-500">
                                      <Star size={16} className="fill-current" />
                                      <span className="font-bold text-sm">{review.rating}</span>
                                  </div>
                              </div>
                              
                              <div className="bg-slate-50 p-4 rounded-2xl">
                                  <p className="text-xs font-bold text-ocean-600 uppercase mb-2">Empresa: {review.businessName}</p>
                                  <p className="text-[11px] font-bold text-emerald-600 mb-2">{review.proof === 'coupon' ? 'Cupom usado confirmado' : review.proof === 'checkin' ? `Check-in no local${review.checkinDistanceM != null ? ` (${review.checkinDistanceM} m)` : ''}` : 'Sem prova de visita'}</p>
                                  {review.flags?.length ? <p className="text-[11px] font-bold text-red-500 mb-2">Alerta automático: {review.flags.join(', ')}</p> : null}
                                  <p className="text-sm text-slate-700 italic">&quot;{review.comment}&quot;</p>
                              </div>

                              <div className="flex gap-3 mt-auto pt-4">
                                  <button 
                                      onClick={async () => {
                                          if(await confirm({title: 'Rejeitar', message: 'Rejeitar esta avaliação?', type: 'danger'})) {
                                              await rejectReview(review.id);
                                              refreshData();
                                              notify('success', 'Avaliação rejeitada.');
                                          }
                                      }}
                                      className="flex-1 py-3 bg-red-50 text-red-600 font-bold rounded-xl hover:bg-red-100 transition-colors"
                                  >
                                      REJEITAR
                                  </button>
                                  <button 
                                      onClick={async () => {
                                          await approveReview(review.id);
                                          refreshData();
                                          notify('success', 'Avaliação aprovada!');
                                      }}
                                      className="flex-1 py-3 bg-ocean-600 text-white font-bold rounded-xl hover:bg-ocean-700 transition-colors shadow-lg shadow-ocean-600/20"
                                  >
                                      APROVAR
                                  </button>
                              </div>
                          </div>
                      ))}
                  </div>
              )}
          </div>
      )}

      {view === 'BLOG_ADS' && currentUser.role === UserRole.SUPER_ADMIN && (
          <BlogAdsManager 
            blogAds={blogAds}
            onBack={() => setView('HOME')}
            onRefresh={refreshData}
            notify={notify}
            confirm={(msg) => confirm({ title: 'Confirmação', message: msg, type: 'danger' })}
          />
      )}

      {view === 'BLOG_POSTS' && currentUser.role === UserRole.SUPER_ADMIN && (
          <BlogPostsManager 
            blogPosts={blogPosts}
            mainAuthor={{ id: currentUser.id, name: 'Lagos GO' }}
            onOpenEditor={() => onNavigate('journalist-dashboard')}
            dicasCategories={dicasCategories}
            onBack={() => setView('HOME')}
            onRefresh={refreshData}
            notify={notify}
            confirm={(msg) => confirm({ title: 'Confirmação', message: msg, type: 'danger' })}
          />
      )}

      {view === 'COUPONS' && (currentUser.role === UserRole.SUPER_ADMIN || currentUser.role === UserRole.COMPANY) && (
          <div className="bg-white p-6 md:p-12 rounded-[3rem] shadow-xl border border-slate-100 animate-in slide-in-from-bottom-6 space-y-8">
              <div className="flex justify-between items-center">
                  <div className="flex items-center gap-4">
                      <button onClick={() => setView('HOME')} className="p-3 bg-slate-50 rounded-2xl text-slate-400 hover:text-ocean-600 transition-colors">
                          <ChevronLeft size={20} />
                      </button>
                      <h2 className="text-2xl md:text-3xl font-black text-ocean-950">
                          {currentUser.role === UserRole.SUPER_ADMIN ? 'Todos os Cupons' : 'Meus Cupons'}
                      </h2>
                  </div>
                  <div className="flex items-center gap-2 bg-ocean-50 px-4 py-2 rounded-full">
                      <Ticket size={18} className="text-ocean-600" />
                      <span className="text-xs font-black text-ocean-600 uppercase">{coupons.length} Ativos</span>
                  </div>
              </div>

              {currentUser.role === UserRole.SUPER_ADMIN && (
                  <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-wrap items-center justify-between gap-3" data-testid="renew-coupons">
                      <div>
                          <p className="font-black text-amber-900 text-sm">Cupons vencidos</p>
                          <p className="text-xs text-amber-800">Renova de uma vez a validade de todos os cupons que já venceram.</p>
                      </div>
                      <button data-testid="renew-coupons-btn" onClick={async () => {
                          try {
                              const expired = await getExpiredCoupons();
                              if (!expired.length) { notify('info', 'Nenhum cupom vencido.'); return; }
                              const date = `${new Date().getFullYear()}-12-31`;
                              if (!(await confirm({ title: 'Renovar cupons vencidos', message: `Renovar ${expired.length} cupom(ns) vencido(s) até 31/12/${new Date().getFullYear()}?`, confirmText: 'Renovar', type: 'primary' }))) return;
                              const n = await renewExpiredCoupons(date);
                              notify('success', `${n} cupom(ns) renovado(s) até 31/12.`);
                              await refreshData();
                          } catch (e: any) { notify('error', e?.message || 'Não foi possível renovar os cupons.'); }
                      }} className="h-10 px-4 rounded-xl bg-amber-500 text-white text-sm font-black">Renovar vencidos até 31/12</button>
                  </div>
              )}

              <AdminFilterBar
                  testId="filters-coupons"
                  search={couponFilter.q}
                  onSearch={q => setCouponFilter({ ...couponFilter, q })}
                  placeholder="Buscar cupom ou empresa…"
                  shown={filteredCoupons.length}
                  total={coupons.length}
                  onClear={() => setCouponFilter(EMPTY_COUPON_FILTER)}
                  selects={[
                      { key: 'category', label: 'Categoria', value: couponFilter.category, onChange: category => setCouponFilter({ ...couponFilter, category }),
                          options: distinct(coupons.map(c => c.category)).map(c => ({ value: c, label: c })) },
                      { key: 'status', label: 'Situação', value: couponFilter.status, onChange: status => setCouponFilter({ ...couponFilter, status }),
                          options: [{ value: 'active', label: 'Ativos' }, { value: 'pending', label: 'Pendentes' }, { value: 'expired', label: 'Expirados' }, { value: 'rejected', label: 'Rejeitados' }] },
                  ]}
              />

              <div className="grid grid-cols-1 gap-4">
                  {coupons.length === 0 ? (
                      <p className="text-slate-500 text-center py-10">Nenhum cupom encontrado.</p>
                  ) : filteredCoupons.length === 0 ? (
                      <p className="text-slate-500 text-center py-10">Nenhum cupom com esses filtros.</p>
                  ) : (
                      filteredCoupons.map(coupon => (
                          <div key={coupon.id} className="p-6 rounded-[2rem] border bg-slate-50 border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                              <div className="flex items-center gap-4 flex-1">
                                  <div className="w-16 h-16 rounded-2xl overflow-hidden bg-slate-200 shrink-0">
                                      {coupon.imageUrl && <img src={coupon.imageUrl} className="w-full h-full object-cover" />}
                                  </div>
                                  <div className="space-y-1">
                                      <h3 className="font-black text-lg text-ocean-950">{coupon.title}</h3>
                                      <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">{coupon.companyName}</p>
                                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                                          <p className="text-[10px] text-slate-400 flex items-center gap-1 font-bold"><Clock size={12} /> Expira em: {new Date(coupon.expiryDate).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</p>
                                          <p className="text-[10px] text-slate-400 flex items-center gap-1 font-bold"><Zap size={12} /> {coupon.currentRedemptions || 0} resgates</p>
                                      </div>
                                  </div>
                              </div>
                              
                              <div className="flex gap-2 w-full md:w-auto">
                                  {coupon.status === 'pending' && currentUser.role === UserRole.SUPER_ADMIN && (
                                      <>
                                          <button 
                                              onClick={async () => {
                                                  await saveCoupon({ ...coupon, status: 'approved' });
                                                  refreshData();
                                                  notify('success', 'Cupom aprovado com sucesso!');
                                              }}
                                              className="flex-1 md:flex-none bg-emerald-500 text-white px-6 py-3 rounded-xl font-black text-[10px] flex items-center justify-center gap-2 hover:bg-emerald-600 transition-all"
                                          >
                                              <Check size={16} /> APROVAR
                                          </button>
                                          <button 
                                              onClick={async () => {
                                                  await saveCoupon({ ...coupon, status: 'rejected' });
                                                  refreshData();
                                                  notify('error', 'Cupom reprovado.');
                                              }}
                                              className="flex-1 md:flex-none bg-white border border-slate-200 text-slate-500 px-6 py-3 rounded-xl font-black text-[10px] flex items-center justify-center gap-2 hover:bg-slate-50 transition-all"
                                          >
                                              <X size={16} /> REPROVAR
                                          </button>
                                      </>
                                  )}
                                  {coupon.status === 'pending' && currentUser.role !== UserRole.SUPER_ADMIN && (
                                      <div className="bg-amber-50 text-amber-600 px-4 py-2 rounded-xl text-[10px] font-black uppercase flex items-center gap-2">
                                          <Clock size={14} /> Aguardando Aprovação
                                      </div>
                                  )}
                                  {coupon.status === 'approved' && (
                                      <div className="bg-emerald-50 text-emerald-600 px-4 py-2 rounded-xl text-[10px] font-black uppercase flex items-center gap-2">
                                          <Check size={14} /> Aprovado
                                      </div>
                                  )}
                                  {coupon.status === 'rejected' && (
                                      <div className="bg-red-50 text-red-600 px-4 py-2 rounded-xl text-[10px] font-black uppercase flex items-center gap-2">
                                          <X size={14} /> Reprovado
                                      </div>
                                  )}
                                  <button 
                                      onClick={async () => {
                                          if (await confirm({ title: 'Excluir Cupom', message: `Deseja excluir permanentemente o cupom "${coupon.title}"?` })) {
                                              await deleteCoupon(coupon.id);
                                              refreshData();
                                              notify('success', 'Cupom excluído com sucesso.');
                                          }
                                      }}
                                      className="flex-1 md:flex-none bg-white border border-red-100 text-red-500 px-6 py-3 rounded-xl font-black text-[10px] flex items-center justify-center gap-2 hover:bg-red-50 transition-all"
                                  >
                                      <Trash2 size={16} /> EXCLUIR
                                   </button>
                                   <button 
                                       type="button"
                                       onClick={() => {
                                           setNewCoupon(coupon);
                                           setEditingCouponId(coupon.id);
                                           setView('CREATE_COUPON');
                                       }}
                                       className="flex-1 md:flex-none bg-white border border-ocean-100 text-ocean-600 px-6 py-3 rounded-xl font-black text-[10px] flex items-center justify-center gap-2 hover:bg-ocean-50 transition-all font-black"
                                   >
                                       <Edit size={16} /> EDITAR
                                  </button>
                              </div>
                          </div>
                      ))
                  )}
              </div>
          </div>
      )}

      {view === 'MODERATION' && currentUser.role === UserRole.SUPER_ADMIN && (
          <div className="space-y-6 animate-in slide-in-from-bottom-6">
              <div className="flex justify-between items-center">
                  <div>
                      <h2 className="text-2xl md:text-3xl font-black text-ocean-950">Moderação</h2>
                      <p className="text-sm text-slate-500 font-medium">Ajuda Colaborativa: denúncias, publicações e anunciantes.</p>
                  </div>
                  <button onClick={() => setView('HOME')} className="flex items-center gap-2 text-ocean-600 font-black text-xs uppercase">
                      <ChevronLeft size={16} /> Voltar
                  </button>
              </div>
              <ModerationPanel onNavigate={onNavigate} />
          </div>
      )}

      {view === 'SEO' && currentUser.role === UserRole.SUPER_ADMIN && (
          <div className="space-y-6 animate-in slide-in-from-bottom-6">
              <button onClick={() => setView('HOME')} className="flex items-center gap-2 text-ocean-600 font-black text-xs uppercase">
                  <ChevronLeft size={16} /> Voltar
              </button>
              <SeoDashboard onNavigate={onNavigate} />
          </div>
      )}

      {view === 'ECOSYSTEM' && currentUser.role === UserRole.SUPER_ADMIN && (
          <div className="space-y-6 animate-in slide-in-from-bottom-6">
              <div className="flex justify-between items-center">
                  <div>
                      <h2 className="text-2xl md:text-3xl font-black text-ocean-950">Ecossistema</h2>
                      <p className="text-sm text-slate-500 font-medium">Contato comercial, atendimento especializado e perfis públicos.</p>
                  </div>
                  <button onClick={() => setView('HOME')} className="flex items-center gap-2 text-ocean-600 font-black text-xs uppercase">
                      <ChevronLeft size={16} /> Voltar
                  </button>
              </div>
              <EcosystemSettings />
              <PartnerBannersAdmin />
              <PinsManager />
              <AmenitiesBackfill />
              <PublicPlacesImport />
              <FeaturedBusinessesImport />
              <PublicServicesImport />
              <GuideContentAdmin />
              <LegalSettingsAdmin />
              <PrivacyRequestsAdmin />
              <PushAdmin />
              <EmailAdmin />
          </div>
      )}

      {view === 'PAYMENT_SETTINGS' && currentUser.role === UserRole.SUPER_ADMIN && (
          <PaymentSettingsManager 
              settings={paymentSettings} 
              setSettings={setPaymentSettings} 
              onSave={handleSavePaymentSettings} 
              isSaving={isSaving} 
              onBack={() => setView('HOME')} 
          />
      )}

      {view === 'REDEMPTIONS' && (
          <div className="bg-white p-6 md:p-12 rounded-[3rem] shadow-xl border border-slate-100 animate-in slide-in-from-bottom-6 space-y-8">
              <div className="flex justify-between items-center">
                  <div className="flex items-center gap-4">
                      <button onClick={() => setView('HOME')} className="p-3 bg-slate-50 rounded-2xl text-slate-400 hover:text-ocean-600 transition-colors">
                          <ChevronLeft size={20} />
                      </button>
                      <h2 className="text-2xl md:text-3xl font-black text-ocean-950 tracking-tight">Controle de Resgates</h2>
                  </div>
                  <div className="bg-ocean-50 px-4 py-2 rounded-full flex items-center gap-2">
                       <CheckCircle2 size={16} className="text-ocean-600" />
                       <span className="text-[10px] font-black text-ocean-600 uppercase">{redemptions.filter(r => r.status === 'USED').length} Validados</span>
                  </div>
              </div>

              {redemptions.length > 0 && (() => {
                  const impact = merchantImpact(redemptions as any);
                  return (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" data-testid="merchant-impact">
                          <div className="bg-emerald-50 border border-emerald-100 rounded-3xl p-6">
                              <p className="text-[10px] font-black text-emerald-700 uppercase tracking-widest mb-1">Descontos entregues</p>
                              <p className="text-3xl font-black text-emerald-600" data-testid="impact-given">{formatBRL(impact.given)}</p>
                              <p className="text-[11px] text-emerald-700/80 font-bold mt-1">{impact.usedCount} cupom(ns) confirmado(s){impact.autoCount > 0 ? ` · ${impact.autoCount} automático(s) após 72h` : ''}</p>
                          </div>
                          <div className="bg-white border border-slate-100 rounded-3xl p-6">
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Clientes que usaram</p>
                              <p className="text-3xl font-black text-ocean-950" data-testid="impact-customers">{impact.customers}</p>
                              <p className="text-[11px] text-slate-400 font-bold mt-1">pessoas diferentes</p>
                          </div>
                          <div className="bg-amber-50 border border-amber-100 rounded-3xl p-6">
                              <p className="text-[10px] font-black text-amber-700 uppercase tracking-widest mb-1">Aguardando uso</p>
                              <p className="text-3xl font-black text-amber-600" data-testid="impact-pending">{impact.pendingCount}</p>
                              <p className="text-[11px] text-amber-700/80 font-bold mt-1">{formatBRL(impact.pendingValue)} a usar{impact.awaitingCount > 0 ? ` · ${impact.awaitingCount} aguardando a sua confirmação` : ''}</p>
                          </div>
                      </div>
                  );
              })()}

              <div className="space-y-6">
                  {redemptions.length === 0 ? (
                      <div className="text-center py-20 bg-slate-50 rounded-[3rem] border border-dashed border-slate-200">
                          <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-sm">
                             <QrCode size={40} className="text-slate-300" />
                          </div>
                          <h3 className="text-xl font-black text-ocean-950 mb-2">Sem Resgates no Momento</h3>
                          <p className="text-slate-400 text-sm max-w-xs mx-auto">Assim que seus clientes começarem a resgatar seus cupons, eles aparecerão aqui para validação.</p>
                      </div>
                  ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                          {[...redemptions].sort((a,b) => (b.redeemedAt || '').localeCompare(a.redeemedAt || '')).map(redemption => (
                              <div key={redemption.id} className={`p-8 rounded-[2.5rem] border transition-all ${redemption.status === 'USED' ? 'bg-slate-50 border-slate-100 opacity-60' : 'bg-white border-ocean-100 shadow-xl shadow-ocean-600/5 ring-1 ring-ocean-50'}`}>
                                  <div className="flex justify-between items-start mb-6">
                                      <div className="space-y-1">
                                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{redemption.userName}</p>
                                          <h3 className="font-black text-lg text-ocean-950 leading-tight">{redemption.couponTitle}</h3>
                                          {currentUser.role === UserRole.SUPER_ADMIN && redemption.companyName && <p className="text-[11px] font-bold text-slate-400">{redemption.companyName}</p>}
                                      </div>
                                      {redemption.status === 'USED' ? (
                                          <div className="bg-green-100 text-green-600 p-2.5 rounded-2xl">
                                              <Check size={20} />
                                          </div>
                                      ) : (
                                          <div className="bg-amber-100 text-amber-600 p-2.5 rounded-2xl animate-pulse">
                                              <Clock size={20} />
                                          </div>
                                      )}
                                  </div>

                                  <div className="space-y-4">
                                      <div className="flex justify-between items-center text-xs">
                                          <span className="text-slate-400 font-bold uppercase tracking-wider">Data</span>
                                          <span className="font-black text-ocean-900">{new Date(redemption.redeemedAt).toLocaleDateString('pt-BR')}</span>
                                      </div>
                                      <div className="flex justify-between items-center text-xs">
                                          <span className="text-slate-400 font-bold uppercase tracking-wider">Desconto dado</span>
                                          <span className="font-black text-emerald-600">{formatBRL(Number(redemption.amountSaved) || 0)}</span>
                                      </div>
                                      <div className="flex justify-between items-center text-xs pb-4 border-b border-slate-50">
                                          <span className="text-slate-400 font-bold uppercase tracking-wider">Status</span>
                                          <span className={`font-black uppercase tracking-widest px-2 py-1 rounded-lg text-[9px] ${redemption.status === 'USED' ? 'bg-green-100 text-green-600' : redemption.status === 'REFUSED' ? 'bg-slate-100 text-slate-500' : 'bg-amber-100 text-amber-600'}`}>
                                              {redemption.status === 'USED' ? (redemption.confirmedBy === 'auto' ? 'Confirmado (automático)' : 'Utilizado') : redemption.status === 'REFUSED' ? 'Não usado' : redemption.usedClaimedAt ? 'Aguardando você' : 'Pendente'}
                                          </span>
                                      </div>
                                      
                                      {redemption.status === 'PENDING' && redemption.usedClaimedAt && (
                                          <div className="pt-2 space-y-3">
                                              <p className="text-[11px] font-bold text-amber-700 leading-relaxed">
                                                  O cliente disse que usou em {new Date(redemption.usedClaimedAt).toLocaleString('pt-BR')}. Se você não responder em 72 horas, confirmamos automaticamente.
                                              </p>
                                              <div className="grid grid-cols-2 gap-2">
                                                  <button onClick={() => handleDecideRedemption(redemption.id, 'confirm')} disabled={isValidatingRedemption} className="bg-ocean-600 text-white font-black py-3.5 rounded-xl text-[11px] uppercase tracking-widest disabled:opacity-50">Confirmar</button>
                                                  <button onClick={() => handleDecideRedemption(redemption.id, 'refuse')} disabled={isValidatingRedemption} className="bg-slate-100 text-slate-600 font-black py-3.5 rounded-xl text-[11px] uppercase tracking-widest disabled:opacity-50">Não foi usado</button>
                                              </div>
                                          </div>
                                      )}

                                      {redemption.status === 'PENDING' && (
                                          <div className="pt-2">
                                              <p className="text-[10px] font-black text-ocean-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                                                  <Key size={12} /> Código de Validação
                                              </p>
                                              <div className="flex items-center gap-2">
                                                  <input 
                                                      type="text" 
                                                      maxLength={6}
                                                      placeholder="6 dígitos"
                                                      className="bg-slate-50 border border-slate-100 rounded-xl px-4 py-3.5 text-lg font-mono font-black w-32 focus:ring-2 focus:ring-ocean-500 outline-none shadow-inner"
                                                      id={`verify-${redemption.id}`}
                                                  />
                                                  <button 
                                                      onClick={async () => {
                                                          const input = document.getElementById(`verify-${redemption.id}`) as HTMLInputElement;
                                                          if (input.value.length === 6) {
                                                              await handleValidateRedemptionAction(redemption.id, input.value);
                                                          } else {
                                                              notify('error', "Insira o código de 6 dígitos.");
                                                          }
                                                      }}
                                                      disabled={isValidatingRedemption}
                                                      className="flex-1 bg-ocean-600 text-white font-black py-4 rounded-xl shadow-lg shadow-ocean-600/20 active:scale-95 transition-all text-xs uppercase tracking-widest disabled:opacity-50 h-full flex items-center justify-center font-bold"
                                                  >
                                                      {isValidatingRedemption ? <Loader2 className="animate-spin h-5 w-5" /> : "Validar"}
                                                  </button>
                                              </div>
                                          </div>
                                      )}
                                      
                                      {redemption.status === 'USED' && redemption.validatedAt && (
                                          <div className="pt-2 text-[10px] text-slate-400 font-bold flex items-center gap-2">
                                              <CheckCircle2 size={12} className="text-green-500" />
                                              <span>{redemption.confirmedBy === 'auto' ? 'Confirmado automaticamente' : 'Validado'} em {new Date(redemption.validatedAt).toLocaleString('pt-BR')}</span>
                                          </div>
                                      )}
                                  </div>
                              </div>
                          ))}
                      </div>
                  )}
              </div>
          </div>
      )}

      {view === 'GOOGLE_DRIVE' && (
          <GoogleDriveManager />
      )}

      {promotingUser && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
              <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95">
                  <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                      <div>
                          <h3 className="text-xl font-black text-ocean-950">Atribuir Plano Comercial</h3>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Usuário: {promotingUser.name}</p>
                      </div>
                      <button onClick={() => setPromotingUser(null)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                          <X size={24} className="text-slate-400" />
                      </button>
                  </div>
                  
                  <div className="p-8 space-y-6">
                      <div className="space-y-4">
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                              Selecione o Plano da Empresa
                          </label>
                          <div className="grid grid-cols-1 gap-3 max-h-[300px] overflow-y-auto">
                              {plans.map(p => (
                                  <button
                                      key={p.id}
                                      type="button"
                                      onClick={() => setSelectedPlanForUser(p.id)}
                                      className={`p-5 rounded-2xl border-2 text-left transition-all flex justify-between items-center ${selectedPlanForUser === p.id ? 'border-ocean-600 bg-ocean-50/50 shadow-md' : 'border-slate-100 hover:border-slate-200 bg-slate-50/50'}`}
                                  >
                                      <div>
                                          <p className="font-black text-sm text-ocean-950 uppercase">{p.name}</p>
                                          <p className="text-[10px] font-bold text-slate-400 uppercase mt-0.5">
                                              R$ {p.price.toFixed(2)}/mês · {periodLabel(p.period)}
                                          </p>
                                      </div>
                                      {selectedPlanForUser === p.id && (
                                          <div className="bg-ocean-600 p-1.5 rounded-full text-white">
                                              <Check size={14} />
                                          </div>
                                      )}
                                  </button>
                              ))}
                              {plans.length === 0 && (
                                  <p className="text-sm font-bold text-slate-400 text-center py-4">Nenhum plano cadastrado</p>
                              )}
                          </div>
                      </div>
                  </div>

                  <div className="p-8 bg-slate-50 flex gap-3">
                      <button 
                          onClick={() => setPromotingUser(null)}
                          className="flex-1 px-6 py-4 bg-white border border-slate-200 text-slate-500 font-black rounded-2xl text-xs hover:bg-slate-100 transition-all uppercase tracking-wider"
                      >
                          CANCELAR
                      </button>
                      <button 
                          onClick={async () => {
                              if (!selectedPlanForUser) {
                                  notify('error', 'Por favor, selecione um plano!');
                                  return;
                              }
                              setActionLoading('promoting');
                              try {
                                  const { updateUser } = await import('../services/dataService');
                                  await updateUser({ 
                                      ...promotingUser, 
                                      role: UserRole.COMPANY, 
                                      plan: selectedPlanForUser,
                                      permissions: {
                                          canCreateBusiness: true,
                                          canManageBusiness: true,
                                          canCreateCoupons: true
                                      }
                                  });
                                  notify('success', `${promotingUser.name} agora é uma Empresa com o plano selecionado!`);
                                  setPromotingUser(null);
                                  refreshData();
                              } catch (error: any) {
                                  console.error(error);
                                  notify('error', 'Erro ao promover usuário: ' + (error.message || ''));
                              } finally {
                                  setActionLoading(null);
                              }
                          }}
                          disabled={actionLoading === 'promoting' || !selectedPlanForUser}
                          className="flex-1 px-6 py-4 bg-ocean-600 text-white font-black rounded-2xl text-xs shadow-lg shadow-ocean-600/20 flex items-center justify-center gap-2 hover:bg-ocean-700 transition-all uppercase tracking-wider disabled:opacity-50"
                      >
                          {actionLoading === 'promoting' ? <Loader2 className="animate-spin" size={16}/> : <Check size={16} />} CONFIRMAR
                      </button>
                  </div>
              </div>
          </div>
      )}
      </div>
    </div>
  );
};

const HighlightsManager: React.FC<{ highlights: HomeHighlight[]; onBack: () => void; onRefresh: () => void }> = ({ highlights, onBack, onRefresh }) => {
    const [isSaving, setIsSaving] = useState(false);
    const [editingHighlight, setEditingHighlight] = useState<Partial<HomeHighlight> | null>(null);
    const { notify, confirm } = useNotification();

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingHighlight) return;
        setIsSaving(true);
        try {
            await saveHomeHighlight(editingHighlight);
            notify('success', "Destaque salvo com sucesso!");
            setEditingHighlight(null);
            onRefresh();
        } catch (err) {
            notify('error', "Erro ao salvar destaque.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (await confirm({ title: 'Excluir Destaque', message: "Deseja excluir este destaque?" })) {
            await deleteHomeHighlight(id);
            onRefresh();
        }
    };

    return (
        <div className="bg-white p-6 md:p-12 rounded-[3rem] shadow-xl border border-slate-100 animate-in slide-in-from-bottom-6 space-y-8">
            <div className="flex justify-between items-center">
                <button onClick={onBack} className="flex items-center gap-2 text-ocean-600 font-black text-xs uppercase">
                    <ChevronLeft size={16} /> Voltar
                </button>
                <div className="flex flex-wrap gap-2 justify-end">
                    {[
                        { title: 'Mercado Livre', description: 'Leve na mala: protetor solar, snorkel e mais', imageUrl: 'https://lagosgo.com.br/brand/parceiros/leve-na-mala.png' },
                        { title: 'Magazine Luiza', description: 'Ofertas para a sua viagem', imageUrl: 'https://lagosgo.com.br/brand/parceiros/ofertas-viagem.png' },
                    ].filter(p => !highlights.some(h => h.title === p.title)).map(p => (
                        <button key={p.title} data-testid={`highlight-preset-${p.title}`}
                            onClick={() => setEditingHighlight({ ...p, buttonText: 'Ver ofertas', buttonLink: affiliateLinkForBanner(p.title) || '', order: highlights.length, active: true, partner: true })}
                            className="bg-ocean-50 text-ocean-600 px-5 py-3 rounded-2xl font-black text-xs flex items-center gap-2">
                            <Plus size={16} /> {p.title.toUpperCase()}
                        </button>
                    ))}
                    <button 
                        onClick={() => setEditingHighlight({ title: '', description: '', imageUrl: '', buttonText: '', buttonLink: '', order: highlights.length, active: true })}
                        className="bg-ocean-600 text-white px-6 py-3 rounded-2xl font-black text-xs shadow-lg flex items-center gap-2"
                    >
                        <Plus size={18} /> NOVO DESTAQUE
                    </button>
                </div>
            </div>

            <div className="space-y-6">
                <h2 className="text-3xl font-black text-ocean-950">Destaques da Home</h2>
                <p className="text-slate-500 text-sm">Gerencie até 4 destaques que aparecerão no carrossel da página inicial.</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {highlights.map(h => (
                        <div key={h.id} className="bg-slate-50 p-6 rounded-3xl border border-slate-100 flex gap-4 items-start">
                            <div className="w-24 h-24 rounded-2xl overflow-hidden bg-slate-200 shrink-0">
                                <img src={h.imageUrl} className="w-full h-full object-cover" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex justify-between items-start">
                                    <h4 className="font-black text-ocean-950 truncate">{h.title}</h4>
                                    <span className={`text-[10px] font-black px-2 py-0.5 rounded ${h.active ? 'bg-green-100 text-green-600' : 'bg-slate-200 text-slate-500'}`}>
                                        {h.active ? 'ATIVO' : 'INATIVO'}
                                    </span>
                                </div>
                                <p className="text-xs text-slate-500 line-clamp-2 mt-1">{h.description}</p>
                                <div className="flex gap-2 mt-4">
                                    <button onClick={() => setEditingHighlight(h)} className="text-ocean-600 font-black text-[10px] uppercase hover:underline">Editar</button>
                                    <button onClick={() => handleDelete(h.id)} className="text-red-500 font-black text-[10px] uppercase hover:underline">Excluir</button>
                                </div>
                            </div>
                        </div>
                    ))}
                    {highlights.length === 0 && (
                        <div className="col-span-full py-12 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-3xl">
                            Nenhum destaque cadastrado.
                        </div>
                    )}
                </div>
            </div>

            {editingHighlight && (
                <div className="fixed inset-0 bg-ocean-950/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-8 border-b border-slate-100 flex justify-between items-center">
                            <h3 className="text-xl font-black text-ocean-950 uppercase tracking-tight">Configurar Destaque</h3>
                            <button onClick={() => setEditingHighlight(null)} className="text-slate-400 hover:text-ocean-600 transition-colors">
                                <X size={24} />
                            </button>
                        </div>
                        <form onSubmit={handleSave} className="p-8 space-y-6 max-h-[70vh] overflow-y-auto">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="col-span-full">
                                    <ImageUpload 
                                        label="Imagem de Fundo" 
                                        currentImage={editingHighlight.imageUrl} 
                                        onImageSelect={img => setEditingHighlight({...editingHighlight, imageUrl: img})} 
                                    />
                                </div>
                                <div className="col-span-full">
                                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Título do Destaque</label>
                                    <input 
                                        required 
                                        className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none focus:ring-2 focus:ring-ocean-500" 
                                        value={editingHighlight.title} 
                                        onChange={e => setEditingHighlight({...editingHighlight, title: e.target.value})} 
                                    />
                                </div>
                                <div className="col-span-full">
                                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Descrição</label>
                                    <textarea 
                                        required 
                                        className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 text-sm outline-none focus:ring-2 focus:ring-ocean-500" 
                                        rows={3}
                                        value={editingHighlight.description} 
                                        onChange={e => setEditingHighlight({...editingHighlight, description: e.target.value})} 
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Texto do Botão</label>
                                    <input 
                                        required 
                                        className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none focus:ring-2 focus:ring-ocean-500" 
                                        value={editingHighlight.buttonText} 
                                        onChange={e => setEditingHighlight({...editingHighlight, buttonText: e.target.value})} 
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Link do Botão</label>
                                    <input 
                                        required 
                                        className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none focus:ring-2 focus:ring-ocean-500" 
                                        placeholder="Ex: /guia ou https://..."
                                        value={editingHighlight.buttonLink} 
                                        onChange={e => setEditingHighlight({...editingHighlight, buttonLink: e.target.value})} 
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Ordem</label>
                                    <input 
                                        type="number"
                                        className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none focus:ring-2 focus:ring-ocean-500" 
                                        value={editingHighlight.order} 
                                        onChange={e => setEditingHighlight({...editingHighlight, order: parseInt(e.target.value)})} 
                                    />
                                </div>
                                <div className="col-span-full" data-testid="highlight-cities">
                                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Aparece em quais cidades? (nenhuma marcada = todas)</label>
                                    <div className="flex flex-wrap gap-2">
                                        {REGION_MUNICIPALITIES.map(m => {
                                            const on = (editingHighlight.cities || []).includes(m.id);
                                            return (
                                                <button key={m.id} type="button"
                                                    onClick={() => setEditingHighlight({...editingHighlight, cities: on ? (editingHighlight.cities || []).filter(x => x !== m.id) : [...(editingHighlight.cities || []), m.id]})}
                                                    className={`px-3 py-2 rounded-full text-xs font-black border ${on ? 'bg-ocean-600 text-white border-ocean-600' : 'bg-white text-slate-600 border-slate-200'}`}>{m.name}</button>
                                            );
                                        })}
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 pt-6">
                                    <button 
                                        type="button"
                                        onClick={() => setEditingHighlight({...editingHighlight, active: !editingHighlight.active})}
                                        className={`w-12 h-6 rounded-full transition-all relative ${editingHighlight.active ? 'bg-ocean-600' : 'bg-slate-300'}`}
                                    >
                                        <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${editingHighlight.active ? 'left-7' : 'left-1'}`} />
                                    </button>
                                    <span className="text-xs font-black text-ocean-950 uppercase">Destaque Ativo</span>
                                </div>
                            </div>
                            <div className="pt-6 flex gap-4">
                                <button 
                                    type="button" 
                                    onClick={() => setEditingHighlight(null)}
                                    className="flex-1 px-6 py-4 rounded-2xl font-black text-xs text-slate-500 bg-slate-100"
                                >
                                    CANCELAR
                                </button>
                                <button 
                                    type="submit" 
                                    disabled={isSaving}
                                    className="flex-[2] px-6 py-4 rounded-2xl font-black text-xs text-white bg-ocean-600 shadow-lg shadow-ocean-600/20 flex items-center justify-center gap-2"
                                >
                                    {isSaving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />} SALVAR DESTAQUE
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

const LocationsManager: React.FC<{ cities: City[]; neighborhoods: Neighborhood[]; onBack: () => void; onRefresh: () => void }> = ({ cities, neighborhoods, onBack, onRefresh }) => {
    const [isSaving, setIsSaving] = useState(false);
    const [editingCity, setEditingCity] = useState<Partial<City> | null>(null);
    const [editingNeighborhood, setEditingNeighborhood] = useState<Partial<Neighborhood> | null>(null);
    const { notify, confirm } = useNotification();

    const handleSaveCity = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingCity) return;
        setIsSaving(true);
        try {
            await saveCity(editingCity as City);
            notify('success', "Cidade salva com sucesso!");
            setEditingCity(null);
            onRefresh();
        } catch (err) {
            notify('error', "Erro ao salvar cidade.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleSaveNeighborhood = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingNeighborhood) return;
        setIsSaving(true);
        try {
            await saveNeighborhood(editingNeighborhood as Neighborhood);
            notify('success', "Bairro salvo com sucesso!");
            setEditingNeighborhood(null);
            onRefresh();
        } catch (err) {
            notify('error', "Erro ao salvar bairro.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteCity = async (id: string) => {
        if (await confirm({ 
            title: 'Excluir Cidade', 
            message: "Atenção: Ao excluir esta cidade, TODOS os bairros vinculados a ela também serão excluídos permanentemente. Deseja continuar?",
            type: 'danger'
        })) {
            await deleteCity(id);
            onRefresh();
        }
    };

    const handleDeleteNeighborhood = async (id: string) => {
        if (await confirm({ title: 'Excluir Bairro', message: "Deseja excluir este bairro?" })) {
            await deleteNeighborhood(id);
            onRefresh();
        }
    };

    return (
        <div className="bg-white p-6 md:p-12 rounded-[3rem] shadow-xl border border-slate-100 animate-in slide-in-from-bottom-6 space-y-8">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <button onClick={onBack} className="flex items-center gap-2 text-ocean-600 font-black text-xs uppercase">
                    <ChevronLeft size={16} /> Voltar
                </button>
                <div className="flex flex-wrap gap-3 w-full sm:w-auto">
                    <button 
                        onClick={() => setEditingCity({ name: '', active: true })}
                        className="flex-1 sm:flex-none bg-emerald-600 text-white px-4 py-3 rounded-2xl font-black text-[10px] shadow-lg flex items-center justify-center gap-2"
                    >
                        <Plus size={16} /> NOVA CIDADE
                    </button>
                    <button 
                        onClick={() => setEditingNeighborhood({ name: '', cityId: '', active: true })}
                        className="flex-1 sm:flex-none bg-emerald-600 text-white px-4 py-3 rounded-2xl font-black text-[10px] shadow-lg flex items-center justify-center gap-2"
                    >
                        <Plus size={16} /> NOVO BAIRRO
                    </button>
                </div>
            </div>

            <div className="space-y-6">
                <h2 className="text-3xl font-black text-ocean-950">Locais</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                        <h3 className="text-xl font-black text-ocean-950 mb-4">Cidades</h3>
                        <div className="space-y-4">
                            {cities.map(c => (
                                <div key={c.id} className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex justify-between items-center">
                                    <span className="font-bold">{c.name}</span>
                                    <div className="flex gap-2">
                                        <button onClick={() => setEditingCity(c)} className="text-ocean-600 font-black text-[10px] uppercase hover:underline">Editar</button>
                                        <button onClick={() => handleDeleteCity(c.id)} className="text-red-500 font-black text-[10px] uppercase hover:underline">Excluir</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div>
                        <h3 className="text-xl font-black text-ocean-950 mb-4">Bairros</h3>
                        <div className="space-y-4">
                            {neighborhoods.map(n => (
                                <div key={n.id} className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex justify-between items-center">
                                    <span className="font-bold">{n.name} <span className="text-slate-400 text-xs">({cities.find(c => c.id === n.cityId)?.name})</span></span>
                                    <div className="flex gap-2">
                                        <button onClick={() => setEditingNeighborhood(n)} className="text-ocean-600 font-black text-[10px] uppercase hover:underline">Editar</button>
                                        <button onClick={() => handleDeleteNeighborhood(n.id)} className="text-red-500 font-black text-[10px] uppercase hover:underline">Excluir</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Modals for editing city/neighborhood */}
            {editingCity && (
                <div className="fixed inset-0 bg-ocean-950/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl p-8 space-y-6">
                        <h3 className="text-xl font-black text-ocean-950">Configurar Cidade</h3>
                        <form onSubmit={handleSaveCity} className="space-y-4">
                            <input required className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm" placeholder="Nome da Cidade" value={editingCity.name} onChange={e => setEditingCity({...editingCity, name: e.target.value})} />
                            <div className="flex gap-4">
                                <button type="button" onClick={() => setEditingCity(null)} className="flex-1 px-6 py-4 rounded-2xl font-black text-xs text-slate-500 bg-slate-100">CANCELAR</button>
                                <button type="submit" disabled={isSaving} className="flex-1 px-6 py-4 rounded-2xl font-black text-xs text-white bg-emerald-600">SALVAR</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {editingNeighborhood && (
                <div className="fixed inset-0 bg-ocean-950/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl p-8 space-y-6">
                        <h3 className="text-xl font-black text-ocean-950">Configurar Bairro</h3>
                        <form onSubmit={handleSaveNeighborhood} className="space-y-4">
                            <div>
                                <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Nome do Bairro</label>
                                <input required className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm" placeholder="Nome do Bairro" value={editingNeighborhood.name} onChange={e => setEditingNeighborhood({...editingNeighborhood, name: e.target.value})} />
                            </div>
                            <div>
                                <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Cidade Pertencente</label>
                                <select 
                                    required 
                                    className="w-full bg-slate-50 p-4 rounded-xl border border-slate-100 font-bold text-sm outline-none"
                                    value={editingNeighborhood.cityId}
                                    onChange={e => setEditingNeighborhood({...editingNeighborhood, cityId: e.target.value})}
                                >
                                    <option value="">Selecione a Cidade</option>
                                    {cities.map(c => (
                                        <option key={c.id} value={c.id}>{c.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex gap-4 pt-4">
                                <button type="button" onClick={() => setEditingNeighborhood(null)} className="flex-1 px-6 py-4 rounded-2xl font-black text-xs text-slate-500 bg-slate-100 hover:bg-slate-200 transition-colors">CANCELAR</button>
                                <button type="submit" disabled={isSaving} className="flex-1 px-6 py-4 rounded-2xl font-black text-xs text-white bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-600/20 transition-all">
                                    {isSaving ? <Loader2 size={16} className="animate-spin mx-auto" /> : "SALVAR"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

const CollectionsManager: React.FC<{ collections: any[]; businesses: BusinessProfile[]; onBack: () => void; onRefresh: () => void }> = ({ collections, businesses, onBack, onRefresh }) => {
    const [isSaving, setIsSaving] = useState(false);
    const [editingCollection, setEditingCollection] = useState<any | null>(null);
    const [businessSearch, setBusinessSearch] = useState("");
    const { notify, confirm } = useNotification();

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingCollection) return;
        setIsSaving(true);
        try {
            await saveCollection(editingCollection);
            notify('success', 'Coleção salva com sucesso!');
            setEditingCollection(null);
            onRefresh();
        } catch (error) {
            console.error("Erro ao salvar coleção:", error);
            notify('error', 'Erro ao salvar coleção.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (await confirm({title: 'Excluir Coleção', message: 'Tem certeza que deseja excluir esta coleção?', type: 'danger'})) {
            try {
                await deleteCollection(id);
                notify('success', 'Coleção excluída.');
                onRefresh();
            } catch (error) {
                notify('error', 'Erro ao excluir.');
            }
        }
    };

    const toggleBusiness = (businessId: string) => {
        if (!editingCollection) return;
        const currentIds = editingCollection.businessIds || [];
        const newIds = currentIds.includes(businessId) 
            ? currentIds.filter((id: string) => id !== businessId)
            : [...currentIds, businessId];
        setEditingCollection({ ...editingCollection, businessIds: newIds });
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                    <button onClick={onBack} className="p-3 bg-white rounded-2xl shadow-sm border border-slate-100 text-slate-400 hover:text-ocean-600 transition-colors">
                        <ChevronLeft size={20} />
                    </button>
                    <div>
                        <h2 className="text-2xl font-black text-ocean-950 tracking-tight">Coleções</h2>
                        <p className="text-sm font-medium text-slate-500">Gerencie as coleções em destaque</p>
                    </div>
                </div>
                <button onClick={() => setEditingCollection({ title: '', description: '', coverImage: '', businessIds: [], order: 0, active: true, themeColor: '#1e3a8a', gradientOpacity: 0.8 })} className="bg-ocean-600 text-white px-6 py-4 rounded-2xl font-black text-xs shadow-lg shadow-ocean-600/20 active:scale-95 transition-all flex items-center gap-2">
                    <Plus size={16} /> NOVA COLEÇÃO
                </button>
            </div>

            {editingCollection ? (
                <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100">
                    <h3 className="text-xl font-black text-ocean-950 mb-6">{editingCollection.id ? 'Editar Coleção' : 'Nova Coleção'}</h3>
                    <form onSubmit={handleSave} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2">Título</label>
                                    <input required className="w-full bg-slate-50 p-4 rounded-2xl border border-slate-100 font-bold text-sm text-ocean-950 focus:ring-2 focus:ring-ocean-500 outline-none transition-all" value={editingCollection.title} onChange={e => setEditingCollection({...editingCollection, title: e.target.value})} />
                                </div>
                                <div>
                                    <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2">Descrição</label>
                                    <textarea className="w-full bg-slate-50 p-4 rounded-2xl border border-slate-100 font-bold text-sm text-ocean-950 focus:ring-2 focus:ring-ocean-500 outline-none transition-all resize-none h-24" value={editingCollection.description} onChange={e => setEditingCollection({...editingCollection, description: e.target.value})} />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2">Ordem</label>
                                        <input type="number" className="w-full bg-slate-50 p-4 rounded-2xl border border-slate-100 font-bold text-sm text-ocean-950 focus:ring-2 focus:ring-ocean-500 outline-none transition-all" value={editingCollection.order} onChange={e => setEditingCollection({...editingCollection, order: parseInt(e.target.value) || 0})} />
                                    </div>
                                    <div className="flex items-center gap-3 pt-8">
                                        <input type="checkbox" id="active" className="w-5 h-5 rounded border-slate-300 text-ocean-600 focus:ring-ocean-500" checked={editingCollection.active} onChange={e => setEditingCollection({...editingCollection, active: e.target.checked})} />
                                        <label htmlFor="active" className="text-sm font-bold text-slate-700 cursor-pointer">Ativo</label>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2">Cor de Fundo (Hex)</label>
                                        <input type="color" className="w-full h-12 bg-slate-50 rounded-2xl border border-slate-100 cursor-pointer" value={editingCollection.themeColor || '#1e3a8a'} onChange={e => setEditingCollection({...editingCollection, themeColor: e.target.value})} />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2">Opacidade (0 a 1)</label>
                                        <input type="number" step="0.1" min="0" max="1" className="w-full bg-slate-50 p-3 rounded-2xl border border-slate-100 font-bold text-sm text-ocean-950 focus:ring-2 focus:ring-ocean-500 outline-none transition-all" value={editingCollection.gradientOpacity != null ? editingCollection.gradientOpacity : 0.8} onChange={e => setEditingCollection({...editingCollection, gradientOpacity: parseFloat(e.target.value) || 0})} />
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2">Imagem de Capa</label>
                                <ImageUpload currentImage={editingCollection.coverImage} onImageSelect={(url) => setEditingCollection({...editingCollection, coverImage: url})} />
                            </div>
                        </div>

                        <div>
                            <div className="flex justify-between items-center mb-2">
                                <label className="block text-xs font-black text-slate-400 uppercase tracking-wider">Empresas na Coleção ({(editingCollection.businessIds || []).length})</label>
                                <input 
                                    type="text" 
                                    placeholder="Buscar empresa..." 
                                    className="bg-slate-50 border border-slate-200 text-xs px-3 py-1.5 rounded-lg outline-none focus:ring-1 focus:ring-ocean-500 w-48"
                                    value={businessSearch}
                                    onChange={e => setBusinessSearch(e.target.value)}
                                />
                            </div>
                            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 max-h-64 overflow-y-auto">
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                    {businesses
                                        .filter(b => b.name.toLowerCase().includes(businessSearch.toLowerCase()) || editingCollection.businessIds?.includes(b.id))
                                        .map(b => (
                                        <label key={b.id} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${editingCollection.businessIds?.includes(b.id) ? 'bg-ocean-50 border-ocean-200' : 'bg-white border-slate-200 hover:bg-slate-50'}`}>
                                            <input type="checkbox" className="w-4 h-4 rounded border-slate-300 text-ocean-600 focus:ring-ocean-500" checked={editingCollection.businessIds?.includes(b.id)} onChange={() => toggleBusiness(b.id)} />
                                            <div className="flex items-center gap-2 overflow-hidden">
                                                {b.coverImage && <img src={b.coverImage} alt="" className="w-6 h-6 rounded-full object-cover shrink-0" />}
                                                <span className="text-xs font-bold text-slate-700 truncate">{b.name}</span>
                                            </div>
                                        </label>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-4 pt-6 border-t border-slate-100">
                            <button type="button" onClick={() => setEditingCollection(null)} className="px-8 py-4 rounded-2xl font-black text-xs text-slate-500 bg-slate-100 hover:bg-slate-200 transition-colors">CANCELAR</button>
                            <button type="submit" disabled={isSaving} className="px-8 py-4 rounded-2xl font-black text-xs text-white bg-ocean-600 hover:bg-ocean-700 shadow-lg shadow-ocean-600/20 flex items-center gap-2 transition-all">
                                {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} SALVAR
                            </button>
                        </div>
                    </form>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {collections.map(col => (
                        <div key={col.id} className={`bg-white rounded-[2rem] overflow-hidden shadow-sm border transition-all ${col.active !== false ? 'border-slate-100 hover:shadow-md' : 'border-slate-200 opacity-60'}`}>
                            <div className="h-40 relative">
                                {col.coverImage ? (
                                    <img src={col.coverImage} alt={col.title} className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full bg-slate-100 flex items-center justify-center">
                                        <ImageIcon size={32} className="text-slate-300" />
                                    </div>
                                )}
                                <div className="absolute top-4 right-4 flex gap-2">
                                    <button onClick={() => setEditingCollection(col)} className="p-2 bg-white/90 backdrop-blur-sm text-ocean-600 rounded-xl hover:bg-white transition-colors shadow-sm">
                                        <PenTool size={16} />
                                    </button>
                                    <button onClick={() => handleDelete(col.id)} className="p-2 bg-white/90 backdrop-blur-sm text-red-500 rounded-xl hover:bg-white transition-colors shadow-sm">
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                                {col.active === false && (
                                    <div className="absolute top-4 left-4 bg-slate-800 text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest">
                                        Inativo
                                    </div>
                                )}
                            </div>
                            <div className="p-6">
                                <h3 className="text-lg font-black text-ocean-950 mb-1">{col.title}</h3>
                                <p className="text-sm text-slate-500 line-clamp-2 mb-4">{col.description}</p>
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-slate-400 bg-slate-100 px-3 py-1 rounded-lg">
                                        {(col.businessIds || []).length} empresas
                                    </span>
                                    <span className="text-xs font-bold text-slate-400">
                                        Ordem: {col.order}
                                    </span>
                                </div>
                            </div>
                        </div>
                    ))}
                    {collections.length === 0 && (
                        <div className="col-span-full py-12 text-center bg-white rounded-[2.5rem] border border-slate-100 border-dashed">
                            <Layers size={48} className="mx-auto text-slate-300 mb-4" />
                            <h3 className="text-lg font-black text-slate-700 mb-2">Nenhuma coleção</h3>
                            <p className="text-slate-500 text-sm mb-6 max-w-md mx-auto">Crie coleções para agrupar empresas e destacar na página inicial do guia.</p>
                            <button onClick={() => setEditingCollection({ title: '', description: '', coverImage: '', businessIds: [], order: 0, active: true })} className="bg-ocean-600 text-white px-6 py-3 rounded-xl font-black text-xs shadow-lg shadow-ocean-600/20 inline-flex items-center gap-2">
                                <Plus size={16} /> CRIAR PRIMEIRA COLEÇÃO
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

const PaymentSettingsManager: React.FC<{ settings: PaymentSettings; setSettings: (s: PaymentSettings) => void; onSave: () => void; isSaving: boolean; onBack: () => void }> = ({ onBack }) => {
    // Quem liga a cobrança é o servidor (variáveis da Vercel), não um botão: mostramos o estado real.
    const [health, setHealth] = useState<{ paymentsEnabled?: boolean; paymentsEnv?: string } | null | 'error'>(null);
    useEffect(() => {
        let alive = true;
        fetch('/api/health').then(r => r.json()).then(j => alive && setHealth(j)).catch(() => alive && setHealth('error'));
        return () => { alive = false; };
    }, []);
    const on = typeof health === 'object' && health?.paymentsEnabled;
    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex items-center gap-4 mb-8">
                <button onClick={onBack} className="p-3 bg-white rounded-2xl shadow-sm border border-slate-100 text-slate-400 hover:text-ocean-600 transition-colors">
                    <ChevronLeft size={20} />
                </button>
                <div>
                    <h2 className="text-2xl font-black text-ocean-950 tracking-tight">Configurações de Pagamento</h2>
                    <p className="text-sm font-medium text-slate-500">Integração com o Asaas (PIX, boleto e cartão)</p>
                </div>
            </div>

            <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100 space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-6">
                        <div className="flex items-center justify-between p-6 bg-slate-50 rounded-3xl border border-slate-100" data-testid="payment-status">
                            <div>
                                <h3 className="font-black text-ocean-950">Cobrança online (Asaas)</h3>
                                <p className="text-xs text-slate-500 font-bold">Estado real no servidor</p>
                            </div>
                            <span className={`text-xs font-black px-4 py-2 rounded-full ${on ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                                {health === null ? 'Verificando…' : health === 'error' ? 'Sem resposta' : on ? `Ativa (${health.paymentsEnv === 'production' ? 'produção' : 'teste'})` : 'Desligada'}
                            </span>
                        </div>

                        <div className="p-6 bg-amber-50 rounded-3xl border border-amber-100">
                            <h3 className="font-black text-amber-950">Como ligar a cobrança</h3>
                            <p className="text-xs text-amber-800 font-bold mt-1 leading-relaxed">
                                Não existe botão aqui de propósito: a cobrança só liga no servidor, com
                                PAYMENTS_ENABLED=true, ASAAS_API_KEY e ASAAS_WEBHOOK_TOKEN na Vercel (veja docs/PAGAMENTOS.md).
                                Enquanto estiver desligada, os planos são atribuídos manualmente pelo administrador na lista de empresas.
                                Webhook do Asaas: https://SEU_DOMINIO/api/webhook.
                            </p>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="p-6 bg-blue-50 rounded-3xl border border-blue-100">
                            <h4 className="font-black text-blue-900 text-sm mb-2 flex items-center gap-2">
                                <ShieldCheck size={16} /> Informações de Segurança
                            </h4>
                            <p className="text-xs text-blue-700 leading-relaxed font-medium">
                                Nenhum plano pago é liberado sem confirmação de pagamento validada no servidor
                                ou sem ação explícita de um administrador.
                            </p>
                        </div>
                        
                        <div className="p-6 bg-purple-50 rounded-3xl border border-purple-100">
                            <h4 className="font-black text-purple-900 text-sm mb-2 flex items-center gap-2">
                                <Zap size={16} /> Webhook
                            </h4>
                            <p className="text-xs text-purple-700 leading-relaxed font-medium">
                                O Webhook é essencial para que o sistema saiba quando um pagamento foi aprovado e ative o plano automaticamente.
                            </p>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
};
