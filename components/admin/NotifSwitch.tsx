import React, { useEffect, useState } from 'react';
import { Loader2, Power } from 'lucide-react';
import { auth } from '../../services/firebase';
import { useNotification } from '../NotificationSystem';
import { NotifSettings } from '../../services/notifSettings';
import { getNotifSettings, saveNotifSettings } from '../../services/notifSettingsService';

const COPY = {
  geral: {
    title: 'Avisos no celular (interruptor geral)',
    on: 'Ligado. Lembretes, avisos manuais e a fila podem sair, sempre dentro dos limites de frequência.',
    off: 'Desligado. Nada sai por push (nem lembretes, nem manuais, nem Ads) até você ligar de novo.',
    confirmOff: 'Desligar TODOS os avisos no celular? Lembretes, avisos manuais e campanhas param até você ligar de novo.',
    field: 'enabled' as const,
  },
  ads: {
    title: 'Lagos GO Ads (interruptor do módulo comercial)',
    on: 'Ligado. Campanhas patrocinadas aprovadas podem ser enviadas (só a quem aceitou ofertas).',
    off: 'Desligado. Nenhuma campanha patrocinada sai. As notificações orgânicas continuam normalmente.',
    confirmOff: 'Desligar o Lagos GO Ads? Campanhas patrocinadas param. Nada do orgânico é afetado.',
    field: 'adsEnabled' as const,
  },
};

/** Interruptor de segurança. "geral" vive na área orgânica; "ads" vive só no módulo Lagos GO Ads: um não depende do outro. */
export const NotifSwitch: React.FC<{ which: 'geral' | 'ads' }> = ({ which }) => {
  const { notify } = useNotification();
  const c = COPY[which];
  const [s, setS] = useState<NotifSettings | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { getNotifSettings().then(setS).catch(() => notify('error', 'Não consegui ler os interruptores.')); }, []);
  if (!s) return <Loader2 className="animate-spin text-slate-400" />;
  const on = s[c.field];
  const toggle = async () => {
    if (on && !window.confirm(c.confirmOff)) return;
    setBusy(true);
    try {
      await saveNotifSettings({ [c.field]: !on }, auth.currentUser!.uid);
      setS({ ...s, [c.field]: !on });
      notify('success', !on ? 'Ligado.' : 'Desligado.');
    } catch { notify('error', 'Não consegui salvar. Tente de novo.'); }
    finally { setBusy(false); }
  };
  return (
    <div className={`rounded-2xl border p-4 flex items-start gap-3 ${on ? 'bg-emerald-50 border-emerald-100' : 'bg-red-50 border-red-100'}`} data-testid={`switch-${which}`}>
      <Power size={20} className={on ? 'text-emerald-600' : 'text-red-600'} />
      <div className="flex-1">
        <p className="font-black text-sm text-ocean-950">{c.title}</p>
        <p className="text-xs text-slate-600" role="status">{on ? c.on : c.off}</p>
      </div>
      <button onClick={toggle} disabled={busy} data-testid={`switch-${which}-btn`} className={`h-9 px-4 rounded-xl text-xs font-black text-white disabled:opacity-60 ${on ? 'bg-red-600' : 'bg-emerald-600'}`}>
        {busy ? '...' : on ? 'Desligar' : 'Ligar'}
      </button>
    </div>
  );
};
