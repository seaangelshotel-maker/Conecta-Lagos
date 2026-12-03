/**
 * Notificações push (Firebase Cloud Messaging).
 * - Web/PWA: usa o service worker do app (/sw.js) e a chave VAPID (VITE_FIREBASE_VAPID_KEY).
 * - App nativo (Capacitor): usa o plugin PushNotifications quando o container o tiver.
 * O aparelho fica em push_tokens/{token} com os temas escolhidos; o envio é feito no servidor (api/push-send).
 * A permissão só é pedida quando a pessoa ativa os avisos.
 */
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from './firebase';
import { firebaseApp } from './firebase';
import { isNative, platform } from './native';
import { NotifPrefs, defaultPrefs, sanitizePrefs, toDeviceFields, planSync } from './notifPrefs';
import { readAccountPrefs, writeAccountPrefs } from './notifSync';

export const PUSH_TOPICS = [
  { id: 'cupons', label: 'Cupons e ofertas novas' },
  { id: 'materias', label: 'Matérias e notícias do Feed' },
  { id: 'eventos', label: 'Eventos na região' },
  { id: 'ajuda', label: 'Novidades da Ajuda Colaborativa' },
  { id: 'lembretes', label: 'Lembretes dos meus eventos e cupons' },
] as const;
export type PushTopic = typeof PUSH_TOPICS[number]['id'];

const VAPID = (import.meta as any).env?.VITE_FIREBASE_VAPID_KEY as string | undefined;
const LS = 'lagosgo_push_v1';
const LS_PREFS = 'lagosgo_notif_prefs_v1';

export interface PushState { token: string; topics: PushTopic[]; platform: string }

export const savedPush = (): PushState | null => { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch { return null; } };
const remember = (s: PushState | null) => { try { if (s) localStorage.setItem(LS, JSON.stringify(s)); else localStorage.removeItem(LS); } catch { /* ok */ } };

/** Preferências guardadas neste aparelho (cidade, temas, silêncio, consentimento de ofertas). */
export const savedPrefs = (): NotifPrefs => { try { return sanitizePrefs(JSON.parse(localStorage.getItem(LS_PREFS) || 'null')); } catch { return defaultPrefs(); } };
/** Escolhas guardadas neste aparelho, ou null se ainda não há nenhuma (para a sincronização não tratar o padrão como escolha). */
export const savedPrefsOrNull = (): NotifPrefs | null => {
  try { const raw = localStorage.getItem(LS_PREFS); return raw ? sanitizePrefs(JSON.parse(raw)) : null; } catch { return null; }
};
const rememberPrefs = (p: NotifPrefs) => { try { localStorage.setItem(LS_PREFS, JSON.stringify(p)); } catch { /* ok */ } };

/** Push disponível neste aparelho e configurado no projeto? */
export const pushAvailability = (): { ok: boolean; reason?: string } => {
  if (isNative()) return (window as any).Capacitor?.Plugins?.PushNotifications ? { ok: true } : { ok: false, reason: 'O aplicativo ainda não tem o módulo de notificações.' };
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { ok: false, reason: 'Este navegador não recebe notificações. No iPhone, instale o app na tela inicial primeiro.' };
  }
  if (!VAPID) return { ok: false, reason: 'As notificações ainda estão sendo configuradas.' };
  return { ok: true };
};

const storeToken = async (token: string, topics: PushTopic[], uid?: string | null, prefs?: NotifPrefs) => {
  const now = new Date().toISOString();
  const p = prefs ?? savedPrefs();
  const data: Record<string, unknown> = { token, topics, platform: platform(), updatedAt: now, lang: navigator.language || 'pt-BR', opensFrom: opensFrom(Date.now()), ...toDeviceFields(p) };
  if (uid) data.uid = uid;
  await setDoc(doc(db, 'push_tokens', token), data, { merge: true });
  const st = { token, topics, platform: platform() };
  remember(st);
  rememberPrefs(p);
  return st;
};

const nativeToken = (): Promise<string> => new Promise((resolve, reject) => {
  const P = (window as any).Capacitor.Plugins.PushNotifications;
  const timer = setTimeout(() => reject(new Error('O Android não devolveu o código do aparelho (tempo esgotado). Verifique se a internet e o Google Play Services estão ativos.')), 20000);
  const done = (fn: () => void) => { clearTimeout(timer); fn(); };
  Promise.resolve(P.requestPermissions()).then(async (r: any) => {
    if (r?.receive !== 'granted') { done(() => reject(new Error('Permissão de notificação negada no Android.'))); return; }
    await P.addListener('registration', (t: any) => done(() => resolve(t.value)));
    await P.addListener('registrationError', (e: any) => done(() => reject(new Error(`Falha no registro do aparelho: ${e?.error || e?.message || 'erro desconhecido'}`))));
    await P.register();
  }).catch((e: any) => done(() => reject(new Error(`Falha ao ativar: ${e?.message || e}`))));
});

