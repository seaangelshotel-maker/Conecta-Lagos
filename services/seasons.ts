/**
 * Temporadas do app: em cada época o Lagos GO ganha pequenos detalhes visuais e de texto (sem mudar a estrutura).
 * Regra: só datas (America/Sao_Paulo). Para prévia: `?temporada=natal` força, `?temporada=off` desliga.
 * Para criar outra temporada (Réveillon, Carnaval...), é só acrescentar um item em SEASONS.
 */
import { nowInSaoPaulo } from './cinemaRules';

export interface Season {
  id: string;
  label: string;
  /** MM-DD inclusive */
  from: string;
  /** MM-DD inclusive */
  to: string;
  /** Linha de apoio na Home enquanto a temporada durar */
  tagline: string;
  /** Cores das luzinhas/detalhes */
  colors: string[];
}

export const SEASONS: Season[] = [
  {
    id: 'natal',
    label: 'Natal',
    from: '11-28',
    to: '12-26',
    tagline: 'É Natal na Região dos Lagos: luzes, eventos e passeios para curtir.',
    colors: ['#E11D48', '#16A34A', '#F59E0B', '#FFFFFF'],
  },
];

const inRange = (md: string, from: string, to: string) => (from <= to ? md >= from && md <= to : md >= from || md <= to);

export function seasonFor(now: Date = new Date(), override?: string | null): Season | null {
  if (override === 'off') return null;
  if (override) return SEASONS.find(s => s.id === override) ?? null;
  const md = nowInSaoPaulo(now).day.slice(5);
  return SEASONS.find(s => inRange(md, s.from, s.to)) ?? null;
}

/** Lê `?temporada=` da URL (prévia). */
export function seasonOverrideFromUrl(search: string): string | null {
  const v = new URLSearchParams(search).get('temporada');
  return v ? v.toLowerCase() : null;
}
