/**
 * Personalização por comportamento (Etapa 7) — OPCIONAL, com consentimento PRÓPRIO (separado do de ofertas).
 *
 * O que é: quem ligou, e só se o admin habilitou o recurso, ganha um pequeno bônus de nota (no máximo +10) para tipos de aviso
 * que ABRIU de verdade (abertura confiável, Etapa 6). É só reforço positivo.
 * O que NÃO é: nunca usa localização; nunca trata "não abriu" ou "não clicou" como desinteresse (ausência de sinal = bônus 0, nunca desconto);
 * nunca muda perfil, cidades ou interesses que a pessoa declarou; nunca vale sem consentimento ligado na versão atual do texto.
 */
import type { DetectorId } from './notifCandidates';

export const BEHAVIOR_CONSENT_VERSION = 'comportamento-v1';
export const BEHAVIOR_CONSENT_TEXT = 'Quero avisos mais parecidos com o que eu abro. O Lagos GO usa só os avisos que eu abri (nunca minha localização) para dar prioridade a assuntos parecidos. O que eu não abro não conta contra mim. Posso desligar quando quiser; ao desligar, o Lagos GO para de usar isso na hora.';
export const BEHAVIOR_WINDOW_DAYS = 60;
export const BEHAVIOR_MAX_BONUS = 10;

export interface BehaviorConsent { on: boolean; at: string; v: string; origin: 'tela_avisos' | 'cadastro' | 'perfil' }
export type Affinity = Partial<Record<DetectorId, number>>;

/** Consentimento vale só se está ligado E é da versão atual do texto. */
export const behaviorAllowed = (c: { on?: boolean; v?: string } | null | undefined): boolean =>
  !!c && c.on === true && c.v === BEHAVIOR_CONSENT_VERSION;

/** Bônus (0 a 10) pelo número de aberturas positivas deste tipo. 0 aberturas = 0 (nunca negativo). */
export const affinityBonus = (opens: number | undefined): number => {
  const n = Math.max(0, Math.floor(Number(opens) || 0));
  return n >= 5 ? BEHAVIOR_MAX_BONUS : n >= 3 ? 7 : n >= 1 ? 4 : 0;
};

const ms = (s?: string) => { const n = s ? Date.parse(s) : NaN; return Number.isNaN(n) ? 0 : n; };

/** Conta as aberturas de cada tipo nos últimos 60 dias. `refToType` liga o aviso ("n_<id>") ao tipo dele; avisos sem tipo ficam de fora. */
export const computeAffinity = (opens: { ref: string; at: string }[], refToType: Map<string, DetectorId>, now: number): Affinity => {
  const from = now - BEHAVIOR_WINDOW_DAYS * 86400000;
  const out: Affinity = {};
  for (const o of opens) {
    const t = refToType.get(o.ref);
    if (!t || ms(o.at) < from || ms(o.at) > now) continue;
    out[t] = (out[t] || 0) + 1;
  }
  return out;
};
