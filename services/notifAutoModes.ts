/**
 * Liberação GRADUAL do envio automático, tipo por tipo. Regras puras.
 * Todo tipo nasce em "revisar". Só pode ir para "automatico" quem já provou o caminho: o admin aprovou e o envio
 * saiu (com pelo menos um aparelho alcançado) AUTO_MIN_SENT vezes, para aquele tipo, no modo revisar.
 * Nenhum tipo muda de modo sozinho; a troca é sempre uma ação explícita do admin, e o servidor confere de novo.
 */
import type { DetectorId } from './notifCandidates';
import type { NotifSettings } from './notifSettings';

export const AUTO_MIN_SENT = 3;

interface QueueLike { kind?: string; status?: string; auto?: { detector?: string }; approval?: { by?: string }; result?: { sent?: number } }

/** Quantos avisos deste tipo o admin aprovou na mão e que realmente saíram. */
export const approvedAndSent = (items: QueueLike[], t: DetectorId): number =>
  items.filter(i => i.kind === 'organica' && i.status === 'enviado' && i.auto?.detector === t && (i.result?.sent ?? 0) > 0 && !!i.approval?.by && i.approval.by !== 'automacao').length;

export const canGoAutomatic = (items: QueueLike[], t: DetectorId): boolean => approvedAndSent(items, t) >= AUTO_MIN_SENT;

/** Modo que vale de fato: "automatico" só se o admin pediu E o histórico comprova. */
export const effectiveMode = (s: Pick<NotifSettings, 'autoOrganic' | 'autoModes'>, items: QueueLike[], t: DetectorId): 'revisar' | 'automatico' =>
  s.autoOrganic && s.autoModes[t] === 'automatico' && canGoAutomatic(items, t) ? 'automatico' : 'revisar';
