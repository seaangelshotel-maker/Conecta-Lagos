import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { useNotification } from '../NotificationSystem';
import { serverLogs } from '../../services/saleirinhoService';

const fmt = (iso: string) => { try { return new Date(iso).toLocaleString('pt-BR'); } catch { return iso; } };

export const ServerLogsAdmin: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { notify } = useNotification();
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { setBusy(true); try { setData(await serverLogs('list')); } catch (e: any) { notify('error', e.message); } finally { setBusy(false); } }, [notify]);
  useEffect(() => { load(); }, [load]);
  const clear = async () => { if (!window.confirm('Apagar todos os registros de erro?')) return; try { const r = await serverLogs('clear'); notify('success', `${r.cleared} registros apagados.`); load(); } catch (e: any) { notify('error', e.message); } };

  const rows: any[] = data ? [...(data.rows || []), ...((data.memory || []).filter((m: any) => !(data.rows || []).some((r: any) => r.at === m.at && r.message === m.message)))] : [];
  rows.sort((a, b) => String(b.at).localeCompare(String(a.at)));

  return (
    <div className="max-w-3xl mx-auto p-4 pb-24" data-testid="server-logs-admin">
      <button onClick={onBack} className="flex items-center gap-2 text-ocean-600 font-black text-xs uppercase mb-4"><ArrowLeft size={14} /> Voltar</button>
      <h2 className="text-2xl font-black text-slate-800 mb-1">Logs do servidor</h2>
      <p className="text-sm text-slate-500 mb-4">Erros que acontecem nas funções do site (chat do Saleirinho, e-mails, rotinas). Mais recentes primeiro.</p>
      <div className="flex gap-2 mb-4">
        <button onClick={load} disabled={busy} className="flex items-center gap-1 px-3 py-2 rounded-full bg-sky-600 text-white text-sm font-bold disabled:opacity-50"><RefreshCw size={14} className={busy ? 'animate-spin' : ''} /> Atualizar</button>
        <button onClick={clear} className="flex items-center gap-1 px-3 py-2 rounded-full bg-slate-100 text-slate-600 text-sm font-bold"><Trash2 size={14} /> Limpar</button>
      </div>
      {!data && <div className="p-10 text-center"><Loader2 className="animate-spin inline" /></div>}
      {data?.dbError && <div className="mb-3 p-3 rounded-xl bg-red-50 text-red-700 text-xs"><b>Não consegui ler o banco de logs:</b> {data.dbError}. Mostrando só o que está na memória do servidor.</div>}
      {data && !rows.length && <div className="p-6 text-center text-slate-500 text-sm">Nenhum erro registrado.</div>}
      <ul className="space-y-2">
        {rows.map((r, i) => (
          <li key={r.id || i} className="bg-white border border-slate-200 rounded-xl p-3 text-sm" data-testid="server-log-row">
            <div className="flex justify-between gap-2 text-[11px] text-slate-400"><span className="font-bold text-slate-600">{r.scope}</span><span>{fmt(r.at)}{typeof r.ms === 'number' ? ` · ${r.ms} ms` : ''}</span></div>
            <div className="text-slate-800 break-words mt-1">{r.message}</div>
            {r.detail && <div className="text-xs text-slate-500 break-words mt-1">{r.detail}</div>}
          </li>
        ))}
      </ul>
    </div>
  );
};
