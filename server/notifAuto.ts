/**
 * Automação ORGÂNICA no servidor. Etapa 3: SIMULAÇÃO (lê o que existe, propõe candidatos, calcula quem receberia).
 * Não envia nada e não grava nada. Os documentos lidos: eventos publicados, cupons que vencem, matérias recentes,
 * pedidos da Ajuda e, só se houver candidato, os aparelhos (para gastar poucas leituras do Firestore).
 */
import type { Firestore } from 'firebase-admin/firestore';
import type { AppEvent, BlogPost, Coupon, Opportunity } from '../types';
import { Candidate, DetectInput, SimReport, detectCandidates, simulate, FRESH_DAYS } from '../services/notifCandidates.js';
import { dateBRT } from '../services/reminderRules.js';
import { loadDevices } from './notifDeliver.js';

const rows = <T,>(s: { docs: { id: string; data: () => any }[] }) => s.docs.map(d => ({ id: d.id, ...(d.data() as object) }) as T);

export const loadSources = async (db: Firestore, now: number): Promise<DetectInput> => {
  const today = dateBRT(now), dayAfter = dateBRT(now, 2), since = dateBRT(now, -FRESH_DAYS);
  const [ev, cp, po, op] = await Promise.all([
    db.collection('events').where('status', '==', 'published').get(),
    db.collection('coupons').where('expiryDate', '>=', today).where('expiryDate', '<', dayAfter).get(),
    db.collection('blog_posts').where('date', '>=', since).get(),
    db.collection('opportunities').where('status', '==', 'published').get(),
  ]);
  return { events: rows<AppEvent>(ev), coupons: rows<Coupon>(cp), posts: rows<BlogPost>(po), opportunities: rows<Opportunity>(op), now };
};

export interface AutoPlan { candidates: Candidate[]; report: SimReport }

/** Candidatos de agora + simulação sobre os aparelhos reais. Somente leitura. */
export const simulateAuto = async (db: Firestore, now: number = Date.now()): Promise<AutoPlan> => {
  const candidates = detectCandidates(await loadSources(db, now));
  if (!candidates.length) return { candidates, report: { at: new Date(now).toISOString(), devices: 0, candidates: [], reachedDevices: 0, threshold: 60 } };
  const devices = await loadDevices(db);
  return { candidates, report: simulate(candidates, devices, now) };
};
