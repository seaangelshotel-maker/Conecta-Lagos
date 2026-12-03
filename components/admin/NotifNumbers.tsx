import React, { useEffect, useState } from 'react';
import { collection, getCountFromServer, query, where } from 'firebase/firestore';
import { db } from '../../services/firebase';

/** Números reais da base de avisos. Nada estimado: o que não foi medido aparece como "ainda não medido". */
export const DeviceNumbers: React.FC = () => {
  const [n, setN] = useState<{ total: number; city: number; ads: number } | null | 'erro'>(null);
  useEffect(() => {
    const c = collection(db, 'push_tokens');
    Promise.all([
      getCountFromServer(c), getCountFromServer(query(c, where('cityId', '!=', null))), getCountFromServer(query(c, where('ads.on', '==', true))),
    ]).then(([t, ci, ad]) => setN({ total: t.data().count, city: ci.data().count, ads: ad.data().count })).catch(() => setN('erro'));
  }, []);
  if (n === null) return <p className="text-xs text-slate-400">Contando aparelhos…</p>;
  if (n === 'erro') return <p className="text-xs text-red-600">Não consegui contar os aparelhos agora.</p>;
  const Item = ({ label, v }: { label: string; v: number }) => (
    <div className="bg-slate-50 rounded-xl p-3"><p className="text-xl font-black text-ocean-950">{v}</p><p className="text-[11px] text-slate-500">{label}</p></div>
  );
  return (
    <div className="grid grid-cols-3 gap-2" data-testid="device-numbers">
      <Item label="aparelhos com avisos ativos" v={n.total} />
      <Item label="informaram a cidade" v={n.city} />
      <Item label="aceitaram ofertas de parceiros" v={n.ads} />
    </div>
  );
};

/** Conexões (cliques em WhatsApp, cupom, etc.) que chegaram pelo link de um aviso, nos registros de interações. */
export const CampaignConnections: React.FC<{ campaignId: string; hasRef: boolean }> = ({ campaignId, hasRef }) => {
  const [n, setN] = useState<number | null | 'erro'>(null);
  useEffect(() => {
    if (!hasRef) return;
    getCountFromServer(query(collection(db, 'interactions'), where('ref', '==', `n_${campaignId}`)))
      .then(s => setN(s.data().count)).catch(() => setN('erro'));
  }, [campaignId, hasRef]);
  if (!hasRef) return <span className="text-slate-400">conexões: ainda não medido (aviso anterior à medição)</span>;
  if (n === null) return <span className="text-slate-400">conexões: contando…</span>;
  if (n === 'erro') return <span className="text-red-600">conexões: erro ao contar</span>;
  return <span>conexões geradas: <b>{n}</b></span>;
};

/** Aberturas confiáveis do aviso: 1 por aparelho (o app grava ao abrir pelo link do aviso). Nunca estimado. */
export const CampaignOpens: React.FC<{ campaignId: string; sent?: number }> = ({ campaignId, sent }) => {
  const [n, setN] = useState<number | null | 'erro'>(null);
  useEffect(() => {
    getCountFromServer(query(collection(db, 'notif_opens'), where('ref', '==', `n_${campaignId}`)))
      .then(s => setN(s.data().count)).catch(() => setN('erro'));
  }, [campaignId]);
  if (n === null) return <span className="text-slate-400">aberturas: contando…</span>;
  if (n === 'erro') return <span className="text-red-600">aberturas: erro ao contar</span>;
  const rate = sent && sent > 0 ? ` (${Math.round((n / sent) * 100)}% dos enviados)` : '';
  return <span data-testid="opens-count">aberturas: <b>{n}</b>{rate} <span className="text-slate-400">· só aparelhos com a medição ativa</span></span>;
};
