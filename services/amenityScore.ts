/**
 * Pontuação de comodidades: quanto mais específico o cadastro, mais filtros o lugar aparece.
 * Cada tipo tem uma lista de comodidades que mais ajudam a decidir ("sugeridas") e uma meta de quantas marcar.
 * Funções puras. Só conta o que se aplica ao tipo do lugar.
 */
import { amenityAppliesTo, businessKind, placeTypes, AMENITY_BY_ID, BusinessKind, PlaceType } from '../data/amenityCatalog';

type Spec = { target: number; suggested: string[] };

const BY_KIND: Partial<Record<BusinessKind, Spec>> = {
  restaurante: { target: 6, suggested: ['card', 'pix', 'wifi', 'ac', 'outdoor', 'parking', 'access', 'pet', 'kids', 'reservation', 'delivery', 'vegetarian'] },
  bar: { target: 5, suggested: ['card', 'pix', 'outdoor', 'live_music', 'happy_hour', 'wifi', 'pet', 'access', 'parking', 'sports_tv'] },
  hotel: { target: 7, suggested: ['wifi', 'ac', 'breakfast', 'parking', 'pool', 'access', 'pet', 'kids', 'card', 'pix', 'reception_24h', 'beach_gear'] },
  passeio: { target: 5, suggested: ['guide_included', 'equipment_included', 'life_jackets', 'hotel_pickup', 'photos_included', 'group_friendly', 'card', 'pix', 'free_cancel', 'kids'] },
  comercio: { target: 4, suggested: ['card', 'pix', 'wifi', 'ac', 'parking', 'access', 'delivery', 'exchange'] },
  servico: { target: 4, suggested: ['card', 'pix', 'access', 'parking', 'whatsapp_service', 'by_appointment', 'open_24h', 'public_free'] },
};

const BY_TYPE: Record<PlaceType, Spec> = {
  praia: { target: 6, suggested: ['open_air', 'free_entry', 'free_access', 'lifeguard', 'restrooms', 'showers', 'kiosks', 'chair_rental', 'parking', 'access', 'pet', 'kids', 'calm_water', 'waves_strong', 'shade', 'sunset'] },
  trilha: { target: 5, suggested: ['open_air', 'trail_marked', 'hike_easy', 'hike_moderate', 'hike_hard', 'guide_required', 'shade', 'parking', 'pet', 'photo_spot', 'free_entry', 'entry_fee'] },
  mirante: { target: 4, suggested: ['open_air', 'sunset', 'photo_spot', 'free_access', 'parking', 'access', 'kiosks', 'benches'] },
  praca: { target: 5, suggested: ['open_air', 'shade', 'playground', 'benches', 'night_lighting', 'restrooms', 'kiosks', 'access', 'pet', 'kids'] },
  historico: { target: 4, suggested: ['indoor', 'free_entry', 'entry_fee', 'guided_visit', 'access', 'restrooms', 'parking', 'ac', 'kids'] },
  religioso: { target: 4, suggested: ['indoor', 'free_entry', 'dress_code', 'access', 'parking', 'guided_visit'] },
  natureza: { target: 4, suggested: ['open_air', 'free_entry', 'entry_fee', 'boat_access', 'guide_required', 'snorkel', 'shade', 'camping', 'restrooms', 'parking'] },
};

export type AmenityLevel = 'basico' | 'bom' | 'completo';
export interface AmenityScore { selected: number; target: number; pct: number; level: AmenityLevel; label: string; missing: string[] }

const LEVEL_LABEL: Record<AmenityLevel, string> = { basico: 'Básico', bom: 'Bom', completo: 'Completo' };

export const amenityScore = (b: { category?: string; subcategory?: string; name?: string; amenities?: string[] }): AmenityScore => {
  const kind = businessKind(b);
  const types = placeTypes(b);
  let spec: Spec | undefined = kind === 'atracao' ? undefined : (kind ? BY_KIND[kind] : undefined);
  if (kind === 'atracao') {
    const specs = (types.length ? types : (['natureza'] as PlaceType[])).map(t => BY_TYPE[t]);
    spec = { target: Math.max(...specs.map(s => s.target)), suggested: [...new Set(specs.flatMap(s => s.suggested))] };
  }
  if (!spec) return { selected: (b.amenities || []).length, target: 0, pct: 100, level: 'completo', label: 'Sem meta para este tipo', missing: [] };
  const have = new Set(b.amenities || []);
  // Só conta comodidade que se aplica ao tipo (a lista sugerida já é do tipo; o resto vem do catálogo).
  const selected = [...have].filter(id => { const d = AMENITY_BY_ID[id]; return !d || amenityAppliesTo(d, kind, types); }).length;
  const pct = Math.min(100, Math.round((selected / spec.target) * 100));
  const level: AmenityLevel = pct < 40 ? 'basico' : pct < 100 ? 'bom' : 'completo';
  const missing = spec.suggested.filter(id => !have.has(id)).slice(0, 5);
  return { selected, target: spec.target, pct, level, label: LEVEL_LABEL[level], missing };
};

/** Poucas comodidades marcadas (nível básico): serve de alerta para o admin e o filtro "Comodidades incompletas". */
export const hasFewAmenities = (b: { category?: string; subcategory?: string; name?: string; amenities?: string[] }) => {
  const s = amenityScore(b);
  return s.target > 0 && s.level === 'basico';
};
