/**
 * Interruptores de segurança das notificações (documento settings/notif). Puro, sem Firebase.
 *  - enabled: liga/desliga TODO envio de push (lembretes, avisos manuais, fila). Desligado = nada sai.
 *  - adsEnabled: liga/desliga só a comunicação promocional (Lagos GO Ads). Desligar o Ads NÃO interrompe nada orgânico.
 * O modo da automação orgânica continua "revisar": nenhum envio automático novo existe nem é liberado por este documento.
 */
import type { SendClass } from './notifGate';

export interface NotifSettings { enabled: boolean; adsEnabled: boolean; updatedAt?: string; updatedBy?: string }
export const DEFAULT_NOTIF_SETTINGS: NotifSettings = { enabled: true, adsEnabled: true };

/** Só `false` explícito desliga; documento ausente ou campo faltando = ligado (como estava antes dos interruptores). */
export const sanitizeSettings = (raw: unknown): NotifSettings => {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    enabled: r.enabled !== false, adsEnabled: r.adsEnabled !== false,
    ...(typeof r.updatedAt === 'string' ? { updatedAt: r.updatedAt } : {}), ...(typeof r.updatedBy === 'string' ? { updatedBy: r.updatedBy } : {}),
  };
};

export type SwitchBlock = 'geral_desligado' | 'ads_desligado';
/** Por que um envio desta classe está barrado pelos interruptores (ou null). */
export const switchBlock = (s: NotifSettings, cls: SendClass): SwitchBlock | null =>
  !s.enabled ? 'geral_desligado' : cls === 'promocional' && !s.adsEnabled ? 'ads_desligado' : null;

export const SWITCH_MESSAGE: Record<SwitchBlock, string> = {
  geral_desligado: 'Os avisos estão desligados no interruptor geral (Notificações › Estado). Ligue para voltar a enviar.',
  ads_desligado: 'O Lagos GO Ads está desligado. Ligue o interruptor do Ads para enviar campanhas patrocinadas.',
};