/** Ativa (ou atualiza) os avisos com os temas escolhidos. */
export const enablePush = async (topics: PushTopic[], uid?: string | null, prefs?: NotifPrefs): Promise<PushState> => {
  const av = pushAvailability();
  if (!av.ok) throw new Error(av.reason);
  if (isNative()) return storeToken(await nativeToken(), topics, uid, prefs);
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Permissão negada. Para receber avisos, libere as notificações nas configurações do navegador.');
  const { getMessaging, getToken } = await import('firebase/messaging');
  const reg = await navigator.serviceWorker.register('/sw.js');
  const token = await getToken(getMessaging(firebaseApp), { vapidKey: VAPID, serviceWorkerRegistration: reg });
  if (!token) throw new Error('Não foi possível registrar este aparelho.');
  return storeToken(token, topics, uid, prefs);
};

/** Salva as preferências: sempre neste aparelho; e no registro do aparelho se os avisos estiverem ativos. */
export const updatePrefs = async (prefs: NotifPrefs, uid?: string | null): Promise<NotifPrefs> => {
  const p = sanitizePrefs(prefs, new Date().toISOString());
  rememberPrefs(p);
  const s = savedPush();
  if (s) {
    await setDoc(doc(db, 'push_tokens', s.token), { ...toDeviceFields(p), updatedAt: new Date().toISOString() }, { merge: true });
    if (p.topics) remember({ ...s, topics: p.topics as PushTopic[] });
  }
  // Com conta, as escolhas acompanham a pessoa nos outros aparelhos. Falha aqui não desfaz o que já foi salvo no aparelho.
  if (uid) await writeAccountPrefs(uid, p).catch(() => undefined);
  return p;
};

const RENEW_KEY = 'lagosgo_push_renew_v1';
const OPENS_FROM_KEY = 'lagosgo_opens_from_v1';
/** Desde quando este aparelho mede a abertura dos avisos (guardado uma vez; sobrevive a troca de token). */
const opensFrom = (now: number): string => {
  try { const v = localStorage.getItem(OPENS_FROM_KEY); if (v) return v; const n = new Date(now).toISOString(); localStorage.setItem(OPENS_FROM_KEY, n); return n; } catch { return new Date(now).toISOString(); }
};
const RENEW_EVERY_MS = 12 * 60 * 60 * 1000;

/**
 * Ao abrir o app: traz as escolhas da conta, junta com as do aparelho e renova o registro do aparelho
 * (token, conta, idioma, data). No máximo uma vez a cada 12 h. Nunca pede permissão nem liga avisos sozinho.
 * Se o token mudou, o registro novo é criado com as mesmas escolhas e o antigo é apagado.
 */
export const syncOnOpen = async (uid?: string | null, now = Date.now()): Promise<'pulado' | 'ok'> => {
  try { const last = Number(localStorage.getItem(RENEW_KEY) || 0); if (last && now - last < RENEW_EVERY_MS) return 'pulado'; } catch { /* ok */ }
  let prefs = savedPrefsOrNull();
  if (uid) {
    const plan = planSync(await readAccountPrefs(uid).catch(() => null), prefs);
    prefs = plan.merged;
    if (plan.writeLocal) rememberPrefs(prefs);
    if (plan.writeAccount) await writeAccountPrefs(uid, prefs).catch(() => undefined);
  }
  const s = savedPush();
  if (s) {
    const fields: Record<string, unknown> = { token: s.token, platform: platform(), updatedAt: new Date(now).toISOString(), lang: navigator.language || 'pt-BR', opensFrom: opensFrom(now), ...(prefs ? toDeviceFields(prefs) : {}) };
    if (uid) fields.uid = uid;
    let current = s.token;
    try {
      if (!isNative() && typeof Notification !== 'undefined' && Notification.permission === 'granted' && VAPID && 'serviceWorker' in navigator) {
        const { getMessaging, getToken } = await import('firebase/messaging');
        const reg = await navigator.serviceWorker.register('/sw.js');
        current = (await getToken(getMessaging(firebaseApp), { vapidKey: VAPID, serviceWorkerRegistration: reg })) || s.token;
      }
    } catch { current = s.token; }
    if (current !== s.token) {
      // O token mudou: o registro antigo some e o novo nasce com as escolhas. Contadores de envio do dia recomeçam,
      // mas o limite por conta (aparelhos com a mesma conta) continua valendo.
      await setDoc(doc(db, 'push_tokens', current), { ...fields, token: current, topics: s.topics }, { merge: true });
      await deleteDoc(doc(db, 'push_tokens', s.token)).catch(() => undefined);
      remember({ ...s, token: current });
    } else {
      await setDoc(doc(db, 'push_tokens', s.token), fields, { merge: true });
    }
  }
  try { localStorage.setItem(RENEW_KEY, String(now)); } catch { /* ok */ }
  return 'ok';
};

export const disablePush = async () => {
  const s = savedPush();
  if (s) await deleteDoc(doc(db, 'push_tokens', s.token)).catch(() => undefined);
  if (!isNative()) {
    try { const { getMessaging, deleteToken } = await import('firebase/messaging'); await deleteToken(getMessaging(firebaseApp)); } catch { /* ok */ }
  }
  remember(null);
};
