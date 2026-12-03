/** Etapa 7 (servidor): calcula a afinidade positiva (aberturas confiáveis por tipo) só para quem consentiu. Só lê; nada é gravado no aparelho. */
import type { Firestore } from 'firebase-admin/firestore';
import type { DeviceInfo } from '../services/notifGate.js';
import type { DetectorId } from '../services/notifCandidates.js';
import { BEHAVIOR_WINDOW_DAYS, behaviorAllowed, computeAffinity } from '../services/notifBehavior.js';
import { deviceKeyOf } from './notifHealth.js';

export const enrichAffinity = async (db: Firestore, devices: DeviceInfo[], enabled: boolean, now: number): Promise<DeviceInfo[]> => {
  if (!enabled || !devices.some(d => behaviorAllowed(d.behavior))) return devices;
  const since = new Date(now - BEHAVIOR_WINDOW_DAYS * 86400000).toISOString();
  const [op, q] = await Promise.all([db.collection('notif_opens').where('at', '>=', since).get(), db.collection('notif_queue').get()]);
  const refToType = new Map<string, DetectorId>();
  q.docs.forEach(d => { const x = d.data() as any; if (x?.auto?.detector) refToType.set(`n_${d.id}`, x.auto.detector as DetectorId); });
  const byDevice = new Map<string, { ref: string; at: string }[]>();
  op.docs.forEach(d => { const x = d.data() as any; if (x?.deviceKey) byDevice.set(x.deviceKey, [...(byDevice.get(x.deviceKey) || []), { ref: String(x.ref), at: String(x.at) }]); });
  return devices.map(d => behaviorAllowed(d.behavior) ? { ...d, affinity: computeAffinity(byDevice.get(deviceKeyOf(d.id)) || [], refToType, now) } : d);
};
