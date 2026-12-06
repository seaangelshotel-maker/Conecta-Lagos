import React, { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { useNotification } from '../NotificationSystem';
import { BackfillPlan, planAmenityBackfill, applyAmenityBackfill } from '../../services/amenityBackfillService';

/** Admin: completa comodidades que são fatos do tipo de lugar (praia = ao ar livre, entrada gratuita...). Só adiciona. */
export const AmenitiesBackfill: React.FC = () => {
  const { notify } = useNotification();
  const [plan, setPlan] = useState<BackfillPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const check = async () => { setBusy(true); try { setPlan(await planAmenityBackfill()); } catch { notify('error', 'Não foi possível ler os lugares agora.'); } finally { setBusy(false); } };
  const apply = async () => {
    if (!plan) return; setBusy(true);
    try { const r = await applyAmenityBackfill(plan); notify(r.fail ? 'error' : 'success', `Comodidades completadas em ${r.ok} lugares${r.fail ? ` · falharam ${r.fail}` : ''}.`); setPlan(await planAmenityBackfill()); }
    finally { setBusy(false); }
  };
  return (
    <div className="bg-white border border-slate-100 rounded-3xl p-5 space-y-3" data-testid="amenities-backfill">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-bold text-slate-900 text-sm flex items-center gap-2"><Sparkles size={16} /> Completar comodidades dos lugares abertos</p>
          <p className="text-xs text-slate-500">Praia, praça, trilha, mirante e natureza ganham o que é fato do tipo (ao ar livre, entrada gratuita nas praias). Só adiciona, nunca remove.</p>
        </div>
        <button onClick={check} disabled={busy} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900 text-white text-sm font-bold disabled:opacity-50">
          {busy ? <Loader2 size={16} className="animate-spin" /> : null} {plan ? 'Atualizar' : 'Verificar'}
        </button>
      </div>
      {plan && (
        <>
          <p className="text-sm text-slate-700"><b>{plan.items.length}</b> de {plan.total} lugares vão ganhar comodidades.</p>
          {plan.items.length > 0 && <button onClick={apply} disabled={busy} className="px-4 py-2 rounded-full bg-emerald-600 text-white text-sm font-bold disabled:opacity-50">Aplicar em {plan.items.length} lugares</button>}
        </>
      )}
    </div>
  );
};
