/**
 * Preferências de avisos e consentimento (puro, sem Firebase).
 * Guarda o que a PESSOA escolheu: perfil (mora aqui, está visitando, está planejando viajar), cidade,
 * cidades que acompanha, cidades de destino (só para quem planeja viajar), temas, silêncio, frequência
 * e o consentimento (separado) para ofertas de parceiros, com versão do texto, data e origem.
 * Nada aqui é inferido por localização ou comportamento: só o que foi informado.
 */
import { REGION_MUNICIPALITIES } from './regionGeo';
import { BEHAVIOR_CONSENT_VERSION, BehaviorConsent } from './notifBehavior';

/** Versão do texto de consentimento de ofertas. Mudou o texto → mude a versão e peça de novo. */
export const ADS_CONSENT_VERSION = 'ofertas-v1';

/** Texto mostrado ao pedir o consentimento. Qualquer mudança aqui exige nova ADS_CONSENT_VERSION. */
export const ADS_CONSENT_TEXT = 'Quero receber também ofertas de empresas parceiras da Lagos GO. Esses avisos vêm marcados como "Patrocinado", são raros e posso desligar quando quiser.';

export type AdsOrigin = 'tela_avisos' | 'cadastro' | 'perfil';
export type NotifFreq = 'normal' | 'menos';
/** Perfil DECLARADO pela pessoa. Nunca deduzido de localização. */
export const NOTIF_PROFILES = ['morador', 'visitante', 'planejando'] as const;
export type NotifProfile = typeof NOTIF_PROFILES[number];
/** Categorias de aviso que a pessoa pode ligar e desligar uma a uma. */
export const NOTIF_TOPIC_IDS = ['cupons', 'materias', 'eventos', 'ajuda', 'lembretes'] as const;

export interface AdsConsent { on: boolean; at: string; v: string; origin: AdsOrigin }
export interface QuietHours { from: number; to: number }
export interface NotifPrefs {
  profile: NotifProfile | null;
  cityId: string | null;
  follow: string[];
  /** Cidades de destino. Só vale com profile "planejando"; nos outros perfis fica vazio. */
  dest: string[];
  /** Categorias ligadas. null = ainda não escolheu neste registro (mantém o que o aparelho já tem). */
  topics: string[] | null;
  interests: string[];
  /** Consentimento PRÓPRIO para personalizar pelo que a pessoa abre (separado do de ofertas). null = nunca respondeu. */
  behavior: BehaviorConsent | null;
  quiet: QuietHours;
  freq: NotifFreq;
  ads: AdsConsent | null;
  updatedAt: string;
}

export const DEFAULT_QUIET: QuietHours = { from: 22, to: 8 };
export const MAX_FOLLOW = REGION_MUNICIPALITIES.length;
export const MAX_INTERESTS = 10;
const CITY_IDS = new Set(REGION_MUNICIPALITIES.map(m => m.id));
const ORIGINS: AdsOrigin[] = ['tela_avisos', 'cadastro', 'perfil'];

export const defaultPrefs = (now = new Date().toISOString()): NotifPrefs => ({
  profile: null, cityId: null, follow: [], dest: [], topics: null, interests: [], behavior: null, quiet: { ...DEFAULT_QUIET }, freq: 'normal', ads: null, updatedAt: now,
});

const validCity = (v: unknown): v is string => typeof v === 'string' && CITY_IDS.has(v);
const hour = (v: unknown, fb: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 23 ? v : fb);
const uniq = <T,>(a: T[]) => Array.from(new Set(a));

/** Aceita qualquer coisa vinda do armazenamento e devolve preferências válidas. */
const sanitizeBehavior = (b: any): BehaviorConsent | null =>
  b && typeof b === 'object' && typeof b.on === 'boolean' && typeof b.at === 'string' && typeof b.v === 'string' && ORIGINS.includes(b.origin)
    ? { on: b.on, at: b.at.slice(0, 40), v: b.v.slice(0, 20), origin: b.origin as BehaviorConsent['origin'] } : null;

