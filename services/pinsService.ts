/**
 * Pinos de localização do Guia: aplicar os pinos pesquisados (data/placeCoordinates.ts),
 * listar quem ainda está sem pino ou com pino aproximado e salvar a confirmação do admin.
 * Regras: nunca sobrescreve um pino que já existe; nunca inventa coordenada.
 */
import { collection, doc, getDocs, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { PLACE_PINS } from '../data/placeCoordinates';
import { bumpContentVersion } from './contentVersion';

const normalize = (s: string) => s
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/\(.*?\)/g, '')
  .replace(/[^a-z0-9 ]/gi, ' ')
  .replace(/\s+/g, ' ')
  .trim().toLowerCase();
const slug = (s: string) => normalize(s).replace(/ /g, '-');

export interface PinRow {
  id: string;
  name: string;
  cityId: string;
  address: string;
  lat?: number;
  lng?: number;
  approx: boolean;
  source?: string;
}

const hasPin = (b: any) => typeof b.lat === 'number' && typeof b.lng === 'number' && !(b.lat === 0 && b.lng === 0);

const loadAll = async (): Promise<PinRow[]> => {
  const snap = await getDocs(collection(db, 'businesses'));
  return snap.docs.map(d => {
    const b = d.data() as any;
    return {
      id: d.id, name: String(b.name || ''), cityId: String(b.cityId || ''),
      address: String(b.address || ''), lat: hasPin(b) ? b.lat : undefined, lng: hasPin(b) ? b.lng : undefined,
      approx: !!b.locationApprox, source: b.locationSource,
    };
  }).filter(r => r.name && !/deleted|removido/i.test(r.id));
};

export const pinKeyFor = (r: Pick<PinRow, 'id' | 'name' | 'cityId'>) => `~${r.cityId.replace('city_', '')}_${slug(r.name)}`;

export interface PinPlan { apply: { row: PinRow; lat: number; lng: number; q: 'm' | 'e' | 'a' }[]; withPin: number; missing: PinRow[]; approx: PinRow[]; total: number }

/** Lê o banco e diz o que será gravado (não grava nada). */
export const planPins = async (): Promise<PinPlan> => {
  const rows = await loadAll();
  const apply: PinPlan['apply'] = [];
  const missing: PinRow[] = [];
  let withPin = 0;
  for (const r of rows) {
    if (r.lat !== undefined) { withPin++; continue; }
    const hit = PLACE_PINS[r.id] || PLACE_PINS[pinKeyFor(r)];
    if (hit) apply.push({ row: r, lat: hit[0], lng: hit[1], q: hit[2] });
    else missing.push(r);
  }
  const approx = rows.filter(r => r.lat !== undefined && r.approx);
  return { apply, withPin, missing, approx, total: rows.length };
};

/** Grava só em quem está sem pino. Devolve quantos foram gravados. */
export const applyPins = async (plan: PinPlan): Promise<{ ok: number; fail: number }> => {
  let ok = 0, fail = 0;
  const now = new Date().toISOString();
  for (const a of plan.apply) {
    try {
      await updateDoc(doc(db, 'businesses', a.row.id), {
        lat: a.lat, lng: a.lng,
        locationSource: a.q === 'm' ? 'map' : 'address',
        locationApprox: a.q === 'a',
        locationSetAt: now,
      });
      ok++;
    } catch { fail++; }
  }
  await bumpContentVersion();
  return { ok, fail };
};

/** Lê coordenadas de "-22.97, -42.02", de um link do Google Maps (@lat,lng ou !3d..!4d). */
export const parseCoords = (text: string): { lat: number; lng: number } | null => {
  const t = decodeURIComponent(text.trim());
  const m = t.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || t.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || t.match(/^(-?\d+\.\d+)\s*[,;\s]\s*(-?\d+\.\d+)$/);
  if (!m) return null;
  const lat = parseFloat(m[1]), lng = parseFloat(m[2]);
  // Região dos Lagos (com folga). Fora disso, quase certo que é erro de colagem.
  if (lat < -23.2 || lat > -22.5 || lng < -42.8 || lng > -41.7) return null;
  return { lat, lng };
};

export const savePin = async (id: string, lat: number, lng: number): Promise<void> => {
  await updateDoc(doc(db, 'businesses', id), {
    lat, lng, locationSource: 'map', locationApprox: false, locationSetAt: new Date().toISOString(),
  });
  await bumpContentVersion();
};

/** Confirma como certo um pino aproximado (o admin conferiu no mapa). */
export const confirmPin = async (id: string): Promise<void> => {
  await updateDoc(doc(db, 'businesses', id), { locationApprox: false, locationSetAt: new Date().toISOString() });
  await bumpContentVersion();
};

export const mapsSearchUrl = (r: Pick<PinRow, 'name' | 'address' | 'cityId'>) => {
  const city = r.cityId.replace('city_', '').replace(/_/g, ' ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.name} ${r.address} ${city} RJ`.trim())}`;
};
