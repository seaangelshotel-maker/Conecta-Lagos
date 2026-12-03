/** Interruptores de segurança das notificações (painel do admin). O servidor lê o mesmo documento antes de qualquer envio. */
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { NotifSettings, sanitizeSettings } from './notifSettings';

const ref = () => doc(db, 'settings', 'notif');

export const getNotifSettings = async (): Promise<NotifSettings> => {
  const s = await getDoc(ref());
  return sanitizeSettings(s.exists() ? s.data() : undefined);
};

export const saveNotifSettings = async (patch: Partial<Pick<NotifSettings, 'enabled' | 'adsEnabled' | 'autoOrganic' | 'behavior' | 'autoModes'>>, uid: string): Promise<void> => {
  await setDoc(ref(), { ...patch, updatedAt: new Date().toISOString(), updatedBy: uid }, { merge: true });
};
