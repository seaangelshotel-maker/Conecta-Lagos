import React, { useEffect, useState } from 'react';
import { Loader2, FlaskConical, ListPlus } from 'lucide-react';
import { useNotification } from '../NotificationSystem';
import { simulateAutomation, runAutomation, listRuns, AutoPlan, RunLog } from '../../services/notifAutoService';
import { NotifSwitch } from './NotifSwitch';
import { DETECTOR_LABEL, SCORE_THRESHOLD } from '../../services/notifCandidates';

const BLOCK_LABEL: Record<string, string> = {
  tema: 'tema desligado', cidade: 'outra cidade', silencio: 'horário de silêncio', limite_diario: 'teto diário', limite_informativo: 'cota de informativos',
  repetido: 'assunto repetido', parecido: 'aviso parecido', pausado: 'pausado', consentimento: 'sem consentimento', nota_baixa: `nota abaixo de ${SCORE_THRESHOLD}`,
};

/** Automação orgânica: o que seria avisado agora e para quantos aparelhos. Simulação: nada é enviado. */
const REASON: Record<string, string> = { geral_desligado: 'interruptor geral desligado', em_andamento: 'outra rodada em andamento', rotina_desligada: 'rotina desligada' };

export const AutoPanel: React.FC = () => {
  const { notify } = useNotification();
  const [plan, setPlan] = useState<AutoPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [runBusy, setRunBusy] = useState(false);
  const [runs, setRuns] = useState<RunLog[] | null>(null);
  const [last, setLast] = useState<RunLog | null>(null);
  const loadRuns = () => listRuns().then(setRuns).catch(() => setRuns([]));
  useEffect(() => { loadRuns(); }, []);
  const generate = async () => {
    setRunBusy(true);
    try { const r = await runAutomation(); setLast(r); await loadRuns(); }
    catch (e: any) { notify('error', e?.message || 'Não consegui gerar as propostas.'); }
    finally { setRunBusy(false); }
  };
  const run = async () => {
    setBusy(true);
    try { setPlan(await simulateAutomation()); }
    catch (e: any) { notify('error', e?.message || 'Não consegui simular.'); }
    finally { setBusy(false); }
  };
  return (
    <div className="space-y-3" data-testid="auto-panel">
      <NotifSwitch which="auto" />
      <div className="bg-white border border-slate-100 rounded-2xl p-4 space-y-2" data-testid="auto-mode">
        <p className="font-black text-sm text-ocean-950">Modo revisar</p>
        <p className="text-xs text-slate-600">A rotina detecta oportunidades e coloca na aba <b>Fila</b> como “aguardando”. Só sai push depois que você aprova e manda enviar, e mesmo assim o envio respeita os limites de frequência e a nota mínima ({SCORE_THRESHOLD}). Propostas do dia que ninguém aprovou vencem sozinhas. Nada disso depende do Lagos GO Ads.</p>
        <button onClick={generate} disabled={runBusy} data-testid="auto-run" className="h-10 px-4 rounded-xl bg-slate-800 text-white text-sm font-black flex items-center gap-2 disabled:opacity-60">
          {runBusy ? <Loader2 size={14} className="animate-spin" /> : <ListPlus size={14} />} Gerar propostas na fila
        </button>
        {last && (
          <p className="text-xs font-bold text-slate-700" role="status" data-testid="auto-run-result">
            {last.status === 'pulado' ? `Rodada pulada: ${REASON[last.reason || ''] || last.reason}.` : last.status === 'erro' ? `Erro na rodada: ${last.error}` : `${last.proposed} proposta(s) nova(s) na fila · ${last.existing} já existiam · ${last.expired} vencida(s) · nada foi enviado.`}
          </p>
        )}
      </div>
      <div className="bg-white border border-slate-100 rounded-2xl p-4 space-y-2">
        <p className="font-black text-sm text-ocean-950">Automação orgânica · simulação</p>
        <p className="text-xs text-slate-600">Olha o que existe hoje (eventos, cupons que vencem, matérias novas, Ajuda), propõe avisos e mostra para quantos aparelhos cada um iria, já com as regras de frequência. <b>Nada é enviado nem gravado.</b></p>
        <button onClick={run} disabled={busy} data-testid="auto-simulate" className="h-10 px-4 rounded-xl bg-ocean-600 text-white text-sm font-black flex items-center gap-2 disabled:opacity-60">
          {busy ? <Loader2 size={14} className="animate-spin" /> : <FlaskConical size={14} />} Simular agora
        </button>
      </div>
      <div className="bg-white border border-slate-100 rounded-2xl p-4 space-y-1" data-testid="auto-runs">
        <p className="font-black text-sm text-ocean-950">Últimas rodadas</p>
        {!runs && <Loader2 size={14} className="animate-spin text-slate-400" />}
        {runs && runs.length === 0 && <p className="text-xs text-slate-500">Nenhuma rodada registrada ainda.</p>}
        {runs?.map(r => (
          <p key={r.id} className="text-[11px] text-slate-600" data-testid="auto-run-row">
            {new Date(r.at).toLocaleString('pt-BR')} · {r.trigger === 'relogio' ? 'relógio' : 'manual'} · {r.status === 'ok' ? `${r.proposed} proposta(s), ${r.existing} já existiam` : r.status === 'pulado' ? `pulada (${REASON[r.reason || ''] || r.reason})` : `erro: ${r.error}`} · {r.ms} ms
          </p>
        ))}
      </div>
      {plan && (
        <div className="space-y-2" data-testid="auto-result">
          <p className="text-xs font-bold text-slate-600" role="status" data-testid="auto-summary">
            Simulado em {new Date(plan.report.at).toLocaleString('pt-BR')} · {plan.report.candidates.length} candidato(s) · {plan.report.devices} aparelho(s) lidos · {plan.report.reachedDevices} receberiam algo · nada foi enviado.
          </p>
          {plan.report.candidates.length === 0 && <p className="text-sm text-slate-500" data-testid="auto-empty">Nada para avisar agora: nenhuma oportunidade dentro das regras.</p>}
          {plan.report.candidates.map(c => (
            <div key={c.candidate.id} className="bg-white border border-slate-100 rounded-2xl p-3" data-testid="auto-candidate">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-black text-ocean-700">{DETECTOR_LABEL[c.candidate.detector]} · nota-base {c.candidate.base}</p>
                  <p className="font-black text-sm text-ocean-950">{c.candidate.title}</p>
                  <p className="text-xs text-slate-600">{c.candidate.body}</p>
                </div>
                <span className={`text-[11px] font-black px-2 py-1 rounded-full shrink-0 ${c.proposable ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                  {c.proposable ? `iria a ${c.wouldReach} (nota ${c.topScore})` : 'não iria a ninguém'}
                </span>
              </div>
              {Object.keys(c.blocked).length > 0 && (
                <p className="text-[11px] text-slate-500 mt-1">Ficaram de fora: {Object.entries(c.blocked).map(([k, v]) => `${v} por ${BLOCK_LABEL[k] || k}`).join(' · ')}</p>
              )}
              {c.candidate.groupedFrom.length > 1 && <p className="text-[11px] text-slate-400">Resume {c.candidate.groupedFrom.length} itens parecidos em um aviso só.</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
