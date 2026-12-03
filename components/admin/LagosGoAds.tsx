import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Megaphone, Loader2 } from 'lucide-react';
import { auth } from '../../services/firebase';
import { getBusinesses, saveBlogPost } from '../../services/dataService';
import { REGION_MUNICIPALITIES } from '../../services/regionGeo';
import { useNotification } from '../NotificationSystem';
import {
  QueueItem, TITLE_MAX, BODY_MAX, renderPush, sponsoredSuffix, validateDraft, estimateAudience, DeviceInfo, ExcludeReason,
} from '../../services/notifQueue';
import { createQueueItem, loadDevices } from '../../services/notifQueueService';
import { QueueList } from './QueueList';
import { NotifSwitch } from './NotifSwitch';

const WHY: Record<ExcludeReason, string> = {
  consentimento: 'não aceitaram ofertas de parceiros', tema: 'tema diferente', cidade: 'cidade diferente', pausado: 'avisos pausados', fadiga: 'em pausa por cansaço (muitos avisos sem abrir)',
  limite_diario: 'já receberam o máximo de hoje', limite_patrocinada: 'receberam patrocinado nos últimos 10 dias', silencio: 'horário de silêncio',
  ja_enviado: 'já receberam este aviso', limite_informativo: 'já receberam um aviso informativo hoje', limite_semanal: 'chegaram ao limite de informativos da semana',
  promocional_no_dia: 'recebem promocional e informativo em dias diferentes', assunto_repetido: 'já receberam este assunto há pouco', muito_parecido: 'já receberam um aviso quase igual',
};
const cityNames = (ids: string[]) => ids.length ? ids.map(i => REGION_MUNICIPALITIES.find(m => m.id === i)?.name || i).join(', ') : 'Toda a região';

interface Biz { id: string; name: string }

/** Números do módulo comercial, tirados da própria lista de campanhas (sem consulta extra). */
const AdsSummary: React.FC<{ items: QueueItem[] | null }> = ({ items }) => {
  if (!items) return null;
  const n = (st: string) => items.filter(i => i.status === st).length;
  const delivered = items.reduce((a, i) => a + (i.result?.sent || 0), 0);
  const Item = ({ label, v }: { label: string; v: number }) => <div className="bg-slate-50 rounded-xl p-3"><p className="text-xl font-black text-ocean-950">{v}</p><p className="text-[11px] text-slate-500">{label}</p></div>;
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-2" data-testid="ads-summary">
      <Item label="aguardando aprovação" v={n('aguardando')} /><Item label="aprovadas, prontas para enviar" v={n('aprovado')} />
      <Item label="campanhas enviadas" v={n('enviado')} /><Item label="avisos entregues" v={delivered} />
    </div>
  );
};

