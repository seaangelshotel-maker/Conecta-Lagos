import React, { useEffect, useState } from 'react';
import { Home as HomeIcon, Link2, Loader2, RefreshCw, Eye, Users, Globe, Apple, MessageCircle } from 'lucide-react';
import { getLinkStats, LinkOverview } from '../../services/linkStats';

const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : '—');
const dayBr = (d: string) => d.split('-').reverse().slice(0, 2).join('/');

/** Admin → Crescimento → Links: quem visitou /links e quem clicou em cada botão (últimos 30 dias). */
export const LinksInsights: React.FC = () => {
  const [d, setD] = useState<LinkOverview | null>(null);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState('');
  const load = async () => { setBusy(true); setErr(''); try { setD(await getLinkStats()); } catch (e: any) { setErr(e?.message || 'Falha ao carregar.'); } finally { setBusy(false); } };
  useEffect(() => { load(); }, []);

  const t = d?.total || {};
  const buttons = [
    { id: 'site', label: 'Acessar o site', icon: <Globe size={16} />, color: 'bg-orange-500' },
    { id: 'play', label: 'Baixar na Google Play', icon: <span className="text-[11px] font-black">▶</span>, color: 'bg-emerald-500' },
    { id: 'ios', label: 'App Store (iPhone)', icon: <Apple size={16} />, color: 'bg-slate-800' },
    { id: 'wa', label: 'WhatsApp', icon: <MessageCircle size={16} />, color: 'bg-green-500' },
  ];
  const max = Math.max(1, ...buttons.map(b => t[b.id] || 0));

  return (
    <div className="space-y-4" data-testid="links-insights">
      <div className="bg-white p-5 md:p-6 rounded-[2rem] border border-slate-100 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2"><Link2 size={20} className="text-orange-500" /><h3 className="text-lg font-black text-ocean-950">Visitas: tela inicial e página de links</h3></div>
          <button onClick={load} disabled={busy} className="h-9 px-3 rounded-full border border-slate-200 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50">{busy ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} Atualizar</button>
        </div>
        <p className="text-xs text-slate-500 mt-1">Últimos 30 dias. Contagem anônima: só números, sem IP e sem identificar ninguém. "Visitantes" conta cada aparelho uma vez.</p>
        {err && <p className="mt-3 text-sm font-bold text-red-600">{err}</p>}
      </div>

      {d && (
        <>
          <div className="bg-white p-5 md:p-6 rounded-[2rem] border border-slate-100 shadow-sm" data-testid="home-visits">
            <div className="flex items-center gap-2 text-sm font-black text-ocean-950"><HomeIcon size={16} className="text-orange-500" /> Tela inicial do Lagos GO (home)</div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
              {[
                { l: 'Visitas hoje', v: d.today.home_views },
                { l: 'Visitantes hoje', v: d.today.home_uniques },
                { l: 'Visitas (30 dias)', v: t.home_views },
                { l: 'Visitantes (30 dias)', v: t.home_uniques },
              ].map(c => <div key={c.l} className="rounded-2xl bg-slate-50 p-3"><div className="text-[11px] font-bold text-slate-500">{c.l}</div><div className="text-3xl font-black text-ocean-950 mt-1">{c.v ?? 0}</div></div>)}
            </div>
            <p className="text-[11px] text-slate-400 mt-2">Dentro do app Android: {t.home_app || 0} visitas. Visitante = cada aparelho conta uma vez por dia. Começou a contar hoje.</p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { l: '/links: visitas (30 dias)', v: t.views, i: <Eye size={16} /> },
              { l: '/links: visitantes (30 dias)', v: t.uniques, i: <Users size={16} /> },
              { l: '/links: visitas hoje', v: d.today.views, i: <Eye size={16} /> },
              { l: 'Passo a passo iPhone', v: t.ios_page, i: <Apple size={16} /> },
            ].map(c => (
              <div key={c.l} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">{c.i}{c.l}</div>
                <div className="text-3xl font-black text-ocean-950 mt-1">{c.v ?? 0}</div>
              </div>
            ))}
          </div>

          <div className="bg-white p-5 md:p-6 rounded-[2rem] border border-slate-100 shadow-sm">
            <h4 className="text-sm font-black text-ocean-950">Cliques por botão</h4>
            <ul className="mt-3 space-y-3">
              {buttons.map(b => (
                <li key={b.id}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 font-bold text-slate-700"><span className={`w-7 h-7 rounded-lg ${b.color} text-white flex items-center justify-center`}>{b.icon}</span>{b.label}</span>
                    <span className="font-black text-ocean-950">{t[b.id] || 0} <span className="text-xs font-bold text-slate-400">({pct(t[b.id] || 0, t.views || 0)} das visitas · hoje {(d.today as any)[b.id] || 0})</span></span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full ${b.color}`} style={{ width: `${((t[b.id] || 0) / max) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white p-5 md:p-6 rounded-[2rem] border border-slate-100 shadow-sm overflow-x-auto">
            <h4 className="text-sm font-black text-ocean-950">Dia a dia</h4>
            {d.daily.length === 0 ? <p className="text-sm text-slate-400 mt-2">Ainda sem visitas registradas.</p> : (
              <table className="mt-2 w-full text-sm">
                <thead><tr className="text-left text-[11px] text-slate-400"><th className="py-1">Dia</th><th>Home</th><th>Visitas /links</th><th>Visitantes</th><th>Site</th><th>Play</th><th>iPhone</th><th>Zap</th></tr></thead>
                <tbody>{d.daily.map(r => <tr key={r.day} className="border-t border-slate-50 font-bold text-slate-700"><td className="py-1.5">{dayBr(r.day)}</td><td>{r.home_views}</td><td>{r.views}</td><td>{r.uniques}</td><td>{r.site}</td><td>{r.play}</td><td>{r.ios}</td><td>{r.wa}</td></tr>)}</tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
};
