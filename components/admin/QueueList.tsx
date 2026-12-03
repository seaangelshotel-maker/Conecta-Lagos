import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Send, XCircle } from 'lucide-react';
import { auth } from '../../services/firebase';
import { useNotification } from '../NotificationSystem';
import { REGION_MUNICIPALITIES } from '../../services/regionGeo';
import { QueueItem, QueueStatus, STATUS_LABEL, renderPush } from '../../services/notifQueue';
import { listQueue, setQueueStatus, sendQueueNow } from '../../services/notifQueueService';
import { CampaignConnections, CampaignOpens } from './NotifNumbers';

const BADGE: Record<QueueStatus, string> = {
  rascunho: 'bg-slate-100 text-slate-600', aguardando: 'bg-amber-50 text-amber-700', aprovado: 'bg-emerald-50 text-emerald-700',
  enviando: 'bg-orange-50 text-orange-700', enviado: 'bg-emerald-600 text-white', rejeitado: 'bg-red-50 text-red-600', cancelado: 'bg-slate-100 text-slate-400',
};
const cityNames = (ids: string[]) => ids.length ? ids.map(i => REGION_MUNICIPALITIES.find(m => m.id === i)?.name || i).join(', ') : 'Toda a região';
const KIND_LABEL: Record<string, string> = { servico: 'Serviço (essencial)', editorial: 'Editorial', organica: 'Orgânico', patrocinada: 'Patrocinado' };

/**
 * Fila de notificações (infraestrutura compartilhada). Cada módulo mostra só a sua parte:
 * "ads" = só campanhas patrocinadas; "organico" = todo o resto. Aprovação e envio usam o mesmo servidor e o mesmo portão de frequência.
 */
export const QueueList: React.FC<{
  scope: 'ads' | 'organico'; accent: 'orange' | 'ocean'; testPrefix: string; emptyText: string; sendWarning: string;
  onLoaded?: (items: QueueItem[]) => void;
}> = ({ scope, accent, testPrefix, emptyText, sendWarning, onLoaded }) => {
  const { notify } = useNotification();
  const [items, setItems] = useState<QueueItem[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const main = accent === 'orange' ? 'bg-orange-500 text-white' : 'bg-ocean-600 text-white';

  const reload = () => listQueue().then(all => {
    const mine = all.filter(i => (i.kind === 'patrocinada') === (scope === 'ads'));
    setItems(mine); onLoaded?.(mine);
  }).catch(() => { setItems([]); notify('error', 'Não consegui carregar a fila.'); });
  useEffect(() => { reload(); }, []);

  const move = async (it: QueueItem, to: QueueStatus) => {
    setBusyId(it.id);
    try { await setQueueStatus(it.id, to, to === 'aprovado' ? auth.currentUser!.uid : undefined); await reload(); }
    catch (e: any) { notify('error', e?.message || 'Não foi possível mudar o status.'); }
    finally { setBusyId(null); }
  };
  const sendNow = async (it: QueueItem) => {
    if (!window.confirm(`Enviar "${it.title}" agora? ${sendWarning} Não dá para desfazer.`)) return;
    setBusyId(it.id);
    try { const r = await sendQueueNow(it.id); notify('success', `Enviado para ${r.sent} de ${r.eligible} aparelho(s) elegíveis.`); }
    catch (e: any) { notify('error', e?.message || 'Falha no envio.'); }
    finally { setBusyId(null); await reload(); }
  };

  const Btn: React.FC<{ onClick: () => void; busy?: boolean; strong?: boolean; children: React.ReactNode; testid?: string }> = ({ onClick, busy, strong, children, testid }) => (
    <button onClick={onClick} disabled={busy || busyId !== null} data-testid={testid} className={`h-9 px-3 rounded-xl text-xs font-black flex items-center gap-1.5 disabled:opacity-50 ${strong ? main : 'bg-slate-100 text-slate-700'}`}>
      {busy && <Loader2 size={13} className="animate-spin" />}{children}
    </button>
  );

  return (
    <div className="space-y-3" data-testid={`${testPrefix}-list`}>
      {!items && <Loader2 className={accent === 'orange' ? 'animate-spin text-orange-500' : 'animate-spin text-ocean-600'} />}
      {items && items.length === 0 && <p className="text-sm text-slate-500">{emptyText}</p>}
      {items?.map(it => {
        const pr = renderPush(it);
        return (
          <div key={it.id} className="bg-white border border-slate-100 rounded-2xl p-4 space-y-2" data-testid={`${testPrefix}-item-${it.id}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-[11px] font-black px-2.5 py-1 rounded-full ${BADGE[it.status]}`}>{STATUS_LABEL[it.status]}</span>
              <span className="text-[11px] font-bold text-slate-500">{scope === 'ads' ? `${it.sponsor?.businessName} · bonificação (fase de teste)` : KIND_LABEL[it.kind] || it.kind}</span>
            </div>
            <p className="font-black text-sm text-ocean-950">{pr.title}</p>
            <p className="text-xs text-slate-600">{pr.body}</p>
            {it.auto && (
              <p className="text-[11px] font-bold text-ocean-700" data-testid={`${testPrefix}-auto-${it.id}`}>
                Proposta automática · nota {it.auto.score} · iria a {it.auto.reach} aparelho(s) na hora da proposta · vale até {new Date(it.auto.expiresAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
              </p>
            )}
            {it.status === 'cancelado' && it.cancelReason && <p className="text-[11px] text-slate-400">Cancelada: {it.cancelReason}.</p>}
            <p className="text-[11px] text-slate-400">Público: {cityNames(it.audience.cities)} · criada em {new Date(it.createdAt).toLocaleDateString('pt-BR')}</p>
            {it.result && (
              <p className="text-xs text-slate-700" data-testid={`${testPrefix}-result`}>Enviado para <b>{it.result.sent}</b> de {it.result.eligible} aparelho(s) elegíveis{it.result.failed ? ` · ${it.result.failed} falhas` : ''} · <CampaignConnections campaignId={it.id} hasRef /> · <CampaignOpens campaignId={it.id} sent={it.result.sent} /></p>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              {it.status === 'rascunho' && <Btn busy={busyId === it.id} onClick={() => move(it, 'aguardando')} strong>Enviar para aprovação</Btn>}
              {it.status === 'aguardando' && <>
                <Btn busy={busyId === it.id} onClick={() => move(it, 'aprovado')} strong testid={`${testPrefix}-approve`}><CheckCircle2 size={13} /> Aprovar</Btn>
                <Btn busy={busyId === it.id} onClick={() => move(it, 'rejeitado')}><XCircle size={13} /> Rejeitar</Btn>
              </>}
              {it.status === 'aprovado' && <Btn busy={busyId === it.id} onClick={() => sendNow(it)} strong testid={`${testPrefix}-send`}><Send size={13} /> Enviar agora</Btn>}
              {['rascunho', 'aguardando', 'aprovado', 'rejeitado'].includes(it.status) && <Btn busy={false} onClick={() => move(it, 'cancelado')}>Cancelar</Btn>}
            </div>
          </div>
        );
      })}
    </div>
  );
};