export const sanitizePrefs = (raw: unknown, now = new Date().toISOString()): NotifPrefs => {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  const ads = r.ads && typeof r.ads === 'object' && typeof r.ads.on === 'boolean' && typeof r.ads.at === 'string'
    && typeof r.ads.v === 'string' && ORIGINS.includes(r.ads.origin)
    ? { on: r.ads.on, at: r.ads.at.slice(0, 40), v: r.ads.v.slice(0, 20), origin: r.ads.origin as AdsOrigin }
    : null;
  const profile: NotifProfile | null = (NOTIF_PROFILES as readonly string[]).includes(r.profile) ? r.profile : null;
  const from = hour(r.quiet?.from, DEFAULT_QUIET.from), to = hour(r.quiet?.to, DEFAULT_QUIET.to);
  return {
    profile,
    cityId: validCity(r.cityId) ? r.cityId : null,
    follow: uniq(Array.isArray(r.follow) ? r.follow.filter(validCity) : []).slice(0, MAX_FOLLOW),
    dest: profile === 'planejando' ? uniq(Array.isArray(r.dest) ? r.dest.filter(validCity) : []).slice(0, MAX_FOLLOW) : [],
    topics: Array.isArray(r.topics) ? uniq(r.topics.filter((x: unknown): x is string => (NOTIF_TOPIC_IDS as readonly string[]).includes(x as string))) : null,
    interests: uniq(Array.isArray(r.interests) ? r.interests.filter((x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 30) : []).slice(0, MAX_INTERESTS),
    // Sem silêncio nenhum (início = fim) não é aceito: volta para o padrão.
    quiet: from === to ? { ...DEFAULT_QUIET } : { from, to },
    freq: r.freq === 'menos' ? 'menos' : 'normal',
    ads,
    behavior: sanitizeBehavior(r.behavior),
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt.slice(0, 40) : now,
  };
};

/** Liga/desliga o consentimento de ofertas, registrando versão, data e origem. */
export const withAdsConsent = (p: NotifPrefs, on: boolean, origin: AdsOrigin, now = new Date().toISOString()): NotifPrefs =>
  ({ ...p, ads: { on, at: now, v: ADS_CONSENT_VERSION, origin }, updatedAt: now });

/** Liga/desliga a personalização por comportamento, com versão, data e origem. Independente do consentimento de ofertas. */
export const withBehaviorConsent = (p: NotifPrefs, on: boolean, origin: AdsOrigin, now = new Date().toISOString()): NotifPrefs =>
  ({ ...p, behavior: { on, at: now, v: BEHAVIOR_CONSENT_VERSION, origin }, updatedAt: now });

/** Só vale como consentido se está ligado E é da versão atual do texto. */
export const adsAllowed = (p: NotifPrefs | null | undefined): boolean =>
  !!p?.ads && p.ads.on === true && p.ads.v === ADS_CONSENT_VERSION;

const t = (s: string | undefined) => { const n = s ? Date.parse(s) : NaN; return Number.isNaN(n) ? 0 : n; };

/**
 * Junta o que está na conta com o que está no aparelho.
 * Vale o mais recente, mas o consentimento é decidido sozinho: o registro com data mais recente vence,
 * e em empate prevalece o "não" (nunca ligar oferta por empate).
 */
export const mergePrefs = (account: NotifPrefs | null, device: NotifPrefs | null): NotifPrefs => {
  if (!account && !device) return defaultPrefs();
  if (!account) return device!;
  if (!device) return account;
  const base = t(account.updatedAt) >= t(device.updatedAt) ? account : device;
  let ads: AdsConsent | null = account.ads || device.ads || null;
  if (account.ads && device.ads) {
    const a = t(account.ads.at), d = t(device.ads.at);
    ads = a > d ? account.ads : d > a ? device.ads : (account.ads.on ? device.ads : account.ads);
  }
  let behavior: BehaviorConsent | null = account.behavior || device.behavior || null;
  if (account.behavior && device.behavior) {
    const a = t(account.behavior.at), d = t(device.behavior.at);
    behavior = a > d ? account.behavior : d > a ? device.behavior : (account.behavior.on ? device.behavior : account.behavior);
  }
  return { ...base, ads, behavior };
};

/** Campos que vão para push_tokens/{token} (os mesmos que as regras permitem o aparelho gravar). */
export const toDeviceFields = (p: NotifPrefs) => ({
  profile: p.profile, cityId: p.cityId, follow: p.follow, dest: p.dest, interests: p.interests, quiet: p.quiet, freq: p.freq,
  ...(p.topics ? { topics: p.topics } : {}),
  ...(p.ads ? { ads: p.ads } : {}),
  ...(p.behavior ? { behavior: p.behavior } : {}),
});

/** Campos da conta (notif_prefs/{uid}): os mesmos do aparelho, sempre completos. */
export const toAccountFields = (p: NotifPrefs) => ({ ...toDeviceFields(p), topics: p.topics ?? null, updatedAt: p.updatedAt });

/** Mudou alguma escolha? (ignora a data) Serve para não gravar à toa. */
export const sameChoices = (a: NotifPrefs, b: NotifPrefs): boolean =>
  JSON.stringify({ ...a, updatedAt: '' }) === JSON.stringify({ ...b, updatedAt: '' });

export interface SyncPlan { merged: NotifPrefs; writeAccount: boolean; writeLocal: boolean }

/** Decide o que gravar, sem tocar em rede. `local` = null quando este aparelho ainda não tem escolhas guardadas. */
export const planSync = (account: NotifPrefs | null, local: NotifPrefs | null): SyncPlan => {
  const merged = mergePrefs(account, local);
  return {
    merged,
    writeAccount: !!(account || local) && (!account || !sameChoices(account, merged)),
    writeLocal: !local || !sameChoices(local, merged),
  };
};

