import React, { useState } from 'react';
import { Loader2, MapPin, ExternalLink, Check } from 'lucide-react';
import { useNotification } from '../NotificationSystem';
import { PinPlan, planPins, applyPins, parseCoords, savePin, confirmPin, mapsSearchUrl } from '../../services/pinsService';

/** Admin: pinos de localização (base do "perto de mim" e da Rota). */
export const PinsManager: React.FC = () => {
  const { notify } = useNotification();
  const [plan, setPlan] = useState<PinPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<'missing' | 'approx'>('missing');

  const load = async () => {
    setBusy(true);
    try { setPlan(await planPins()); }
    catch { notify('error', 'Não foi possível ler os lugares agora.'); }
    finally { setBusy(false); }
  };
  const apply = async () => {
    if (!plan) return;
    setBusy(true);
    try {
      const r = await applyPins(plan);
      notify(r.fail ? 'error' : 'success', `Pinos gravados: ${r.ok}${r.fail ? ` · falharam: ${r.fail}` : ''}.`);
      setPlan(await planPins());
    } finally { setBusy(false); }
  };
  const save = async (id: string) => {
    const c = parseCoords(vals[id] || '');
    if (!c) { notify('error', 'Coordenada inválida ou fora da Região dos Lagos. Cole "lat, lng" ou o link do Google Maps do ponto.'); return; }
    try { await savePin(id, c.lat, c.lng); notify('success', 'Pino salvo.'); setPlan(await planPins()); }
    catch { notify('error', 'Não foi possível salvar este pino.'); }
  };
  const confirm = async (id: string) => {
    try { await confirmPin(id); notify('success', 'Pino confirmado.'); setPlan(await planPins()); }
    catch { notify('error', 'Não foi possível confirmar.'); }
  };

  const list = plan ? (tab === 'missing' ? plan.missing : plan.approx) : [];
  return (
    <div className="bg-white border border-slate-100 rounded-3xl p-5 space-y-4" data-testid="pins-manager">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-bold text-slate-900 text-sm flex items-center gap-2"><MapPin size={16} /> Pinos de localização</p>
          <p className="text-xs text-slate-500">Base do "perto de mim" e da Rota. Nunca sobrescreve um pino que já existe.</p>
        </div>
        <button onClick={load} disabled={busy} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900 text-white text-sm font-bold disabled:opacity-50">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <MapPin size={16} />} {plan ? 'Atualizar' : 'Verificar pinos'}
        </button>
      </div>
      {plan && (
        <>
          <p className="text-sm text-slate-700">
            <b>{plan.total}</b> lugares · com pino <b>{plan.withPin}</b> · prontos para gravar <b>{plan.apply.length}</b> · sem pino <b>{plan.missing.length}</b> · aproximados <b>{plan.approx.length}</b>
          </p>
          {plan.apply.length > 0 && (
            <button onClick={apply} disabled={busy} className="px-4 py-2 rounded-full bg-emerald-600 text-white text-sm font-bold disabled:opacity-50">
              Aplicar {plan.apply.length} pinos
            </button>
          )}
          <p className="text-[11px] text-slate-400">Pinos vindos do OpenStreetMap: © colaboradores do OpenStreetMap (ODbL).</p>
          <div className="flex gap-2">
            {(['missing', 'approx'] as const).map(t => (
              <button key={t} onClick={() => setTab(t)} className={`px-3 py-1.5 rounded-full text-xs font-bold ${tab === t ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>
                {t === 'missing' ? `Sem pino (${plan.missing.length})` : `Aproximados (${plan.approx.length})`}
              </button>
            ))}
          </div>
          <div className="space-y-2 max-h-[480px] overflow-y-auto">
            {list.map(r => (
              <div key={r.id} className="border border-slate-100 rounded-2xl p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{r.name}</p>
                    <p className="text-xs text-slate-500 truncate">{r.address || 'sem endereço'} · {r.cityId.replace('city_', '').replace(/_/g, ' ')}</p>
                  </div>
                  <a href={r.lat !== undefined ? `https://www.google.com/maps?q=${r.lat},${r.lng}` : mapsSearchUrl(r)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 underline">
                    Abrir no Google Maps <ExternalLink size={12} />
                  </a>
                </div>
                <div className="flex gap-2">
                  <input value={vals[r.id] || ''} onChange={e => setVals({ ...vals, [r.id]: e.target.value })} placeholder="Cole as coordenadas ou o link do ponto" className="flex-1 border border-slate-200 rounded-xl px-3 py-1.5 text-xs" />
                  <button onClick={() => save(r.id)} className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold">Salvar</button>
                  {tab === 'approx' && <button onClick={() => confirm(r.id)} className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1"><Check size={12} /> Está certo</button>}
                </div>
              </div>
            ))}
            {list.length === 0 && <p className="text-xs text-slate-500">Nada nesta lista.</p>}
          </div>
        </>
      )}
    </div>
  );
};
