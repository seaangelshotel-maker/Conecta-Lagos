import React, { useState } from 'react';
import { Loader2, Eraser } from 'lucide-react';
import { clearAllCaches } from '../../services/contentVersion';
import { useNotification } from '../NotificationSystem';

/** Admin: limpa o cache. Depois de uma atualização grande, é só clicar: quem usa o site recebe o conteúdo novo na próxima abertura. */
export const ClearCacheCard: React.FC = () => {
  const { notify } = useNotification();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try { await clearAllCaches(); notify('success', 'Cache limpo. Quem abrir o site agora recebe o conteúdo mais novo.'); }
    catch { notify('error', 'Não foi possível limpar o cache agora.'); }
    finally { setBusy(false); }
  };
  return (
    <div className="bg-white border border-slate-100 rounded-3xl p-5 flex flex-wrap items-center gap-3 justify-between" data-testid="clear-cache">
      <div>
        <p className="font-bold text-slate-900 text-sm">Limpar cache do site</p>
        <p className="text-xs text-slate-500">Use depois de atualizações (sugestão: uma vez por semana). Não apaga nenhum dado.</p>
      </div>
      <button onClick={run} disabled={busy} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900 text-white text-sm font-bold disabled:opacity-50">
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Eraser size={16} />} Limpar cache
      </button>
    </div>
  );
};
