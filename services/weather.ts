/**
 * Tempo do dia para a Home: sol ou chuva decidem as sugestões.
 * Fonte: Open-Meteo (sem chave), coordenadas de Cabo Frio (centro da região). Funções puras + um fetch com cache curto.
 */
export type DayWeather = { kind: 'chuva' | 'nublado' | 'sol'; temp: number | null; windKmh: number | null };

/** Códigos WMO: 51–67 e 80–82 = chuva/garoa, 95–99 = tempestade, 2–3 e 45–48 = nublado/neblina. */
export const classifyWeather = (code: number, precipMm = 0): DayWeather['kind'] => {
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95 || precipMm >= 0.3) return 'chuva';
  if (code === 3 || (code >= 45 && code <= 48) || code === 2) return 'nublado';
  return 'sol';
};

export interface Suggestion { label: string; page: string; params?: any }

export const suggestionsFor = (kind: DayWeather['kind']): { title: string; items: Suggestion[] } => {
  if (kind === 'chuva') return { title: 'Hoje tem chuva: plano B', items: [
    { label: 'Cinema', page: 'cinema' }, { label: 'Restaurantes', page: 'discover', params: { q: 'restaurante' } }, { label: 'Eventos', page: 'events' },
  ] };
  if (kind === 'nublado') return { title: 'Dia nublado: dá para sair', items: [
    { label: 'Passeios', page: 'tours' }, { label: 'Restaurantes', page: 'discover', params: { q: 'restaurante' } }, { label: 'Eventos', page: 'events' },
  ] };
  return { title: 'Hoje é dia de sol', items: [
    { label: 'Praias', page: 'discover', params: { q: 'praia' } }, { label: 'Passeios', page: 'tours' }, { label: 'Mapa', page: 'map' },
  ] };
};

const URL_ = 'https://api.open-meteo.com/v1/forecast?latitude=-22.8794&longitude=-42.0186&current=temperature_2m,precipitation,weather_code,wind_speed_10m&timezone=America%2FSao_Paulo';
const KEY = 'lg_weather_v2';
const TTL = 30 * 60 * 1000;

export const fetchDayWeather = async (where?: { lat: number; lng: number } | null): Promise<DayWeather | null> => {
  const lat = where ? where.lat.toFixed(2) : '-22.88';
  const lng = where ? where.lng.toFixed(2) : '-42.02';
  const key = `${KEY}:${lat}:${lng}`;
  try {
    const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(key) : null;
    if (raw) { const c = JSON.parse(raw); if (Date.now() - c.at < TTL) return c.w as DayWeather; }
  } catch { /* sem cache */ }
  try {
    const r = await fetch(where ? URL_.replace('latitude=-22.8794', `latitude=${lat}`).replace('longitude=-42.0186', `longitude=${lng}`) : URL_);
    if (!r.ok) return null;
    const j = await r.json();
    const c = j?.current;
    if (!c || typeof c.weather_code !== 'number') return null;
    const w: DayWeather = { kind: classifyWeather(c.weather_code, Number(c.precipitation) || 0), temp: Number.isFinite(c.temperature_2m) ? Math.round(c.temperature_2m) : null, windKmh: Number.isFinite(c.wind_speed_10m) ? Math.round(c.wind_speed_10m) : null };
    try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), w })); } catch { /* ok */ }
    return w;
  } catch { return null; }
};
