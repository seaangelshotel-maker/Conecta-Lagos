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

export interface Suggestion { label: string; page: string; params?: any; count?: number }

/** O que o app realmente tem hoje. Campo ausente = não sabemos (mantém a sugestão); 0 = não tem (some). */
export interface Availability { events?: number; cinema?: number | null; praias?: number; trilhas?: number; restaurantes?: number }

const S = {
  praias: { label: 'Praias', page: 'discover', params: { q: 'praia' } },
  trilhas: { label: 'Trilhas', page: 'discover', params: { q: 'trilha' } },
  passeios: { label: 'Passeios', page: 'tours' },
  mapa: { label: 'Mapa', page: 'map' },
  cinema: { label: 'Cinema', page: 'cinema' },
  eventos: { label: 'Eventos', page: 'events' },
  restaurantes: { label: 'Restaurantes', page: 'discover', params: { q: 'restaurante' } },
} as const;
type Key = keyof typeof S;

const baseFor = (kind: DayWeather['kind'], night: boolean): { title: (h: number | null) => string; keys: Key[] } => {
  if (night) {
    if (kind === 'chuva') return { title: () => 'Noite de chuva: plano B', keys: ['cinema', 'restaurantes', 'eventos'] };
    if (kind === 'nublado') return { title: h => (h !== null && h >= 80 ? 'Noite úmida' : 'Noite nublada'), keys: ['restaurantes', 'eventos', 'cinema'] };
    return { title: () => 'Noite de céu limpo', keys: ['restaurantes', 'eventos', 'cinema'] };
  }
  if (kind === 'chuva') return { title: () => 'Hoje tem chuva: plano B', keys: ['cinema', 'restaurantes', 'eventos'] };
  if (kind === 'nublado') return { title: () => 'Dia nublado: dá para sair', keys: ['passeios', 'cinema', 'eventos', 'restaurantes'] };
  return { title: () => 'Hoje é dia de sol', keys: ['praias', 'trilhas', 'passeios', 'mapa'] };
};

/** Plano do momento: tempo x período do dia x o que existe de verdade no app.
 *  Some o que está vazio, mostra contagem e põe na frente o que acontece hoje. */
export const suggestionsFor = (kind: DayWeather['kind'], night = false, humidity: number | null = null, avail: Availability = {}): { title: string; items: Suggestion[] } => {
  const base = baseFor(kind, night);
  const count = (k: Key): number | undefined => {
    if (k === 'eventos') return avail.events;
    if (k === 'cinema') return avail.cinema ?? undefined;
    if (k === 'praias') return avail.praias;
    if (k === 'trilhas') return avail.trilhas;
    if (k === 'restaurantes') return avail.restaurantes;
    return undefined;
  };
  let keys = base.keys.filter(k => count(k) !== 0);
  // Evento hoje vale mais que qualquer lista: sobe para a frente (à noite e no tempo ruim).
  if ((avail.events ?? 0) > 0 && (night || kind !== 'sol') && keys.includes('eventos')) keys = ['eventos', ...keys.filter(k => k !== 'eventos')];
  // Sol e nada de praia/trilha cadastrada: completa com passeios e mapa para não ficar vazio.
  if (keys.length === 0) keys = ['passeios', 'mapa'];
  const items = keys.map(k => {
    const c = count(k);
    const it: Suggestion = { ...S[k] };
    if (c && c > 0) {
      it.count = c;
      if (k === 'eventos') it.label = c === 1 ? '1 evento hoje' : `${c} eventos hoje`;
      else if (k === 'cinema') it.label = `Cinema (${c} ${c === 1 ? 'filme' : 'filmes'})`;
      else it.label = `${S[k].label} (${c})`;
    }
    return it;
  });
  return { title: base.title(humidity), items };
};

const nz = (x: string = '') => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Conta o que existe hoje: eventos em andamento/hoje, filmes com sessão hoje e lugares por tipo. */
export const availabilityFrom = (
  businesses: { subcategory?: string }[],
  events: { startDate: string; endDate?: string }[],
  filmsToday: unknown[] | null,
  today: string,
): Availability => {
  const sub = (name: string) => businesses.filter(b => nz(b.subcategory) === name).length;
  const events_ = events.filter(e => e.startDate <= today && (e.endDate && e.endDate >= e.startDate ? e.endDate : e.startDate) >= today).length;
  return { events: events_, cinema: filmsToday ? filmsToday.length : null, praias: sub('praias'), trilhas: sub('trilhas'), restaurantes: sub('restaurantes') };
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
