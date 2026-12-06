
import { canOrder, whatsappNumber } from '../services/orderModel';
import { addPlanPeriod, brl, periodLabel, planTotal, CANCEL_WINDOW_TITLE, CANCEL_WINDOW_TEXT } from '../services/planRules';
import React, { useState, useEffect } from 'react';
import { User, UserRole, BusinessProfile, PricingPlan, AppAmenity, DEFAULT_AMENITIES } from '../types';
import { AmenityPicker } from '../components/AmenityPicker';
import { amenityAppliesTo, businessKind, placeTypes } from '../data/amenityCatalog';
import { getCategories, saveBusiness, promoteSelfToCompany, getCities, getNeighborhoods, getPricingPlans, getAmenities } from '../services/dataService';
import { LocationPicker, type LocationSource } from '../components/LocationPicker';
import { PinStatus } from '../components/PinStatus';
import { buildAddressQuery, isValidLatLng } from '../services/geoRules';
import { Store, ArrowLeft, Loader2, CheckCircle2, MapPin, Phone, Info, Zap, Check, X, ShieldCheck } from 'lucide-react';
import { useNotification } from '../components/NotificationSystem';
import { ImageUpload } from '../components/ImageUpload';
import { cadastroHint, journeySteps } from '../services/planJourney';
import { loadFunnel, trackFunnel, type FunnelRecord } from '../services/planFunnel';

interface CreateBusinessProps {
    currentUser: User;
    onNavigate: (page: string) => void;
}

