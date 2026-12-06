/** Regras puras (sem Firebase) das comodidades que são fatos do tipo de lugar. */
import { businessKind, placeTypes, PlaceType } from '../data/amenityCatalog';

const BY_TYPE: Partial<Record<PlaceType, string[]>> = {
  praia: ['open_air', 'free_entry', 'free_access'],
  praca: ['open_air', 'free_access'],
  trilha: ['open_air'],
  mirante: ['open_air'],
  natureza: ['open_air'],
};
const PRIVATE_HINT = /privativ|resort|beach club|clube|condominio|condomínio/i;

export const intrinsicAmenities = (b: { category?: string; subcategory?: string; name?: string; amenities?: string[] }): string[] => {
  if (businessKind(b) !== 'atracao') return [];
  if (PRIVATE_HINT.test(`${b.name || ''} ${b.subcategory || ''}`)) return [];
  const have = new Set(b.amenities || []);
  const want = new Set<string>();
  for (const t of placeTypes(b)) (BY_TYPE[t] || []).forEach(id => want.add(id));
  // Lugar que cobra entrada não ganha "entrada gratuita" nem "acesso livre".
  if (have.has('entry_fee')) { want.delete('free_entry'); want.delete('free_access'); }
  return [...want].filter(id => !have.has(id));
};

