/**
 * Tempo do dia para a Home: sol ou chuva decidem as sugestões.
 * Fonte: Open-Meteo (sem chave), coordenadas de Cabo Frio (centro da região). Funções puras + um fetch com cache curto.
 */
export type DayWeather = {
  kind: 'chuva' | 'nublado' | 'sol'; temp: number | null; windKmh: number | null;
  /** É noite no local agora (a frase e as sugestões mudam). */
  night?: boolean; humidity?: number | null; feelsLike?: number | null;
};

/** Leitura do momento: além do código WMO, olha nuvens, umidade, chance de chuva e se é dia ou noite. */
export type WeatherExtra = { cloud?: number; humidity?: number; rainProb?: number; night?: boolean };

/** Códigos WMO: 51–67 e 80–82 = chuva/garoa, 95–99 = tempestade, 2–3 e 45–48 = nublado/neblina. */
export const classifyWeather = (code: number, precipMm = 0, x: WeatherExtra = {}): DayWeather['kind'] => {
  const cloud = x.cloud ?? 0, hum = x.humidity ?? 0, prob = x.rainProb ?? 0;
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95 || precipMm >= 0.1) return 'chuva';
  // Garoa que o satélite não pega: ar saturado, céu fechado e boa chance de chuva na hora.
  if (prob >= 60 && cloud >= 70) return 'chuva';
  if (hum >= 92 && cloud >= 85) return 'chuva';
  // À noite o modelo erra mais: com ar úmido não afirma céu limpo (evita "céu limpo" com garoa na rua).
  if (x.night && hum >= 80) return 'nublado';
  if (code === 3 || (code >= 45 && code <= 48) || code === 2 || cloud >= 60 || (hum >= 90 && cloud >= 40)) return 'nublado';
  return 'sol';
};

export interface Suggestion { label: string; page: string; params?: any }

export const suggestionsFor = (kind: DayWeather['kind'], night = false, humidity: number | null = null): { title: string; items: Suggestion[] } => {
  if (night) {
    const noite: Suggestion[] = [{ label: 'Restaurantes', page: 'discover', params: { q: 'restaurante' } }, { label: 'Eventos', page: 'events' }, { label: 'Cinema', page: 'cinema' }];
    if (kind === 'chuva') return { title: 'Noite de chuva: plano B', items: [{ label: 'Cinema', page: 'cinema' }, ...noite.filter(i => i.page !== 'cinema')] };
    if (kind === 'nublado') return { title: humidity !== null && humidity >= 80 ? 'Noite úmida' : 'Noite nublada', items: noite };
    return { title: 'Noite de céu limpo', items: noite };
  }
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

const URL_ = 'https://api.open-meteo.com/v1/forecast?latitude=-22.8794&longitude=-42.0186&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,cloud_cover,wind_speed_10m,is_day&hourly=precipitation_probability&forecast_days=1&timezone=America%2FSao_Paulo';
const KEY = 'lg_weather_v3';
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
    // Chance de chuva na hora atual (a lista "hourly" vem hora a hora; pega a hora do "current").
    const hour = String(c.time || '').slice(0, 13);
    const hi = Array.isArray(j?.hourly?.time) ? j.hourly.time.findIndex((t: string) => String(t).slice(0, 13) === hour) : -1;
    const prob = hi >= 0 ? Number(j.hourly.precipitation_probability?.[hi]) || 0 : 0;
    const num = (v: any) => (Number.isFinite(v) ? Math.round(v) : null);
    const night = c.is_day === 0;
    const humidity = num(c.relative_humidity_2m);
    const w: DayWeather = {
      kind: classifyWeather(c.weather_code, Number(c.precipitation) || 0, { cloud: Number(c.cloud_cover) || 0, humidity: humidity ?? 0, rainProb: prob, night }),
      temp: num(c.temperature_2m), windKmh: num(c.wind_speed_10m), night, humidity, feelsLike: num(c.apparent_temperature),
    };
    try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), w })); } catch { /* ok */ }
    return w;
  } catch { return null; }
};