export const CreateBusiness: React.FC<CreateBusinessProps> = ({ currentUser, onNavigate }) => {
    const { notify } = useNotification();
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [selectedPlan, setSelectedPlan] = useState<PricingPlan | null>(null);
    const [plansLoaded, setPlansLoaded] = useState(false);
    // Plano que a pessoa estava conhecendo antes de cadastrar (só para mostrar as vantagens; NÃO vai para o cadastro).
    const [chosenPlan, setChosenPlan] = useState<PricingPlan | null>(null);
    const funnelPrev = React.useRef<FunnelRecord | null>(null);
    const [gallery, setGallery] = useState<string[]>([]);
    const [step, setStep] = useState(1);
    const totalSteps = 4;

    const [categories, setCategories] = useState<any[]>([]);
    const [cities, setCities] = useState<any[]>([]);
    const [neighborhoods, setNeighborhoods] = useState<any[]>([]);
    const [amenityDefs, setAmenityDefs] = useState<AppAmenity[]>(DEFAULT_AMENITIES);
    const [amenities, setAmenities] = useState<string[]>([]);

    useEffect(() => {
        const loadInitialData = async () => {
            const [plans, cats, cts, nbs] = await Promise.all([
                getPricingPlans(),
                getCategories(true),
                getCities(),
                getNeighborhoods()
            ]);
            
            // Só mostra um plano se ele já foi atribuído ao usuário pela equipe.
            // Sem plano atribuído, a entrada é gratuita (parceiros fundadores).
            const userPlan = plans.find(p => p.id === currentUser.plan || p.name === currentUser.plan) || null;
            setSelectedPlan(userPlan);
            try { const pid = sessionStorage.getItem('lagosgo:pendingPlan'); if (pid) setChosenPlan(plans.find(p => p.id === pid) || null); } catch { /* ignore */ }
            setPlansLoaded(true);
            setCategories(cats);
            setCities(cts);
            setNeighborhoods(nbs);
            getAmenities().then(setAmenityDefs).catch(() => {});
        };
        loadInitialData();
    }, [currentUser.plan]);

    const [formData, setFormData] = useState({
        name: '',
        category: 'Gastronomia',
        subcategory: '',
        description: '',
        address: '',
        cityId: '',
        neighborhoodId: '',
        phone: currentUser.phone || '',
        instagram: '',
        coverImage: ''
    });

    const [pin, setPin] = useState<{ lat: number; lng: number; source: LocationSource } | null>(null);

    useEffect(() => {
        if (!chosenPlan) return;
        let alive = true;
        (async () => {
            if (!funnelPrev.current) funnelPrev.current = await loadFunnel(currentUser.id, chosenPlan.id);
            if (!alive) return;
            funnelPrev.current = await trackFunnel(
                { id: currentUser.id, name: currentUser.name, email: currentUser.email },
                { id: chosenPlan.id, name: chosenPlan.name, period: chosenPlan.period, price: chosenPlan.price, total: planTotal(chosenPlan) },
                { step, totalSteps, stage: 'cadastro', prev: funnelPrev.current },
            ) || funnelPrev.current;
        })();
        return () => { alive = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [step, chosenPlan?.id]);

    const nextStep = () => {
        if (step === 1 && !formData.name.trim()) return notify('warning', "Por favor, insira o nome da empresa.");
        if (step === 2 && (!formData.cityId || !formData.neighborhoodId || !formData.address)) return notify('warning', "Por favor, preencha todos os dados de localização.");
        if (step === 2 && !pin) return notify('warning', "Marque o local da empresa no mapa (use \"Estou aqui\" ou busque pelo endereço).");
        setStep(s => Math.min(s + 1, totalSteps));
        window.scrollTo(0, 0);
    };

    const prevStep = () => {
        setStep(s => Math.max(s - 1, 1));
        window.scrollTo(0, 0);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        console.log("Tentativa de submissão - Passo:", step);
        if (step < totalSteps) return nextStep();
        
        const waNumber = whatsappNumber(formData.phone);
        if (!waNumber) { setLoading(false); return notify('warning', 'Informe um WhatsApp válido com DDD, ex.: (22) 99999-9999.'); }
        setLoading(true);
        try {
            let subscriptionEndsAt = undefined;
            if (selectedPlan) {
                const now = new Date();
                if (selectedPlan.hasFreeTrial && selectedPlan.trialDays) {
                    now.setDate(now.getDate() + selectedPlan.trialDays);
                    subscriptionEndsAt = now.toISOString();
                } else {
                    subscriptionEndsAt = addPlanPeriod(selectedPlan.period, now).toISOString();
                }
            }

            const selectedNeighborhood = neighborhoods.find(n => n.id === formData.neighborhoodId);

            const newBiz: BusinessProfile = {
                id: currentUser.id,
                ownerId: currentUser.id,
                name: formData.name,
                category: formData.category,
                subcategory: formData.subcategory || undefined,
                description: formData.description || '',
                coverImage: formData.coverImage,
                gallery: gallery,
                address: formData.address,
                cityId: formData.cityId,
                neighborhoodId: formData.neighborhoodId,
                // Ponto marcado no mapa (GPS, endereço ou pino). Sem ele, o centro do bairro.
                lat: pin?.lat ?? selectedNeighborhood?.lat,
                lng: pin?.lng ?? selectedNeighborhood?.lng,
                ...(pin ? { locationSource: pin.source, locationApprox: false, locationSetAt: new Date().toISOString() } : {}),
                phone: formData.phone,
                // O campo do cadastro é o WhatsApp: grava nos dois, senão o botão "WhatsApp" do perfil nasce sem número.
                whatsapp: formData.phone,
                ...(formData.instagram.trim() ? { instagram: formData.instagram.trim().replace(/^@/, '') } : {}),
                // Só grava o que se aplica ao tipo escolhido (quem trocou de categoria no meio do cadastro).
                amenities: amenities.filter(id => { const d = amenityDefs.find(x => x.id === id); return !d || amenityAppliesTo(d, businessKind({ category: formData.category, subcategory: formData.subcategory, name: formData.name }), placeTypes({ category: formData.category, subcategory: formData.subcategory, name: formData.name })); }),
                openingHours: {},
                rating: 0,
                views: 0,
                shares: 0,
                isClaimed: true,
                status: 'PENDING',
                active: true,
                plan: selectedPlan?.id || '',
                subscriptionEndsAt
            };
            await saveBusiness(newBiz);

            // Papel COMPANY libera o painel da empresa. Plano pago NÃO é ativado aqui:
            // só o administrador (ou o pagamento confirmado no servidor) ativa planos.
            await promoteSelfToCompany();

            notify('success', "Sua empresa foi cadastrada com sucesso! Ela será analisada por nossa equipe antes de ser publicada no guia.");
            setSuccess(true);
            let backToPlan = false;
            try { backToPlan = !!sessionStorage.getItem('lagosgo:pendingPlan'); } catch { /* ignore */ }
            setTimeout(() => {
                onNavigate(backToPlan ? 'pricing-plans' : 'admin-dashboard');
            }, backToPlan ? 1500 : 3000);
        } catch (error: any) {
            console.error("Erro ao criar empresa:", error);
            let message = "Erro ao criar empresa. Tente novamente.";
            
            try {
                const errData = JSON.parse(error.message);
                if (errData.error.includes('insufficient permissions')) {
                    message = "Erro de permissão no Firebase. Verifique as regras de segurança do Firestore.";
                }
            } catch (e) {
                // Not a JSON error or other issue
            }
            
            notify('error', message);
        } finally {
            setLoading(false);
        }
    };

    if (success) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
                <div className="bg-white p-10 rounded-[3rem] shadow-2xl text-center max-w-md animate-in zoom-in-95 duration-500">
                    <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
                        <CheckCircle2 size={48} />
                    </div>
                    <h2 className="text-3xl font-black text-ocean-950 mb-4 tracking-tight">Parabéns!</h2>
                    <p className="text-slate-500 font-medium mb-8">Sua empresa foi criada com sucesso. Você está sendo redirecionado para o seu novo painel de controle...</p>
                    <Loader2 className="animate-spin text-ocean-600 mx-auto" size={32} />
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col">
            {/* Header Onboarding */}
            <div className="bg-white border-b border-slate-100 px-6 py-4 flex justify-between items-center sticky top-0 z-50">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-ocean-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-ocean-600/20">
                        <Store size={24} />
                    </div>
                    <div>
                        <h1 className="text-sm font-black text-ocean-950 uppercase tracking-tight">Onboarding de Parceiro</h1>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Passo {step} de {totalSteps}</p>
                    </div>
                </div>
                <button 
                    onClick={() => onNavigate('user-dashboard')}
                    className="text-slate-400 hover:text-ocean-600 transition-colors"
                >
                    <ArrowLeft size={24} />
                </button>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-1 bg-slate-100">
                <div 
                    className="h-full bg-ocean-600 transition-all duration-500 ease-out"
                    style={{ width: `${(step / totalSteps) * 100}%` }}
                />
            </div>
            {(() => { try { return !!sessionStorage.getItem('lagosgo:pendingPlan'); } catch { return false; } })() && (
                <div className="bg-ocean-50 border-b border-ocean-100 px-6 py-3 text-center text-xs font-bold text-ocean-800">
                    {chosenPlan ? `Plano ${chosenPlan.name}: cadastre sua empresa e, no final, você vê o valor e decide.` : 'Falta só cadastrar sua empresa. Ao terminar, você volta direto para concluir a assinatura do plano.'}
                </div>
            )}

            <div className="flex-1 max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-3 gap-0 lg:gap-12 p-6 md:p-12">
                <div className="lg:col-span-2">
                    {chosenPlan && (
                        <div className="mb-8 bg-emerald-50 border border-emerald-100 rounded-2xl p-4" data-testid="cadastro-benefit">
                            <p className="text-[10px] font-black uppercase tracking-widest text-emerald-700 mb-1">No plano {chosenPlan.name} você ganha</p>
                            <p className="text-sm font-medium text-emerald-900 leading-relaxed">{cadastroHint(chosenPlan, step)}</p>
                        </div>
                    )}
                    <form onSubmit={handleSubmit} className="space-y-12">
                        {step === 1 && (
                            <div className="space-y-8 animate-in slide-in-from-right-8 duration-500">
                                <div>
                                    <h2 className="text-4xl font-black text-ocean-950 tracking-tight mb-2">Vamos começar pelo básico</h2>
                                    <p className="text-slate-500 font-medium">Como os clientes devem conhecer sua empresa?</p>
                                </div>
                                <div className="space-y-6">
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Nome Fantasia</label>
                                        <input 
                                            required
                                            className="w-full bg-white border border-slate-200 rounded-2xl p-5 font-bold text-ocean-950 outline-none focus:ring-4 focus:ring-ocean-500/10 focus:border-ocean-500 transition-all text-lg"
                                            placeholder="Ex: Restaurante do Yuri"
                                            value={formData.name}
                                            onChange={e => setFormData({...formData, name: e.target.value})}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Categoria Principal</label>
                                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                            {categories.map((cat: any) => (
                                                <button
                                                    key={cat.id}
                                                    type="button"
                                                    onClick={() => setFormData({...formData, category: cat.name, subcategory: ''})}
                                                    className={`p-4 rounded-2xl border-2 transition-all text-center font-bold text-sm ${formData.category === cat.name ? 'border-ocean-600 bg-ocean-50 text-ocean-600 shadow-md' : 'border-slate-100 bg-white text-slate-500 hover:border-slate-200'}`}
                                                >
                                                    {cat.name}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    
                                    {formData.category && categories.find(c => c.name.toLowerCase() === formData.category.toLowerCase())?.subcategories?.length > 0 && (
                                        <div className="animate-in fade-in slide-in-from-top-4 duration-300">
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Subcategoria (Opcional)</label>
                                            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                                {categories.find(c => c.name.toLowerCase() === formData.category.toLowerCase())?.subcategories?.map((sub: any) => (
                                                    <button
                                                        key={sub.id}
                                                        type="button"
                                                        onClick={() => setFormData({...formData, subcategory: sub.name})}
                                                        className={`p-3 rounded-xl border-2 transition-all text-center font-bold text-xs ${formData.subcategory === sub.name ? 'border-ocean-600 bg-ocean-50 text-ocean-600 shadow-sm' : 'border-slate-100 bg-white text-slate-500 hover:border-slate-200'}`}
                                                    >
                                                        {sub.name}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {step === 2 && (
                            <div className="space-y-8 animate-in slide-in-from-right-8 duration-500">
                                <div>
                                    <h2 className="text-4xl font-black text-ocean-950 tracking-tight mb-2">Onde você está localizado?</h2>
                                    <p className="text-slate-500 font-medium">Isso ajuda os clientes a te encontrarem no mapa.</p>
                                </div>
                                <div className="space-y-6">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Cidade</label>
                                            <select 
                                                required
                                                className="w-full bg-white border border-slate-200 rounded-2xl p-4 font-bold text-ocean-950 outline-none focus:ring-4 focus:ring-ocean-500/10 transition-all"
                                                value={formData.cityId}
                                                onChange={e => setFormData({...formData, cityId: e.target.value, neighborhoodId: ''})}
                                            >
                                                <option value="">Selecione a Cidade</option>
                                                {cities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Bairro</label>
                                            <select 
                                                required
                                                className="w-full bg-white border border-slate-200 rounded-2xl p-4 font-bold text-ocean-950 outline-none focus:ring-4 focus:ring-ocean-500/10 transition-all"
                                                value={formData.neighborhoodId}
                                                onChange={e => setFormData({...formData, neighborhoodId: e.target.value})}
                                                disabled={!formData.cityId}
                                            >
                                                <option value="">Selecione o Bairro</option>
                                                {neighborhoods.filter(n => n.cityId === formData.cityId).map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
                                            </select>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Endereço Completo</label>
                                        <input 
                                            required
                                            className="w-full bg-white border border-slate-200 rounded-2xl p-4 font-bold text-ocean-950 outline-none focus:ring-4 focus:ring-ocean-500/10 transition-all"
                                            placeholder="Rua, Número, Complemento"
                                            value={formData.address}
                                            onChange={e => setFormData({...formData, address: e.target.value})}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Local no mapa</label>
                                        <LocationPicker
                                            initialLat={pin?.lat}
                                            initialLng={pin?.lng}
                                            addressHint={buildAddressQuery({
                                                address: formData.address,
                                                neighborhood: neighborhoods.find(n => n.id === formData.neighborhoodId)?.name,
                                                city: cities.find(c => c.id === formData.cityId)?.name,
                                            })}
                                            onLocationSelect={(lat, lng, source) => setPin({ lat, lng, source: source || 'map' })}
                                        />
                                        <PinStatus lat={pin && isValidLatLng(pin) ? pin.lat : undefined} lng={pin?.lng} />
                                    </div>
                                </div>
                            </div>
                        )}

                        {step === 3 && (
                            <div className="space-y-8 animate-in slide-in-from-right-8 duration-500">
                                <div>
                                    <h2 className="text-4xl font-black text-ocean-950 tracking-tight mb-2">Identidade Visual</h2>
                                    <p className="text-slate-500 font-medium">Uma imagem vale mais que mil palavras.</p>
                                </div>
                                <div className="space-y-8">
                                    <ImageUpload 
                                        label="Foto de Capa Principal"
                                        maxWidth={1000} // Capa pode ser maior
                                        currentImage={formData.coverImage}
                                        onImageSelect={(base64) => setFormData({...formData, coverImage: base64})}
                                    />

                                    {selectedPlan?.showGallery && (
                                        <div className="space-y-4">
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Galeria de Fotos (Limite 6)</label>
                                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                                                {gallery.map((img, idx) => (
                                                    <div key={idx} className="relative aspect-square rounded-2xl overflow-hidden group shadow-sm border border-slate-100">
                                                        <img src={img} className="w-full h-full object-cover" />
                                                        <button 
                                                            type="button"
                                                            onClick={() => setGallery(prev => prev.filter((_, i) => i !== idx))}
                                                            className="absolute top-2 right-2 bg-red-500 text-white p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                                                        >
                                                            <X size={12} />
                                                        </button>
                                                    </div>
                                                ))}
                                                <ImageUpload 
                                                    allowMultiple 
                                                    maxWidth={600} // Galeria pode ser menor
                                                    className="aspect-square"
                                                    onBatchSelect={imgs => {
                                                        const newGallery = [...gallery, ...imgs].slice(0, 6);
                                                        setGallery(newGallery);
                                                        if (gallery.length + imgs.length > 6) {
                                                            notify('info', "Limite de 6 fotos na galeria atingido para otimizar o banco de dados.");
                                                        }
                                                    }} 
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {step === 4 && (
                            <div className="space-y-8 animate-in slide-in-from-right-8 duration-500">
                                <div>
                                    <h2 className="text-4xl font-black text-ocean-950 tracking-tight mb-2">Quase lá!</h2>
                                    <p className="text-slate-500 font-medium">Últimos detalhes para publicar sua empresa.</p>
                                </div>
                                <div className="space-y-6">
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">O que sua empresa oferece</label>
                                        <p className="text-xs text-slate-500 font-medium mb-3 ml-1">Marque só o que é verdade. Isso aparece no seu perfil e nos filtros dos clientes.</p>
                                        <AmenityPicker category={formData.category} subcategory={formData.subcategory} name={formData.name} defs={amenityDefs} selected={amenities} onChange={setAmenities} />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">WhatsApp de Contato</label>
                                        <input 
                                            className="w-full bg-white border border-slate-200 rounded-2xl p-4 font-bold text-ocean-950 outline-none focus:ring-4 focus:ring-ocean-500/10 transition-all"
                                            placeholder="(21) 99999-9999"
                                            value={formData.phone}
                                            onChange={e => setFormData({...formData, phone: e.target.value})}
                                            data-testid="reg-whatsapp"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Instagram (opcional)</label>
                                        <input 
                                            className="w-full bg-white border border-slate-200 rounded-2xl p-4 font-bold text-ocean-950 outline-none focus:ring-4 focus:ring-ocean-500/10 transition-all"
                                            placeholder="@suaempresa"
                                            value={formData.instagram}
                                            onChange={e => setFormData({...formData, instagram: e.target.value})}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Descrição do Negócio</label>
                                        <textarea 
                                            rows={6}
                                            className="w-full bg-white border border-slate-200 rounded-2xl p-4 font-bold text-ocean-950 outline-none focus:ring-4 focus:ring-ocean-500/10 transition-all resize-none"
                                            placeholder="Conte um pouco sobre o seu negócio, sua história e o que você oferece..."
                                            value={formData.description}
                                            onChange={e => setFormData({...formData, description: e.target.value})}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-slate-100 lg:static lg:p-0 lg:bg-transparent lg:border-none flex items-center gap-4 pt-4 lg:pt-8 z-40">
                            {step > 1 && (
                                <button 
                                    type="button"
                                    onClick={prevStep}
                                    className="px-8 py-5 rounded-2xl font-black text-xs text-slate-500 bg-slate-100 hover:bg-slate-200 transition-all uppercase tracking-widest"
                                >
                                    Voltar
                                </button>
                            )}
                            <button 
                                type="submit"
                                disabled={loading}
                                className="flex-1 bg-ocean-600 text-white font-black py-5 rounded-2xl shadow-xl shadow-ocean-600/20 hover:bg-ocean-700 transition-all flex items-center justify-center gap-3 text-sm uppercase tracking-widest disabled:opacity-50"
                            >
                                {loading ? <Loader2 className="animate-spin" size={20} /> : (step === totalSteps ? <CheckCircle2 size={20} /> : null)}
                                {step === totalSteps ? (chosenPlan ? 'Finalizar e ver o valor' : 'Finalizar Cadastro') : 'Continuar'}
                            </button>
                        </div>
                        {/* Add padding at the bottom on mobile to prevent content from being hidden behind the fixed button */}
                        <div className="h-24 lg:hidden"></div>
                    </form>
                </div>

                <div className="hidden lg:block">
                    <div className="bg-white rounded-[2.5rem] p-8 shadow-xl border border-slate-100 sticky top-32">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-10 h-10 bg-ocean-50 rounded-xl flex items-center justify-center">
                                <Zap size={20} className="text-ocean-600" />
                            </div>
                            <h2 className="text-xl font-black text-ocean-950">Seu Plano</h2>
                        </div>

                        {selectedPlan ? (
                            <div className="space-y-6">
                                <div className="p-4 bg-ocean-50 rounded-2xl border border-ocean-100">
                                    <p className="text-[10px] font-black text-ocean-600 uppercase tracking-widest mb-1">Plano Selecionado</p>
                                    <p className="text-2xl font-black text-ocean-950">{selectedPlan.name}</p>
                                    <p className="text-sm font-bold text-ocean-800">{brl(selectedPlan.price)}/mês · {periodLabel(selectedPlan.period)} ({brl(planTotal(selectedPlan))})</p>
                                </div>

                                <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 flex items-start gap-3" data-testid="cancel-window">
                                    <ShieldCheck size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-sm font-black text-emerald-800">{CANCEL_WINDOW_TITLE}</p>
                                        <p className="text-xs font-bold text-emerald-700 mt-0.5">{CANCEL_WINDOW_TEXT}</p>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Recursos Inclusos:</p>
                                    <div className="space-y-3">
                                        <div className="flex items-center gap-3 text-slate-600">
                                            <Check size={16} className="text-emerald-500 shrink-0" />
                                            <span className="text-sm font-bold">Até {selectedPlan.maxCoupons} cupons ativos</span>
                                        </div>
                                        {selectedPlan.showGallery && (
                                            <div className="flex items-center gap-3 text-slate-600">
                                                <Check size={16} className="text-emerald-500 shrink-0" />
                                                <span className="text-sm font-bold">Galeria de fotos completa</span>
                                            </div>
                                        )}
                                        {selectedPlan.showMenu && (
                                            <div className="flex items-center gap-3 text-slate-600">
                                                <Check size={16} className="text-emerald-500 shrink-0" />
                                                <span className="text-sm font-bold">Cardápio digital interativo</span>
                                            </div>
                                        )}
                                        {canOrder(selectedPlan) && (
                                            <div className="flex items-center gap-3 text-slate-600">
                                                <Check size={16} className="text-emerald-500 shrink-0" />
                                                <span className="text-sm font-bold">Pedidos direto no seu WhatsApp, sem comissão</span>
                                            </div>
                                        )}
                                        {selectedPlan.showSocialMedia && (
                                            <div className="flex items-center gap-3 text-slate-600">
                                                <Check size={16} className="text-emerald-500 shrink-0" />
                                                <span className="text-sm font-bold">Links de redes sociais</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ) : chosenPlan ? (
                            <div className="space-y-4" data-testid="chosen-plan-side">
                                <div className="p-4 bg-ocean-50 rounded-2xl border border-ocean-100">
                                    <p className="text-[10px] font-black text-ocean-600 uppercase tracking-widest mb-1">Plano que você está conhecendo</p>
                                    <p className="text-2xl font-black text-ocean-950">{chosenPlan.name}</p>
                                    <p className="text-xs font-bold text-ocean-800">O valor aparece no final do cadastro.</p>
                                </div>
                                <div className="space-y-3">
                                    {journeySteps(chosenPlan).map(x => (
                                        <div key={x.id} className="flex items-start gap-3 text-slate-600"><Check size={16} className="text-emerald-500 shrink-0 mt-0.5" /><span className="text-sm font-bold">{x.title}</span></div>
                                    ))}
                                </div>
                            </div>
                        ) : plansLoaded ? (
                            <div className="space-y-4">
                                <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100">
                                    <p className="text-[10px] font-black text-emerald-700 uppercase tracking-widest mb-1">Participação</p>
                                    <p className="text-2xl font-black text-ocean-950">Gratuita</p>
                                    <p className="text-sm font-bold text-emerald-800">Entrada sem custo na rede Lagos GO</p>
                                </div>
                                <p className="text-xs text-slate-500 leading-relaxed">
                                    Sua empresa entra no guia após a aprovação da equipe. Recursos comerciais adicionais
                                    poderão ser combinados depois, sem cobrança automática.
                                </p>
                            </div>
                        ) : (
                            <div className="animate-pulse space-y-4">
                                <div className="h-20 bg-slate-100 rounded-2xl"></div>
                                <div className="h-40 bg-slate-100 rounded-2xl"></div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
