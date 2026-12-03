/** Cliente da automação orgânica (painel do admin). Simular e gerar propostas na fila (modo revisar): nada daqui envia push. */
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { auth, db } from './firebase';
import type { Candidate, SimReport } from './notifCandidates';

export interface AutoPlan { candidates: Candidate[]; report: SimReport }

const call = async (action: string, extra: Record<string, unknown> = {}) => {
  const token = await auth.currentUser?.getIdToken();
  const r = await fetch('/api/push-send', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ action, ...extra }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Falha na automação.');
  return j;
};

export const simulateAutomation = (): Promise<AutoPlan> => call('auto-simulate');

export interface RunLog {
  id: string; at: string; trigger: 'manual' | 'relogio'; by?: string; status: 'ok' | 'pulado' | 'erro'; reason?: string;
  candidates: number; proposed: number; existing: number; invalid: number; expired: number; devices: number; ms: number; error?: string;
  autoSent: number; autoFailed: number; autoBlocked: number;
  fatigued?: number; cleaned?: number;
}

/** Registro diário da higiene da base (pausa por cansaço e limpeza). */
export interface HygieneRow { id: string; kind: 'higiene'; at: string; day: string; devices: number; fatigued: number; cleaned: number; opensRead: number; ms: number }

/** Gera as propostas na Fila (status "aguardando"). Não envia. */
export const runAutomation = (): Promise<RunLog> => call('auto-run');

export const listRuns = async (n = 8): Promise<(RunLog | HygieneRow)[]> => {
  const s = await getDocs(query(collection(db, 'notif_runs'), orderBy('at', 'desc'), limit(n)));
  return s.docs.map(d => ({ ...(d.data() as object) }) as RunLog | HygieneRow);
};
