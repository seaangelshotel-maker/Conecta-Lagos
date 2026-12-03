/** Cliente da automação orgânica (painel do admin). Etapa 3: só simulação, sem envio. */
import { auth } from './firebase';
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