/** Lagos GO Ads (beta interno): o admin vive a jornada da empresa. Patrocinada = bonificação, sem crédito nem cobrança. */
export const LagosGoAds: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { notify } = useNotification();
  const [tab, setTab] = useState<'campanhas' | 'nova'>('campanhas');
  const [items, setItems] = useState<QueueItem[] | null>(null);
  const [bizList, setBizList] = useState<Biz[]>([]);
  const [devices, setDevices] = useState<DeviceInfo[] | null>(null);
  const [f, setF] = useState({ businessId: '', title: '', body: '', link: '/', cities: [] as string[] });
  const [saving, setSaving] = useState(false);
  const [type, setType] = useState<'notificacao' | 'materia'>('notificacao');
  const [m, setM] = useState({ title: '', excerpt: '', content: '', imageUrl: '' });

  useEffect(() => {
    if (tab !== 'nova' || devices) return;
    getBusinesses().then(b => setBizList(b.filter((x: any) => !x.status || String(x.status).toLowerCase() === 'approved').map((x: any) => ({ id: x.id, name: x.name })).sort((a, b) => a.name.localeCompare(b.name))));
    loadDevices().then(setDevices).catch(() => { setDevices([]); notify('error', 'Não consegui contar os aparelhos.'); });
  }, [tab, devices]);

  const biz = bizList.find(b => b.id === f.businessId);
  const draft = useMemo(() => ({
    kind: 'patrocinada', title: f.title, body: f.body, link: f.link, audience: { cities: f.cities, topic: 'todos' },
    sponsor: biz ? { businessId: biz.id, businessName: biz.name, bonus: true as const } : undefined,
  }), [f, biz]);
  const errors = validateDraft(draft, REGION_MUNICIPALITIES.map(m => m.id));
  const est = useMemo(() => devices ? estimateAudience({ kind: 'patrocinada', audience: draft.audience as any }, devices, Date.now(), { ignoreQuiet: true }) : null, [devices, draft.audience]);
  const preview = renderPush({ kind: 'patrocinada', title: f.title || 'Título do aviso', body: f.body || 'O texto aparece aqui.', sponsor: draft.sponsor });
  const mErrors: string[] = [];
  if (!biz) mErrors.push('Escolha a empresa parceira.');
  if (m.title.trim().length < 10) mErrors.push('O título precisa de pelo menos 10 caracteres.');
  if (m.excerpt.trim().length < 40) mErrors.push('O resumo precisa de pelo menos 40 caracteres.');
  if (m.content.trim().length < 300) mErrors.push('O texto precisa de pelo menos 300 caracteres.');
  const saveArticle = async () => {
    if (mErrors.length || !biz) { notify('warning', mErrors[0] || 'Escolha a empresa.'); return; }
    setSaving(true);
    try {
      const id = `patrocinado-${biz.id}-${Date.now().toString(36)}`.slice(0, 100);
      await saveBlogPost({
        id, title: m.title.trim(), excerpt: m.excerpt.trim(), content: m.content.trim(), imageUrl: m.imageUrl.trim(),
        category: 'Patrocinado', date: new Date().toISOString().slice(0, 10), author: biz.name, tags: ['Patrocinado'],
        status: 'draft', sponsored: { businessId: biz.id, businessName: biz.name, bonus: true },
      } as any);
      notify('success', 'Matéria criada como rascunho. Revise e publique em "Matérias do Feed"; depois divulgue com um aviso.');
      setM({ title: '', excerpt: '', content: '', imageUrl: '' });
    } catch (e: any) { notify('error', e?.message || 'Não foi possível salvar a matéria.'); }
    finally { setSaving(false); }
  };
  const toggleCity = (id: string) => setF(s => ({ ...s, cities: s.cities.includes(id) ? s.cities.filter(c => c !== id) : [...s.cities, id] }));

  const save = async (status: 'rascunho' | 'aguardando') => {
    if (errors.length) { notify('warning', errors[0]); return; }
    setSaving(true);
    try {
      await createQueueItem({ kind: 'patrocinada', title: f.title, body: f.body, link: f.link, audience: draft.audience as any, sponsor: draft.sponsor, status }, auth.currentUser!.uid);
      notify('success', status === 'aguardando' ? 'Campanha enviada para aprovação.' : 'Rascunho salvo.');
      setF({ businessId: '', title: '', body: '', link: '/', cities: [] });
      setTab('campanhas');
    } catch (e: any) { notify('error', e?.message || 'Não foi possível salvar. Tente de novo.'); }
    finally { setSaving(false); }
  };

  const Btn: React.FC<{ onClick: () => void; busy?: boolean; kind?: 'main' | 'soft'; children: React.ReactNode; testid?: string }> = ({ onClick, busy, kind = 'soft', children, testid }) => (
    <button onClick={onClick} disabled={busy} data-testid={testid} className={`h-9 px-3 rounded-xl text-xs font-black flex items-center gap-1.5 disabled:opacity-50 ${kind === 'main' ? 'bg-orange-500 text-white' : 'bg-slate-100 text-slate-700'}`}>
      {busy && <Loader2 size={13} className="animate-spin" />}{children}
    </button>
  );

  return (
    <div className="space-y-5" data-testid="lagos-go-ads">
      <button onClick={onBack} className="flex items-center gap-2 text-sm font-bold text-slate-500"><ArrowLeft size={16} /> Voltar</button>
      <div className="flex items-center gap-3">
        <div className="bg-orange-50 text-orange-600 p-3 rounded-2xl"><Megaphone size={22} /></div>
        <div className="flex-1">
          <h2 className="font-black text-ocean-950 text-xl">Lagos GO Ads</h2>
          <p className="text-sm text-slate-500">Fase de teste: campanhas em nome de empresas parceiras, como bonificação. Sem crédito e sem cobrança.</p>
        </div>
      </div>
      <NotifSwitch which="ads" />
      <div className="flex gap-2">
        {([['campanhas', 'Campanhas'], ['nova', 'Nova campanha']] as const).map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} data-testid={`ads-tab-${id}`} className={`h-10 px-4 rounded-xl text-sm font-black ${tab === id ? 'bg-orange-500 text-white' : 'bg-slate-100 text-slate-600'}`}>{label}</button>
        ))}
      </div>

      {tab === 'campanhas' && (
        <>
          <AdsSummary items={items} />
          <QueueList scope="ads" accent="orange" testPrefix="ads" onLoaded={setItems}
            emptyText="Nenhuma campanha ainda. Crie a primeira em “Nova campanha”."
            sendWarning="Só chega a quem aceitou ofertas de parceiros e está dentro dos limites de frequência." />
        </>
      )}

      {tab === 'nova' && (
        <div className="flex gap-2" data-testid="ads-type">
          {([['notificacao', 'Aviso no celular'], ['materia', 'Matéria patrocinada']] as const).map(([id, label]) => (
            <button key={id} onClick={() => setType(id)} data-testid={`ads-type-${id}`} aria-pressed={type === id} className={`h-9 px-4 rounded-full text-xs font-black border ${type === id ? 'bg-orange-50 text-orange-700 border-orange-300' : 'bg-white text-slate-600 border-slate-200'}`}>{label}</button>
          ))}
        </div>
      )}

      {tab === 'nova' && type === 'materia' && (
        <div className="space-y-3 max-w-2xl" data-testid="ads-article">
          <label className="block text-xs font-bold text-slate-500">Empresa parceira
            <select value={f.businessId} onChange={e => setF({ ...f, businessId: e.target.value })} data-testid="ads-article-business" className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white">
              <option value="">Escolha a empresa</option>
              {bizList.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select></label>
          <label className="block text-xs font-bold text-slate-500">Título
            <input value={m.title} onChange={e => setM({ ...m, title: e.target.value })} data-testid="ads-article-title" className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-sm" /></label>
          <label className="block text-xs font-bold text-slate-500">Resumo (aparece no Feed)
            <textarea rows={2} value={m.excerpt} onChange={e => setM({ ...m, excerpt: e.target.value })} data-testid="ads-article-excerpt" className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-sm" /></label>
          <label className="block text-xs font-bold text-slate-500">Texto (use ## para subtítulo)
            <textarea rows={8} value={m.content} onChange={e => setM({ ...m, content: e.target.value })} data-testid="ads-article-content" className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-sm" /></label>
          <label className="block text-xs font-bold text-slate-500">Foto (endereço da imagem, opcional)
            <input value={m.imageUrl} onChange={e => setM({ ...m, imageUrl: e.target.value })} className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-sm" /></label>
          <p className="text-[11px] text-slate-500">A matéria sai com o rótulo “Patrocinado por {biz?.name || 'a empresa'}” no Feed e na página. Nasce como rascunho: nada vai ao ar até você publicar.</p>
          {mErrors.length > 0 && <ul className="text-[11px] text-amber-700 list-disc pl-4" data-testid="ads-article-errors">{mErrors.map(e => <li key={e}>{e}</li>)}</ul>}
          <Btn busy={saving} onClick={saveArticle} kind="main" testid="ads-article-save">Criar rascunho da matéria</Btn>
        </div>
      )}

      {tab === 'nova' && type === 'notificacao' && (
        <div className="grid md:grid-cols-2 gap-5" data-testid="ads-new">
          <div className="space-y-3">
            <label className="block text-xs font-bold text-slate-500">Empresa parceira
              <select value={f.businessId} onChange={e => setF({ ...f, businessId: e.target.value })} data-testid="ads-business" className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white">
                <option value="">Escolha a empresa</option>
                {bizList.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select></label>
            <label className="block text-xs font-bold text-slate-500">Título ({f.title.length}/{TITLE_MAX})
              <input maxLength={TITLE_MAX} value={f.title} onChange={e => setF({ ...f, title: e.target.value })} data-testid="ads-title" className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-sm" /></label>
            <label className="block text-xs font-bold text-slate-500">Texto ({f.body.length + (biz ? sponsoredSuffix(biz.name).length : 0)}/{BODY_MAX}, já contando o rótulo “Patrocinado”)
              <textarea rows={3} value={f.body} onChange={e => setF({ ...f, body: e.target.value })} data-testid="ads-body" className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-sm" /></label>
            <label className="block text-xs font-bold text-slate-500">Abrir ao tocar
              <input value={f.link} onChange={e => setF({ ...f, link: e.target.value })} className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-sm" />
              {biz && <button type="button" onClick={() => setF({ ...f, link: `/business/${biz.id}` })} className="mt-1 text-[11px] font-black text-orange-600 underline">Usar a página da empresa</button>}</label>
            <div>
              <p className="text-xs font-bold text-slate-500 mb-1">Cidades (vazio = toda a região)</p>
              <div className="flex flex-wrap gap-2">
                {REGION_MUNICIPALITIES.map(m => (
                  <button key={m.id} type="button" onClick={() => toggleCity(m.id)} aria-pressed={f.cities.includes(m.id)} className={`px-3 h-8 rounded-full text-xs font-bold border ${f.cities.includes(m.id) ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-slate-600 border-slate-200'}`}>{m.name}</button>
                ))}
              </div>
            </div>
          </div>
          <div className="space-y-3">
            <div>
              <p className="text-xs font-bold text-slate-500 mb-1">Como aparece no celular</p>
              <div className="bg-slate-900 rounded-3xl p-4"><div className="bg-white/95 rounded-2xl p-3 shadow">
                <p className="text-[10px] text-slate-500 font-bold">LAGOS GO · agora</p>
                <p className="font-black text-slate-900 text-sm" data-testid="ads-preview-title">{preview.title}</p>
                <p className="text-xs text-slate-700" data-testid="ads-preview-body">{preview.body}</p>
              </div></div>
            </div>
            <div className="bg-slate-50 rounded-2xl p-3 text-xs text-slate-700" data-testid="ads-estimate">
              <p className="font-black text-ocean-950 mb-1">Público hoje (contagem real)</p>
              {!est ? <p>Contando aparelhos…</p> : (<>
                <p><b>{est.eligible}</b> de {est.total} aparelho(s) receberiam agora (sem contar o horário de silêncio).</p>
                {Object.entries(est.excluded).map(([k, v]) => <p key={k} className="text-slate-500">{v} · {WHY[k as ExcludeReason]}</p>)}
                {est.total === 0 && <p className="text-slate-500">Ainda não há aparelhos cadastrados.</p>}
              </>)}
            </div>
            {errors.length > 0 && <ul className="text-[11px] text-amber-700 list-disc pl-4" data-testid="ads-errors">{errors.map(e => <li key={e}>{e}</li>)}</ul>}
            <div className="flex gap-2">
              <Btn busy={saving} onClick={() => save('aguardando')} kind="main" testid="ads-submit">Enviar para aprovação</Btn>
              <Btn busy={false} onClick={() => save('rascunho')}>Salvar rascunho</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
