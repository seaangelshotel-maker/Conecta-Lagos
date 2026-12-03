/** Acesso do painel (admin) à fila notif_queue e aos aparelhos. O envio em si é feito no servidor. */
import { collection, doc, getDocs, limit, orderBy, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { auth, db } from './firebase';
import { QueueItem, QueueKind, QueueStatus, QueueAudience, QueueSponsor, DeviceInfo } from './notifQueue';

export interface NewQueueItem {
  kind: QueueKind; title: string; body: string; link: string; audience: QueueAudience; sponsor?: QueueSponsor;
  status: 'rascunho' | 'aguardando';
}

export const createQueueItem = async (n: NewQueueItem, uid: string): Promise<string> => {
  const ref = doc(collection(db, 'notif_queue'));
  const data: Record<string, unknown> = {
    id: ref.id, kind: n.kind, status: n.status, ref: `n_${ref.id}`, title: n.title.trim(), body: n.body.trim(), link: n.link.trim(),
    audience: n.audience, createdBy: uid, createdAt: new Date().toISOString(),
  };
  if (n.sponsor) data.sponsor = n.sponsor;
  await setDoc(ref, data);
  return ref.id;
};

export const listQueue = async (): Promise<QueueItem[]> => {
  const s = await getDocs(query(collection(db, 'notif_queue'), orderBy('createdAt', 'desc'), limit(50)));
  return s.docs.map(d => ({ ...(d.data() as QueueItem), id: d.id }));
};

/** Todos os avisos orgânicos da fila (para o histórico de aprovações que libera o envio automático). */
export const listOrganicQueue = async (): Promise<QueueItem[]> => {
  const s = await getDocs(query(collection(db, 'notif_queue'), where('kind', '==', 'organica')));
  return s.docs.map(d => ({ ...(d.data() as QueueItem), id: d.id }));
};

export const setQueueStatus = (id: string, status: QueueStatus, approvalBy?: string) =>
  updateDoc(doc(db, 'notif_queue', id), approvalBy ? { status, approval: { by: approvalBy, at: new Date().toISOString() } } : { status });

/** Aparelhos cadastrados (só admin lê), para estimar o público com a mesma regra do envio. */
export const loadDevices = async (): Promise<DeviceInfo[]> => {
  const s = await getDocs(collection(db, 'push_tokens'));
  return s.docs.map(d => ({ id: d.id, ...(d.data() as object) }) as DeviceInfo);
};

export const sendQueueNow = async (id: string) => {
  const token = await auth.currentUser?.getIdToken();
  const r = await fetch('/api/push-send', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ action: 'queue-send', queueId: id }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Falha no envio.');
  return j as { sent: number; failed: number; removed: number; eligible: number };
};
