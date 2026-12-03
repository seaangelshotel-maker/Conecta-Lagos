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
  auto: {
    title: 'Rotina de propostas orgânicas (relógio)',
    on: 'Ligada. O relógio coloca propostas na Fila para você aprovar. Nada é enviado sem a sua aprovação.',
    off: 'Desligada (padrão). O relógio não propõe nada. Você ainda pode gerar propostas na mão, na aba Automação.',
    confirmOff: 'Desligar a rotina de propostas? Os avisos já criados e os lembretes não são afetados.',
    field: 'autoOrganic' as const,
  },
  comportamento: {
    title: 'Personalização por comportamento (opcional)',
    on: 'Habilitada. Só quem consentiu ganha até +10 de nota por tipos de aviso que abriu. Quem não abre nada não perde nota.',
    off: 'Desligada (padrão). A nota usa só o que a pessoa declarou (perfil, cidades, interesses).',
    confirmOff: 'Desligar a personalização por comportamento? A nota volta a usar só o que a pessoa declarou.',
    field: 'behavior' as const,
  },
};

/** Interruptor de segurança. "geral" vive na área orgânica; "ads" vive só no módulo Lagos GO Ads: um não depende do outro. */
export const NotifSwitch: React.FC<{ which: 'geral' | 'ads' | 'auto' | 'comportamento' }> = ({ which }) => {
  const { notify } = useNotification();
  const c = COPY[which];
  const [s, setS] = useState<NotifSettings | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { getNotifSettings().then(setS).catch(() => notify('error', 'Não consegui ler os interruptores.')); }, []);
  if (!s) return <Loader2 className="animate-spin text-slate-400" />;
  const on = s[c.field];
  // A rotina nasce desligada: "desligada" é o estado normal, não um alerta.
  const calm = which === 'auto' || which === 'comportamento';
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
    <div className={`rounded-2xl border p-4 flex items-start gap-3 ${on ? 'bg-emerald-50 border-emerald-100' : calm ? 'bg-slate-50 border-slate-100' : 'bg-red-50 border-red-100'}`} data-testid={`switch-${which}`}>
      <Power size={20} className={on ? 'text-emerald-600' : calm ? 'text-slate-500' : 'text-red-600'} />
      <div className="flex-1">
        <p className="font-black text-sm text-ocean-950">{c.title}</p>
        <p className="text-xs text-slate-600" role="status">{on ? c.on : c.off}</p>
      </div>
      <button onClick={toggle} disabled={busy} data-testid={`switch-${which}-btn`} className={`h-9 px-4 rounded-xl text-xs font-black text-white disabled:opacity-60 ${on && !calm ? 'bg-red-600' : on ? 'bg-slate-600' : 'bg-emerald-600'}`}>
        {busy ? '...' : on ? 'Desligar' : 'Ligar'}
      </button>
    </div>
  );
};
