/**
 * Abertura CONFIÁVEL dos avisos (Etapa 6).
 * Conta 1 abertura por aparelho e por aviso, só quando: o link veio do envio (?ref=n_<aviso>), a tela está visível e o aparelho
 * é um dos que receberam avisos (tem registro de push). O id do documento (aviso + aparelho) impede contar duas vezes,
 * mesmo recarregando ou abrindo de novo. O aparelho é identificado por um código derivado do token (nunca o token).
 * Não mede interesse: só diz "abriu". Quem não abre não é "sem interesse".
 */
import { doc, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { savedPush } from './pushService';
import { refFromLink, deviceKeyOf } from './notifOpenRules';

const SEEN = 'lagosgo_notif_opens_v1';
const seenRefs = (): string[] => { try { return JSON.parse(localStorage.getItem(SEEN) || '[]'); } catch { return []; } };

/** Registra a abertura, se for válida. Nunca lança erro: medir não pode atrapalhar abrir o app. */
export const recordNotifOpen = async (link?: string, uid?: string | null): Promise<'registrada' | 'ignorada'> => {
  try {
    const ref = refFromLink(link ?? (typeof window !== 'undefined' ? window.location.search : ''));
    if (!ref) return 'ignorada';
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return 'ignorada';
    const push = savedPush();
    if (!push?.token) return 'ignorada';
    const seen = seenRefs();
    if (seen.includes(ref)) return 'ignorada';
    const key = await deviceKeyOf(push.token);
    const now = new Date().toISOString();
    await setDoc(doc(db, 'notif_opens', `${ref}_${key}`), { ref, deviceKey: key, ...(uid ? { uid } : {}), at: now, day: now.slice(0, 10) });
    try { localStorage.setItem(SEEN, JSON.stringify([...seen, ref].slice(-50))); } catch { /* ok */ }
    return 'registrada';
  } catch { return 'ignorada'; }
};
