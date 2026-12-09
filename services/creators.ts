/** Cadastro de criadores: envio do formulário público e leitura no admin. */
import { auth } from './firebase';

export const CREATOR_NICHES = ['Viagem e turismo', 'Gastronomia', 'Lifestyle', 'Praia e esportes', 'Eventos e noite', 'Humor', 'Família', 'Outro'];
export const CREATOR_SIZES = ['Até 5 mil', '5 a 20 mil', '20 a 50 mil', '50 a 100 mil', 'Mais de 100 mil'];
export type CreatorStatus = 'novo' | 'analise' | 'aprovado' | 'recusado';
export const CREATOR_STATUS_LABEL: Record<CreatorStatus, string> = { novo: 'Novo', analise: 'Em análise', aprovado: 'Aprovado', recusado: 'Recusado' };

export interface CreatorForm { name: string; instagram: string; whatsapp: string; email: string; city: string; niche: string; size: string; otherNetworks: string; mediaKit: string; message: string; consent: boolean; website?: string }
export interface CreatorRow { id: string; name: string; instagram: string; whatsapp: string; email: string; city: string; niche: string; size: string; otherNetworks: string; mediaKit: string; message: string; status: CreatorStatus; note: string; createdAt: number; updatedAt: number }

export const submitCreator = async (f: CreatorForm): Promise<void> => {
  const r = await fetch('/api/email?action=creator-apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error || 'Não foi possível enviar agora. Tente de novo.');
};

const authed = async (action: string, body?: unknown) => {
  const t = await auth.currentUser?.getIdToken();
  if (!t) throw new Error('Entre na sua conta de administrador.');
  const r = await fetch(`/api/email?action=${action}`, { method: 'POST', headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error || 'Falha na solicitação.');
  return j;
};

export const getCreators = async (): Promise<CreatorRow[]> => (await authed('creators-list')).items || [];
export const updateCreator = async (id: string, patch: { status?: CreatorStatus; note?: string }): Promise<void> => { await authed('creators-update', { id, ...patch }); };
