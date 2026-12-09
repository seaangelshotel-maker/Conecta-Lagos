/** Cadastro de criadores de conteúdo (página /criadores). Coleção só do servidor: creator_applications/{id}. */
import type { Firestore } from 'firebase-admin/firestore';

export const CREATOR_STATUSES = ['novo', 'analise', 'aprovado', 'recusado'] as const;
export type CreatorStatus = typeof CREATOR_STATUSES[number];

export const CREATOR_NICHES = ['Viagem e turismo', 'Gastronomia', 'Lifestyle', 'Praia e esportes', 'Eventos e noite', 'Humor', 'Família', 'Outro'] as const;
export const CREATOR_SIZES = ['Até 5 mil', '5 a 20 mil', '20 a 50 mil', '50 a 100 mil', 'Mais de 100 mil'] as const;

export interface CreatorInput {
  name: string; instagram: string; whatsapp: string; email: string; city: string; niche: string; size: string; otherNetworks: string; mediaKit: string; message: string;
}

const clean = (v: unknown, n: number) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

/** @usuario sem arroba, sem link e sem espaços. */
export const normalizeInstagram = (v: unknown): string => {
  let s = clean(v, 120).replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').split(/[/?#\s]/)[0] || '';
  s = s.toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(s) ? s : '';
};

export const normalizePhone = (v: unknown): string => {
  let d = String(v ?? '').replace(/\D/g, '');
  if (d.length >= 10 && d.length <= 11) d = `55${d}`;
  return d.length >= 12 && d.length <= 13 && d.startsWith('55') ? d : '';
};

const normalizeUrl = (v: unknown): string => {
  const s = clean(v, 300);
  if (!s) return '';
  const u = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try { const p = new URL(u); return /^https?:$/.test(p.protocol) && p.hostname.includes('.') ? p.toString().slice(0, 300) : ''; } catch { return ''; }
};

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);

/** Valida e limpa o formulário. Devolve { error } com a frase que a pessoa lê. */
export const parseCreator = (b: any): { ok: true; value: CreatorInput } | { ok: false; error: string } => {
  const name = clean(b?.name, 80);
  const instagram = normalizeInstagram(b?.instagram);
  const whatsapp = normalizePhone(b?.whatsapp);
  const email = clean(b?.email, 120).toLowerCase();
  if (name.length < 2) return { ok: false, error: 'Informe seu nome.' };
  if (!instagram) return { ok: false, error: 'Informe seu Instagram (só o @ do seu perfil).' };
  if (!whatsapp) return { ok: false, error: 'Informe seu WhatsApp com DDD.' };
  if (email && !isEmail(email)) return { ok: false, error: 'Esse e-mail não parece certo.' };
  if (b?.consent !== true) return { ok: false, error: 'Marque a autorização para podermos entrar em contato.' };
  const niche = (CREATOR_NICHES as readonly string[]).includes(String(b?.niche)) ? String(b.niche) : '';
  const size = (CREATOR_SIZES as readonly string[]).includes(String(b?.size)) ? String(b.size) : '';
  if (!niche) return { ok: false, error: 'Escolha o seu nicho.' };
  if (!size) return { ok: false, error: 'Escolha o tamanho do seu público.' };
  const mediaKit = normalizeUrl(b?.mediaKit);
  if (clean(b?.mediaKit, 300) && !mediaKit) return { ok: false, error: 'O link do Media Kit não parece certo.' };
  return { ok: true, value: { name, instagram, whatsapp, email, city: clean(b?.city, 80), niche, size, otherNetworks: clean(b?.otherNetworks, 160), mediaKit, message: clean(b?.message, 600) } };
};

/** Salva o cadastro. Se o mesmo Instagram já se cadastrou, atualiza o mesmo registro (sem duplicar). */
export const saveCreator = async (db: Firestore, v: CreatorInput, now = Date.now()): Promise<{ id: string; duplicate: boolean }> => {
  const col = db.collection('creator_applications');
  const dup = await col.where('instagram', '==', v.instagram).limit(1).get();
  if (!dup.empty) {
    const d = dup.docs[0];
    await d.ref.set({ ...v, updatedAt: now }, { merge: true });
    return { id: d.id, duplicate: true };
  }
  const ref = await col.add({ ...v, status: 'novo', note: '', createdAt: now, updatedAt: now });
  return { id: ref.id, duplicate: false };
};

export const listCreators = async (db: Firestore, limit = 500) => {
  const snap = await db.collection('creator_applications').orderBy('createdAt', 'desc').limit(limit).get();
  return snap.docs.map(d => ({ id: d.id, ...(d.data() as any) }));
};

export const updateCreator = async (db: Firestore, id: string, b: { status?: unknown; note?: unknown }, now = Date.now()): Promise<boolean> => {
  const ref = db.collection('creator_applications').doc(clean(id, 80));
  const patch: Record<string, unknown> = { updatedAt: now };
  if (b.status !== undefined) { if (!(CREATOR_STATUSES as readonly string[]).includes(String(b.status))) return false; patch.status = String(b.status); }
  if (b.note !== undefined) patch.note = clean(b.note, 1000);
  if (!(await ref.get()).exists) return false;
  await ref.set(patch, { merge: true });
  return true;
};
