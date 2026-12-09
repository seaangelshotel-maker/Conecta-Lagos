import React, { useState } from 'react';
import {
  Plus, Ticket, Store, Star, Settings, BarChart3, Users, Utensils, MapPin, Layers, Zap,
  PenTool, CreditCard, QrCode, ShieldAlert, Network, CalendarDays, Globe2, Ship, UserPlus,
  LogOut, Menu, X, Bell, Filter, Home, Image as ImageIcon, LayoutGrid, Newspaper, BadgePercent, Link2, Sparkles
} from 'lucide-react';
import { User, UserRole } from '../../types';

interface AdminSidebarProps {
  view: string;
  setView: (view: any) => void;
  currentUser: User;
  onNavigate: (page: string, params?: any) => void;
  onLogout: () => void;
}

type Item = { v: string; label: string; icon: React.ReactNode; testid?: string; tone?: 'danger' | 'special' };
type Group = { title: string; items: Item[] };

const I = (C: any) => <C size={17} />;

const superGroups: Group[] = [
  { title: 'Visão geral', items: [{ v: 'HOME', label: 'Dashboard', icon: I(BarChart3) }] },
  {
    title: 'Matérias',
    items: [
      { v: 'BLOG_POSTS', label: 'Matérias do Feed (jornalistas)', icon: I(PenTool) },
      { v: 'ECOSYSTEM', label: 'Guias e importações', icon: I(Network) },
      { v: 'HOME_EDITORIAL', label: 'Destaque das matérias na home', icon: I(Newspaper) },
      { v: 'BLOG_ADS', label: 'Patrocínios de dicas', icon: I(Zap) },
    ],
  },
  {
    title: 'Agenda e passeios',
    items: [
      { v: 'EVENTS', label: 'Agenda de eventos', icon: I(CalendarDays), testid: 'tab-events' },
      { v: 'TOURS', label: 'Passeios e reservas', icon: I(Ship), testid: 'tab-tours' },
      { v: 'COLLECTIONS', label: 'Coleções', icon: I(Layers) },
      { v: 'LOCATIONS', label: 'Locais (cidades e bairros)', icon: I(MapPin) },
    ],
  },
  {
    title: 'Home do app',
    items: [
      { v: 'HIGHLIGHTS', label: 'Destaques (banners)', icon: I(ImageIcon) },
      { v: 'HOME_DISCOVERY', label: 'Categorias e lugares', icon: I(LayoutGrid) },
    ],
  },
  {
    title: 'Comercial',
    items: [
      { v: 'BUSINESSES', label: 'Empresas', icon: I(Store) },
      { v: 'REQUESTS', label: 'Solicitações', icon: I(Layers) },
      { v: 'PLANS', label: 'Planos de assinatura', icon: I(BadgePercent) },
      { v: 'FUNNEL', label: 'Funil dos planos', icon: I(Filter) },
      { v: 'COUPONS', label: 'Cupons', icon: I(Ticket) },
      { v: 'REDEMPTIONS', label: 'Resgates', icon: I(QrCode) },
      { v: 'PAYMENT_SETTINGS', label: 'Pagamentos', icon: I(CreditCard), tone: 'special' },
    ],
  },
  {
    title: 'Pessoas',
    items: [
      { v: 'USERS', label: 'Usuários', icon: I(Users) },
      { v: 'NEW_USERS', label: 'Novos usuários', icon: I(UserPlus) },
      { v: 'REVIEWS', label: 'Avaliações', icon: I(Star) },
      { v: 'MODERATION', label: 'Moderação', icon: I(ShieldAlert), tone: 'danger' },
    ],
  },
  {
    title: 'Crescimento',
    items: [
      { v: 'LINKS', label: 'Links (bio)', icon: I(Link2) },
      { v: 'CREATORS', label: 'Criadores', icon: I(Sparkles) },
      { v: 'SEO', label: 'SEO', icon: I(Globe2), testid: 'tab-seo' },
      { v: 'NOTIFICATIONS', label: 'Notificações', icon: I(Bell) },
    ],
  },
];

const companyGroups: Group[] = [
  {
    title: 'Minha empresa',
    items: [
      { v: 'HOME', label: 'Dashboard', icon: I(BarChart3) },
      { v: 'MENU', label: 'Cardápio', icon: I(Utensils) },
      { v: 'COUPONS', label: 'Meus cupons', icon: I(Ticket) },
      { v: 'REDEMPTIONS', label: 'Resgates', icon: I(QrCode) },
      { v: 'EVENTS', label: 'Eventos', icon: I(CalendarDays), testid: 'tab-events' },
      { v: 'MY_PLAN', label: 'Meu plano', icon: I(Star) },
      { v: 'PROFILE', label: 'Configurar empresa', icon: I(Settings) },
    ],
  },
];

export const AdminSidebar: React.FC<AdminSidebarProps> = ({ view, setView, currentUser, onLogout }) => {
  const isSuperAdmin = currentUser.role === UserRole.SUPER_ADMIN;
  const groups = isSuperAdmin ? superGroups : companyGroups;
  const [open, setOpen] = useState(false);
  const current = groups.flatMap(g => g.items).find(i => i.v === view);

  const go = (v: string) => { setView(v); setOpen(false); };

  const list = (
    <nav aria-label="Menu do painel" className="space-y-5">
      {groups.map(g => (
        <div key={g.title}>
          <p className="px-3 mb-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">{g.title}</p>
          <div className="space-y-0.5">
            {g.items.map(it => {
              const active = view === it.v;
              const tone = it.tone === 'danger' ? 'text-red-600 hover:bg-red-50' : 'text-slate-600 hover:bg-orange-50 hover:text-orange-700';
              return (
                <button
                  key={it.v}
                  onClick={() => go(it.v)}
                  data-testid={it.testid}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-bold text-left transition-colors ${active ? 'bg-orange-500 text-white shadow-md shadow-orange-500/25' : tone}`}
                >
                  <span className="shrink-0">{it.icon}</span>
                  <span className="truncate">{it.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {!isSuperAdmin && (
        <button onClick={() => go('CREATE_COUPON')} className="w-full flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-orange-500 text-white text-xs font-black shadow-md shadow-orange-500/25 active:scale-95">
          <Plus size={16} /> Novo cupom
        </button>
      )}
      <button onClick={onLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-bold text-red-500 hover:bg-red-50 transition-colors">
        <LogOut size={17} /> Sair
      </button>
    </nav>
  );

  return (
    <aside className="lg:sticky lg:top-4 lg:self-start" data-testid="admin-sidebar">
      {/* Celular: barra com o menu recolhido */}
      <div className="lg:hidden">
        <button
          onClick={() => setOpen(o => !o)}
          aria-expanded={open}
          className="w-full flex items-center justify-between gap-3 bg-white border border-slate-100 shadow-sm rounded-2xl px-4 py-3"
        >
          <span className="flex items-center gap-2 text-sm font-black text-slate-800">
            <Home size={16} className="text-orange-500" /> {current?.label || 'Painel'}
          </span>
          <span className="flex items-center gap-1 text-xs font-bold text-slate-500">{open ? <X size={18} /> : <Menu size={18} />} Menu</span>
        </button>
        {open && <div className="mt-2 bg-white border border-slate-100 shadow-lg rounded-2xl p-3 max-h-[70vh] overflow-y-auto">{list}</div>}
      </div>
      {/* Computador: painel lateral fixo */}
      <div className="hidden lg:block bg-white border border-slate-100 shadow-sm rounded-3xl p-3 max-h-[calc(100vh-2rem)] overflow-y-auto">{list}</div>
    </aside>
  );
};
