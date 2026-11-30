import React from 'react';
import { Menu } from 'lucide-react';
import { BellButton } from './NotificationBell';
import { openAppDrawer } from './AppDrawer';
import { useLanguage } from '../hooks/useLanguage';

const FLAGS = ['🇧🇷', '🇵🇹', '🇪🇸', '🇺🇸', '🇫🇷'];

/** Barra fina no topo das telas de lista (só no celular): menu, marca, avisos e idioma.
 *  Rola junto com a página (não fica fixa), para não brigar com o cabeçalho de cada tela. */
export const TopBar: React.FC<{ uid?: string | null; onNavigate: (page: string, params?: any) => void }> = ({ uid, onNavigate }) => {
  const { language, setLanguage } = useLanguage();
  const [flags, setFlags] = React.useState(false);
  const circle = 'w-9 h-9 rounded-full bg-ocean-50 border border-ocean-100 text-ocean-700 flex items-center justify-center active:scale-95';
  return (
    <div className="md:hidden relative z-30 bg-white/95 border-b border-slate-100" data-testid="top-bar">
      <div className="px-4 h-12 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button onClick={openAppDrawer} aria-label="Abrir menu" data-testid="topbar-menu" className={circle}><Menu size={18} /></button>
          <button onClick={() => onNavigate('home')} aria-label="Ir para o início" className="font-black tracking-tight text-[17px] leading-none">
            <span className="text-ocean-950">Lagos</span> <span className="text-orange-500">GO</span>
          </button>
        </div>
        <div className="relative flex items-center gap-2">
          <BellButton uid={uid} onClick={() => onNavigate('notifications')} className={circle} />
          <button onClick={() => setFlags(v => !v)} aria-label="Alterar idioma" aria-expanded={flags} data-testid="topbar-lang" className={`${circle} text-lg`}>{language}</button>
          {flags && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setFlags(false)} />
              <div className="absolute right-0 top-full mt-2 p-1.5 bg-white rounded-xl shadow-xl border border-slate-100 flex flex-col gap-1 z-50">
                {FLAGS.filter(f => f !== language).map(f => (
                  <button key={f} onClick={() => { setLanguage(f); setFlags(false); }} className="w-10 h-10 flex items-center justify-center text-xl rounded-lg hover:bg-slate-50" aria-label={`Idioma ${f}`}>{f}</button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
