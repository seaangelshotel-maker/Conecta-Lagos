/**
 * Reintegra comodidades que são fatos do TIPO de lugar (não dependem de pesquisa por lugar):
 *   praia → ao ar livre, entrada gratuita, acesso livre (praia é bem público, Lei 7.661/88);
 *   praça → ao ar livre, acesso livre; trilha, mirante, ilha/lagoa/natureza → ao ar livre.
 * O resto (salva-vidas, banheiro, dificuldade da trilha...) só entra com fonte, por pesquisa.
 * Só ADICIONA: nunca remove nem troca o que já está marcado.
 */
import { collection, doc, getDocs, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { intrinsicAmenities } from './amenityRules';
import { PLACE_AMENITIES } from '../data/placeAmenities';
import { bumpContentVersion } from './contentVersion';

export interface BackfillPlan { items: { id: string; name: string; add: string[]; next: string[] }[]; total: number }

export const planAmenityBackfill = async (): Promise<BackfillPlan> => {
  const snap = await getDocs(collection(db, 'businesses'));
  const items: BackfillPlan['items'] = [];
  for (const d of snap.docs) {
    const b = d.data() as any;
    const have: string[] = b.amenities || [];
    const researched = PLACE_AMENITIES[d.id]?.add || [];
    const intr = intrinsicAmenities({ category: b.category, subcategory: b.subcategory, name: b.name, amenities: have });
    const add = Array.from(new Set([...intr, ...researched])).filter(a => !have.includes(a));
    if (add.length) items.push({ id: d.id, name: String(b.name || d.id), add, next: [...have, ...add] });
  }
  return { items, total: snap.size };
};

export const applyAmenityBackfill = async (plan: BackfillPlan): Promise<{ ok: number; fail: number }> => {
  let ok = 0, fail = 0;
  for (const it of plan.items) {
    try { await updateDoc(doc(db, 'businesses', it.id), { amenities: it.next }); ok++; } catch { fail++; }
  }
  await bumpContentVersion();
  return { ok, fail };
};
