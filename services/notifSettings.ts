/**
 * Interruptores de segurança das notificações (documento settings/notif). Puro, sem Firebase.
 *  - enabled: liga/desliga TODO envio de push (lembretes, avisos manuais, fila). Desligado = nada sai.
 *  - adsEnabled: liga/desliga só a comunicação promocional (Lagos GO Ads). Desligar o Ads NÃO interrompe nada orgânico.
 *  - autoOrganic: liga a rotina que PROPÕE avisos orgânicos (fila "aguardando" para aprovação). Padrão DESLIGADO. Não envia nada sozinha.
 * O modo continua "revisar": nenhum envio sai sem aprovação do admin.
 */
import type { SendClass } from './notifGate';
import type { DetectorId } from './notifCandidates';

/** Modo de cada tipo de aviso orgânico. Ausente = revisar (padrão). Só "automatico" explícito libera o envio sem aprovação. */
export type AutoMode = 'revisar' | 'automatico';
export const AUTO_TYPES: DetectorId[] = ['evento_hoje', 'cupom_vence', 'evento_fim_semana', 'materia', 'novidade', 'ajuda'];
export interface NotifSettings { enabled: boolean; adsEnabled: boolean; autoOrganic: boolean; behavior: boolean; autoModes: Partial<Record<DetectorId, AutoMode>>; updatedAt?: string; updatedBy?: string }
export const DEFAULT_NOTIF_SETTINGS: NotifSettings = { enabled: true, adsEnabled: true, autoOrganic: false, behavior: false, autoModes: {} };

const sanitizeModes = (raw: unknown): Partial<Record<DetectorId, AutoMode>> => {
  const out: Partial<Record<DetectorId, AutoMode>> = {};
  if (raw && typeof raw === 'object') for (const t of AUTO_TYPES) if ((raw as Record<string, unknown>)[t] === 'automatico') out[t] = 'automatico';
  return out;
};

/** Só `false` explícito desliga enabled/adsEnabled (ausente = ligado, como antes). A rotina automática só liga com `true` explícito. */
export const sanitizeSettings = (raw: unknown): NotifSettings => {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    enabled: r.enabled !== false, adsEnabled: r.adsEnabled !== false, autoOrganic: r.autoOrganic === true, behavior: r.behavior === true, autoModes: sanitizeModes(r.autoModes),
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
