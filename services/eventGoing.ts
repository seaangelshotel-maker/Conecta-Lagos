/**
 * "Eu vou" nos eventos. Só com conta. Um registro por pessoa e evento: `event_going/{eventId}_{uid}`.
 * O nome guardado é curto (primeiro nome + inicial) porque a contagem e os 3 primeiros nomes são públicos;
 * a lista completa é do dono do evento e do admin (painel).
 */
import { collection, deleteDoc, doc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { db } from './firebase';
import { shortName } from './eventGoingRules';
export { shortName, goingLabel } from './eventGoingRules';

const COL = 'event_going';

export interface Going { uid: string; eventId: string; name: string; createdAt: string }

export const listGoing = async (eventId: string): Promise<Going[]> => {
  try {
    const s = await getDocs(query(collection(db, COL), where('eventId', '==', eventId)));
    return s.docs.map(d => d.data() as Going).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  } catch { return []; }
};

export const setGoing = async (eventId: string, user: { id: string; name: string; surname?: string }, going: boolean): Promise<void> => {
  const ref = doc(db, COL, `${eventId}_${user.id}`);
  if (!going) { await deleteDoc(ref); return; }
  await setDoc(ref, { uid: user.id, eventId, name: shortName(user.name, user.surname), createdAt: new Date().toISOString() });
};

