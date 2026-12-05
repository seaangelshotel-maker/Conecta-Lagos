import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Loader2, KeyRound, PlugZap, Save } from 'lucide-react';
import { useNotification } from '../NotificationSystem';
import { saleirinhoAdmin, Msg, Loc } from '../../services/saleirinhoService';
import { ChatBody } from '../SaleirinhoChat';

const usd = (n: number) => `US$ ${(n || 0).toFixed(4)}`;

export const SaleirinhoAdmin: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { notify } = useNotification();
  const [ov, setOv] = useState<any>(null);
  const [cfg, setCfg] = useState<any>(null);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState('');
  const [test, setTest] = useState<any>(null);
  const [debug, setDebug] = useState<any>(null);
  const [tab, setTab] = useState<'config' | 'teste' | 'uso'>('config');

  const load = useCallback(async () => { try { const o = await saleirinhoAdmin('overview'); setOv(o); setCfg(o.config); } catch (e: any) { notify('error', e.message); } }, [notify]);
  useEffect(() => { load(); }, [load]);

  const run = async (name: string, fn: () => Promise<void>) => { setBusy(name); try { await fn(); } catch (e: any) { notify('error', e.message || 'Falhou.'); } finally { setBusy(''); } };
  const saveCfg = () => run('cfg', async () => { const r = await saleirinhoAdmin('save-config', { config: cfg }); setCfg(r.config); notify('success', 'Configuração salva.'); await load(); });
  const saveKey = () => run('key', async () => { await saleirinhoAdmin('save-key', { key }); setKey(''); notify('success', 'Chave salva no servidor.'); await load(); });
  const testConn = () => run('test', async () => { setTest(await saleirinhoAdmin('test', { model: cfg?.model })); });
  const adminAsk = async (q: string, history: Msg[], loc: Loc | null) => {
    const r = await saleirinhoAdmin('chat', { question: q, history: history.slice(-8).map(m => ({ role: m.role, content: m.content })), loc });
    if (!r.ok) throw new Error(r.error || 'Falhou.');
    return r;
  };

  if (!ov || !cfg) return <div className="p-10 text-center"><Loader2 className="animate-spin inline" /></div>;
  const tabBtn = (t: typeof tab, l: string) => <button onClick={() => setTab(t)} data-testid={`saleirinho-tab-${t}`} className={`px-4 py-2 rounded-full text-sm font-bold ${tab === t ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{l}</button>;

  return (
    <div className="max-w-3xl mx-auto p-4 pb-24" data-testid="saleirinho-admin">
      <button onClick={onBack} className="flex items-center gap-2 text-ocean-600 font-black text-xs uppercase mb-4"><ArrowLeft size={14} /> Voltar</button>
      <h2 className="text-2xl font-black text-slate-800 mb-1">Saleirinho</h2>
      <p className="text-sm text-slate-500 mb-4">Assistente virtual para quem usa o Lagos GO. Responde só com o que está cadastrado no guia.</p>
      <div className="flex gap-2 mb-5">{tabBtn('config', 'Configuração')}{tabBtn('teste', 'Testar chat')}{tabBtn('uso', 'Uso e logs')}</div>

      {tab === 'config' && <div className="space-y-5">
        <section className="bg-white border border-slate-200 rounded-2xl p-4">
          <label className="flex items-center justify-between gap-3">
            <div><div className="font-bold text-slate-800">Saleirinho ligado para o público</div><div className="text-xs text-slate-500">Desligado: o personagem não aparece no app. {!ov.key.hasKey && <b className="text-red-600">Sem a chave do OpenRouter ele aparece, mas não consegue responder.</b>}</div></div>
            <input type="checkbox" checked={!!cfg.enabled} onChange={e => setCfg({ ...cfg, enabled: e.target.checked })} data-testid="saleirinho-enabled" className="w-6 h-6" />
          </label>
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-4">
          <h3 className="font-bold text-slate-800 flex items-center gap-2 mb-2"><KeyRound size={16} /> Chave do OpenRouter</h3>
          <p className="text-xs text-slate-500 mb-2">{ov.key.hasKey ? <>Chave salva no servidor ({ov.key.source === 'env' ? 'variável de ambiente' : 'painel'}), termina em <b>…{ov.key.last4}</b>. Ela nunca volta para esta tela.</> : 'Nenhuma chave salva ainda.'}</p>
          <div className="flex gap-2"><input type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} placeholder="sk-or-v1-…" data-testid="saleirinho-key" className="flex-1 min-w-0 bg-slate-100 rounded-lg px-3 py-2 text-sm" />
            <button onClick={saveKey} disabled={!key.trim() || busy === 'key'} data-testid="saleirinho-save-key" className="px-4 rounded-lg bg-sky-600 text-white text-sm font-bold disabled:opacity-40">{busy === 'key' ? '…' : 'Salvar chave'}</button></div>
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <div><label className="text-xs font-bold text-slate-600">Modelo (precisa aceitar ferramentas)</label>
            <input value={cfg.model} onChange={e => setCfg({ ...cfg, model: e.target.value })} data-testid="saleirinho-model" className="w-full bg-slate-100 rounded-lg px-3 py-2 text-sm mt-1" placeholder="openai/gpt-4o-mini" /></div>
          <div><label className="text-xs font-bold text-slate-600">Instruções extras ({(cfg.instructions || '').length}/2000)</label>
            <textarea value={cfg.instructions} maxLength={2000} rows={4} onChange={e => setCfg({ ...cfg, instructions: e.target.value })} data-testid="saleirinho-instructions" className="w-full bg-slate-100 rounded-lg px-3 py-2 text-sm mt-1" placeholder="Ex.: fale de forma leve e acolhedora; sugira sempre confirmar horário pelo WhatsApp." />
            <p className="text-[11px] text-slate-400 mt-1">As regras de segurança (não inventar, não expor dados privados) são fixas e ficam acima destas instruções.</p></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-xs font-bold text-slate-600">Limite de conversas por dia</label><input type="number" min={1} max={5000} value={cfg.dailyLimit} onChange={e => setCfg({ ...cfg, dailyLimit: e.target.value })} className="w-full bg-slate-100 rounded-lg px-3 py-2 text-sm mt-1" /></div>
            <div><label className="text-xs font-bold text-slate-600">Perguntas por hora, por pessoa</label><input type="number" min={1} max={200} value={cfg.ipHourly} onChange={e => setCfg({ ...cfg, ipHourly: e.target.value })} className="w-full bg-slate-100 rounded-lg px-3 py-2 text-sm mt-1" /></div>
          </div>
          <button onClick={saveCfg} disabled={busy === 'cfg'} data-testid="saleirinho-save-config" className="w-full py-2.5 rounded-lg bg-sky-600 text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50"><Save size={15} /> Salvar configuração</button>
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-4">
          <h3 className="font-bold text-slate-800 flex items-center gap-2 mb-2"><PlugZap size={16} /> Testar conexão com o OpenRouter</h3>
          <button onClick={testConn} disabled={busy === 'test'} data-testid="saleirinho-test" className="px-4 py-2 rounded-lg bg-slate-800 text-white text-sm font-bold disabled:opacity-50">{busy === 'test' ? 'Testando…' : 'Testar agora'}</button>
          {test && <div data-testid="saleirinho-test-result" className={`mt-3 text-sm rounded-lg p-3 ${test.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>
            {test.ok ? <>Funcionou. Modelo <b>{test.model}</b> respondeu em {test.ms} ms{test.key?.label ? <> · chave “{test.key.label}”</> : null}{test.key?.limit != null ? <> · limite {test.key.limit}</> : null}.</> : <>Falhou na etapa “{test.step}”: {test.error}</>}</div>}
        </section>
      </div>}

      {tab === 'teste' && <div>
        <p className="text-xs text-slate-500 mb-2">Ambiente de teste: funciona mesmo com o Saleirinho desligado para o público. Mostra abaixo quais consultas ao banco ele fez.</p>
        <div className="h-[28rem] border border-slate-200 rounded-2xl overflow-hidden"><ChatBody ask={adminAsk} onDebug={setDebug} /></div>
        {debug && <div className="mt-3 bg-slate-900 text-slate-100 rounded-xl p-3 text-xs font-mono space-y-1" data-testid="saleirinho-debug">
          <div>modelo {debug.model} · {debug.ms} ms · {debug.tokens} tokens · {usd(debug.cost)}</div>
          {debug.tools.length ? debug.tools.map((t: any, i: number) => <div key={i}>↳ {t.name}({JSON.stringify(t.args)}) → {t.found} resultado(s)</div>) : <div>Não consultou o banco nesta resposta.</div>}</div>}
      </div>}

      {tab === 'uso' && <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3 text-center">
          {[['Conversas hoje', ov.today.messages || 0], ['Custo hoje', usd(ov.today.cost)], ['Erros hoje', ov.today.errors || 0]].map(([l, v]) => <div key={String(l)} className="bg-white border border-slate-200 rounded-xl p-3"><div className="text-lg font-black text-slate-800">{v}</div><div className="text-[11px] text-slate-500">{l}</div></div>)}
        </div>
        <section className="bg-white border border-slate-200 rounded-2xl p-3 overflow-x-auto"><h3 className="font-bold text-sm mb-2">Últimos dias</h3>
          <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Dia</th><th>Conversas</th><th>Tokens</th><th>Custo</th><th>Erros</th></tr></thead>
            <tbody>{ov.usage.map((u: any) => <tr key={u.day} className="border-t border-slate-100"><td>{u.day}</td><td>{u.messages}</td><td>{(u.promptTokens || 0) + (u.completionTokens || 0)}</td><td>{usd(u.cost)}</td><td>{u.errors}</td></tr>)}</tbody></table>
          {!ov.usage.length && <p className="text-xs text-slate-400 py-2">Sem uso ainda.</p>}</section>
        <section className="bg-white border border-slate-200 rounded-2xl p-3 overflow-x-auto"><h3 className="font-bold text-sm mb-2">Logs recentes (sem identificação de pessoas)</h3>
          <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Quando</th><th>Origem</th><th>Pergunta</th><th>Consultas</th><th>Custo</th><th>Resultado</th></tr></thead>
            <tbody>{ov.logs.map((l: any, i: number) => <tr key={i} className="border-t border-slate-100 align-top"><td className="whitespace-nowrap">{String(l.at).slice(5, 16).replace('T', ' ')}</td><td>{l.source}</td><td>{l.q}</td><td>{(l.tools || []).join(', ') || '—'}</td><td>{usd(l.cost)}</td><td className={l.ok ? 'text-emerald-600' : 'text-red-600'}>{l.ok ? 'ok' : (l.error || 'erro')}</td></tr>)}</tbody></table>
          {!ov.logs.length && <p className="text-xs text-slate-400 py-2">Sem logs ainda.</p>}</section>
        <button onClick={() => run('refresh', async () => { await saleirinhoAdmin('refresh-data'); notify('success', 'Dados do guia recarregados.'); })} className="text-xs text-sky-700 underline">Recarregar dados do guia agora</button>
      </div>}
    </div>
  );
};
