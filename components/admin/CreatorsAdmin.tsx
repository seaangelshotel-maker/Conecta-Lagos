import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Loader2, RefreshCw, Instagram, MessageCircle, FileText, MapPin, Mail, Search } from 'lucide-react';
import { getCreators, updateCreator, CreatorRow, CreatorStatus, CREATOR_STATUS_LABEL } from '../../services/creators';

const STATUSES: CreatorStatus[] = ['novo', 'analise', 'aprovado', 'recusado'];
const TONE: Record<CreatorStatus, string> = { novo: 'bg-orange-100 text-orange-700', analise: 'bg-sky-100 text-sky-700', aprovado: 'bg-emerald-100 text-emerald-700', recusado: 'bg-slate-200 text-slate-600' };
const when = (t: number) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const waLink = (n: string) => `https://wa.me/${n.replace(/\D/g, '')}?text=${encodeURIComponent('Oi! Aqui é do Lagos GO. Recebemos o seu cadastro de criador e queremos conversar.')}`;

/** Admin → Comercial → Criadores: quem se cadastrou pelo formulário de /criadores. */
export const CreatorsAdmin: React.FC = () => {
  const [rows, setRows] = useState<CreatorRow[]>([]);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState('');
  const [filter, setFilter] = useState<'todos' | CreatorStatus>('todos');
  const [q, setQ] = useState('');
  const [saving, setSaving] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = async () => { setBusy(true); setErr(''); try { const r = await getCreators(); setRows(r); setNotes(Object.fromEntries(r.map(x => [x.id, x.note || '']))); } catch (e: any) { setErr(e?.message || 'Falha ao carregar.'); } finally { setBusy(false); } };
  useEffect(() => { load(); }, []);

  const count = (s: CreatorStatus) => rows.filter(r => r.status === s).length;
  const shown = useMemo(() => rows.filter(r => (filter === 'todos' || r.status === filter) && (!q.trim() || `${r.name} ${r.instagram} ${r.city} ${r.niche}`.toLowerCase().includes(q.trim().toLowerCase().replace(/^@/, '')))), [rows, filter, q]);

  const patch = async (id: string, p: { status?: CreatorStatus; note?: string }) => {
    setSaving(id); setErr('');
    try { await updateCreator(id, p); setRows(rs => rs.map(r => r.id === id ? { ...r, ...p } : r)); } catch (e: any) { setErr(e?.message || 'Não foi possível salvar.'); } finally { setSaving(''); }
  };

  return (
    <div className="space-y-4" data-testid="creators-admin">
      <div className="bg-white p-5 md:p-6 rounded-[2rem] border border-slate-100 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2"><Sparkles size={20} className="text-orange-500" /><h3 className="text-lg font-black text-ocean-950">Criadores cadastrados</h3></div>
          <button onClick={load} disabled={busy} className="h-9 px-3 rounded-full border border-slate-200 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50">{busy ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} Atualizar</button>
        </div>
        <p className="text-xs text-slate-500 mt-1">Quem preencheu o formulário em lagosgo.com.br/criadores. Os dados só aparecem para você.</p>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mt-4">
          <button onClick={() => setFilter('todos')} className={`rounded-2xl p-3 text-left border ${filter === 'todos' ? 'border-ocean-950 bg-ocean-950 text-white' : 'border-slate-100 bg-slate-50'}`}><div className="text-2xl font-black">{rows.length}</div><div className="text-[11px] font-bold opacity-80">Total</div></button>
          {STATUSES.map(s => (
            <button key={s} onClick={() => setFilter(s)} className={`rounded-2xl p-3 text-left border ${filter === s ? 'border-ocean-950 ring-2 ring-ocean-950/20' : 'border-slate-100'} ${TONE[s]}`}><div className="text-2xl font-black">{count(s)}</div><div className="text-[11px] font-bold">{CREATOR_STATUS_LABEL[s]}</div></button>
          ))}
        </div>
        <div className="relative mt-3"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar por nome, @, cidade ou nicho" className="w-full rounded-full border border-slate-200 pl-9 pr-4 py-2.5 text-sm" /></div>
        {err && <p className="mt-3 text-sm font-bold text-red-600">{err}</p>}
      </div>

      {!busy && shown.length === 0 && <div className="bg-white p-8 rounded-[2rem] border border-slate-100 text-center text-sm text-slate-500">{rows.length === 0 ? 'Ninguém se cadastrou ainda.' : 'Nenhum criador com esse filtro.'}</div>}

      {shown.map(r => (
        <div key={r.id} className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm space-y-3" data-testid="creator-row">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-base font-black text-ocean-950 truncate">{r.name}</div>
              <div className="text-xs text-slate-500 mt-0.5">{when(r.createdAt)}{r.city ? ` · ${r.city}` : ''}</div>
            </div>
            <select value={r.status} disabled={saving === r.id} onChange={e => patch(r.id, { status: e.target.value as CreatorStatus })} className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-black border-0 ${TONE[r.status]}`}>
              {STATUSES.map(s => <option key={s} value={s}>{CREATOR_STATUS_LABEL[s]}</option>)}
            </select>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <span className="rounded-full bg-slate-100 px-3 py-1">{r.niche}</span>
            <span className="rounded-full bg-slate-100 px-3 py-1">{r.size} seguidores</span>
            {r.otherNetworks && <span className="rounded-full bg-slate-100 px-3 py-1">{r.otherNetworks}</span>}
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={`https://instagram.com/${r.instagram}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-fuchsia-500 to-orange-500 px-3.5 py-2 text-xs font-black text-white"><Instagram size={14} /> @{r.instagram}</a>
            <a href={waLink(r.whatsapp)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-green-500 px-3.5 py-2 text-xs font-black text-white"><MessageCircle size={14} /> WhatsApp</a>
            {r.mediaKit && <a href={r.mediaKit} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-sky-500 px-3.5 py-2 text-xs font-black text-white"><FileText size={14} /> Media Kit</a>}
            {r.email && <a href={`mailto:${r.email}`} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-black text-ocean-950"><Mail size={14} /> {r.email}</a>}
          </div>
          {r.message && <p className="rounded-2xl bg-slate-50 p-3 text-sm text-slate-600 leading-snug"><MapPin size={12} className="inline mr-1 text-orange-500" />{r.message}</p>}
          <div className="flex gap-2">
            <input value={notes[r.id] ?? ''} onChange={e => setNotes(n => ({ ...n, [r.id]: e.target.value }))} placeholder="Anotação sua (só você vê)" className="flex-1 rounded-full border border-slate-200 px-4 py-2 text-sm" maxLength={1000} />
            <button disabled={saving === r.id || (notes[r.id] ?? '') === (r.note || '')} onClick={() => patch(r.id, { note: notes[r.id] ?? '' })} className="rounded-full bg-ocean-950 px-4 text-xs font-black text-white disabled:opacity-40">Salvar</button>
          </div>
        </div>
      ))}
    </div>
  );
};
