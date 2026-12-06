/** Cliente do Saleirinho (/api/email?action=saleirinho-*). Nunca fala com o OpenRouter nem com o banco: só com o servidor. */
import { auth } from './firebase';
import type { Card, More } from './saleirinhoRules';

export type { Card, More };
export interface Msg { role: 'user' | 'assistant'; content: string; cards?: Card[]; more?: More; error?: boolean }
export interface Loc { lat: number; lng: number }

export const getSaleirinhoStatus = async (): Promise<boolean> => {
  try { const r = await fetch('/api/email?action=saleirinho-status'); const j = await r.json(); const v = j?.enabled === true; try { localStorage.setItem('saleirinho_on_v1', v ? '1' : '0'); } catch { /* ok */ } return v; } catch { try { return localStorage.getItem('saleirinho_on_v1') === '1'; } catch { return false; } }
};

export const askSaleirinho = async (question: string, history: Msg[], loc: Loc | null): Promise<{ reply: string; cards: Card[]; more?: More }> => {
  const hist = history.filter(m => !m.error).slice(-8).map(m => ({ role: m.role, content: m.content }));
  let r: Response;
  try { r = await fetch('/api/email?action=saleirinho-chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, history: hist, loc }) }); }
  catch { throw new Error('Sem conexão. Confira a internet e tente de novo.'); }
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error || 'O Saleirinho não conseguiu responder agora.');
  return { reply: String(j.reply || ''), cards: Array.isArray(j.cards) ? j.cards : [], more: j.more && typeof j.more.link === 'string' ? j.more : undefined };
};

/** Operações do admin (exigem login de administrador). */
export const saleirinhoAdmin = async (op: string, body: Record<string, unknown> = {}): Promise<any> => {
  const t = await auth.currentUser?.getIdToken();
  if (!t) throw new Error('Entre na sua conta de administrador.');
  const r = await fetch('/api/email?action=saleirinho-admin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` }, body: JSON.stringify({ op, ...body }) });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok && op !== 'chat') throw new Error(j?.error || 'Falha na operação.');
  return j;
};

export async function serverLogs(op: 'list' | 'clear' = 'list'): Promise<any> {
  const t = await auth.currentUser?.getIdToken();
  if (!t) throw new Error('Entre na sua conta de administrador.');
  const r = await fetch('/api/email?action=server-logs', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` }, body: JSON.stringify({ op }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Falhou.');
  return j;
}
