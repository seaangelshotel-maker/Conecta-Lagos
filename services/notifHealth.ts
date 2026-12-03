/**
 * Saúde da base de aparelhos (Etapa 6). Regras puras.
 *  - PAUSA POR CANSAÇO: quem recebeu muitos avisos que não são "essenciais" e não abriu NENHUM, descansa uns dias.
 *    Só vale para aparelhos em que a abertura é medida (opensFrom) e só conta envios feitos depois disso: sem medição, nunca há pausa.
 *    É freio de frequência, não conclusão sobre interesse: não clicar NÃO diz que a pessoa não gosta do tema.
 *  - LIMPEZA: aparelho que não renova o registro (nem abre o app) há muito tempo sai da base. As escolhas da conta ficam guardadas.
 */
import type { DeviceInfo } from './notifGate';

export const FATIGUE_SENDS = 6;
export const FATIGUE_PAUSE_DAYS = 7;
export const FATIGUE_WINDOW_DAYS = 21;
export const INACTIVE_DAYS = 120;
const DAY = 86400000;

const ms = (s?: string) => { const n = s ? Date.parse(s) : NaN; return Number.isNaN(n) ? 0 : n; };

/** A partir de quando contar envios e aberturas deste aparelho. Depois de uma pausa, a contagem recomeça do zero. */
export const countFrom = (d: Pick<DeviceInfo, 'opensFrom' | 'fatigueUntil'>, now: number): number =>
  Math.max(ms(d.opensFrom), ms(d.fatigueUntil) && ms(d.fatigueUntil) <= now ? ms(d.fatigueUntil) : 0, now - FATIGUE_WINDOW_DAYS * DAY);

/** Envios (informativo/promocional) que contam para o cansaço. */
export const countedSends = (d: DeviceInfo, now: number) => {
  const from = countFrom(d, now);
  return (d.recent || []).filter(r => r.cls !== 'essencial' && ms(r.at) >= from);
};

/** Pausar até quando? (ou null). `opens` = instantes (ms) das aberturas de aviso deste aparelho. */
export const fatigueVerdict = (d: DeviceInfo, opens: number[], now: number): string | null => {
  if (!d.opensFrom) return null;
  if (ms(d.fatigueUntil) > now) return null;
  const from = countFrom(d, now);
  if (countedSends(d, now).length < FATIGUE_SENDS) return null;
  if (opens.some(t => t >= from)) return null;
  return new Date(now + FATIGUE_PAUSE_DAYS * DAY).toISOString();
};

/** Só sai da base quem já tem a renovação ao abrir (opensFrom) e ficou parado além do prazo. Sem isso, o registro é preservado. */
export const isInactive = (d: Pick<DeviceInfo, 'opensFrom'> & { updatedAt?: string }, now: number): boolean =>
  !!d.opensFrom && ms(d.updatedAt) > 0 && now - ms(d.updatedAt) > INACTIVE_DAYS * DAY;
