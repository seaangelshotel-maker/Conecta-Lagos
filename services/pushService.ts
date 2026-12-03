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
import { NotifPrefs, defaultPrefs, sanitizePrefs, toDeviceFields } from './notifPrefs';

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
const remember = (s: PushState | null) => { try { s ? localStorage.setItem(LS, JSON.stringify(s)) : localStorage.removeItem(LS); } catch { /* ok */ } };

/** Preferências guardadas neste aparelho (cidade, temas, silêncio, consentimento de ofertas). */
export const savedPrefs = (): NotifPrefs => { try { return sanitizePrefs(JSON.parse(localStorage.getItem(LS_PREFS) || 'null')); } catch { return defaultPrefs(); } };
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
  const data: Record<string, unknown> = { token, topics, platform: platform(), updatedAt: now, lang: navigator.language || 'pt-BR', ...toDeviceFields(p) };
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
export const updatePrefs = async (prefs: NotifPrefs): Promise<NotifPrefs> => {
  const p = sanitizePrefs(prefs, new Date().toISOString());
  rememberPrefs(p);
  const s = savedPush();
  if (s) await setDoc(doc(db, 'push_tokens', s.token), { ...toDeviceFields(p), updatedAt: new Date().toISOString() }, { merge: true });
  return p;
};

export const disablePush = async () => {
  const s = savedPush();
  if (s) await deleteDoc(doc(db, 'push_tokens', s.token)).catch(() => undefined);
  if (!isNative()) {
    try { const { getMessaging, deleteToken } = await import('firebase/messaging'); await deleteToken(getMessaging(firebaseApp)); } catch { /* ok */ }
  }
  remember(null);
};
