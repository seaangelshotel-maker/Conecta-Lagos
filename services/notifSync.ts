/**
 * Sincronização das preferências de aviso entre a CONTA e os aparelhos.
 * A conta guarda as escolhas em notif_prefs/{uid}; cada aparelho continua com o seu registro em push_tokens.
 * Vale o mais recente (mergePrefs); o consentimento de ofertas é decidido à parte, nunca ligado por empate.
 * Nada aqui envia aviso: só escolhas da pessoa.
 */
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { NotifPrefs, sanitizePrefs, toAccountFields } from './notifPrefs';
export { planSync } from './notifPrefs';
export type { SyncPlan } from './notifPrefs';

export const readAccountPrefs = async (uid: string): Promise<NotifPrefs | null> => {
  const snap = await getDoc(doc(db, 'notif_prefs', uid));
  return snap.exists() ? sanitizePrefs(snap.data(), (snap.data() as any)?.updatedAt) : null;
};

export const writeAccountPrefs = async (uid: string, p: NotifPrefs): Promise<void> => {
  await setDoc(doc(db, 'notif_prefs', uid), { uid, ...toAccountFields(p) });
};
