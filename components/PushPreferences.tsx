import React, { useState } from 'react';
import { Bell, BellOff, Loader2 } from 'lucide-react';
import { PUSH_TOPICS, PushTopic, enablePush, disablePush, savedPush, savedPrefs, updatePrefs, pushAvailability } from '../services/pushService';
import { REGION_MUNICIPALITIES } from '../services/regionGeo';
import { BEHAVIOR_CONSENT_TEXT, behaviorAllowed } from '../services/notifBehavior';
import { NotifPrefs, NotifProfile, withAdsConsent, adsAllowed, ADS_CONSENT_TEXT, withBehaviorConsent } from '../services/notifPrefs';

const PROFILES: { id: NotifProfile; label: string }[] = [
  { id: 'morador', label: 'Moro na região' },
  { id: 'visitante', label: 'Estou visitando' },
  { id: 'planejando', label: 'Estou planejando viajar' },
];
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const fmtHour = (h: number) => `${String(h).padStart(2, '0')}h`;

/** Cartão para ligar/desligar avisos e escolher temas. Some quando o aparelho não suporta ou o projeto não está configurado. */
export const PushPreferences: React.FC<{ uid?: string | null; compact?: boolean }> = ({ uid, compact }) => {
  const av = pushAvailability();
  const [state, setState] = useState(savedPush());
  const [topics, setTopics] = useState<PushTopic[]>(state?.topics || ['cupons', 'materias', 'eventos', 'lembretes']);
  const [prefs, setPrefs] = useState<NotifPrefs>(() => savedPrefs());
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  if (!av.ok) return null;

  const on = !!state;
  const toggle = (t: PushTopic) => {
    const next = topics.includes(t) ? topics.filter(x => x !== t) : [...topics, t];
    setTopics(next);
    if (on && next.length) change({ topics: next });
  };
  const activate = async () => {
    if (!topics.length) { setMsg('Escolha pelo menos um tema.'); return; }
    setBusy(true); setMsg('');
    try { const withTopics = { ...prefs, topics, updatedAt: now() }; setPrefs(withTopics); setState(await enablePush(topics, uid, withTopics)); if (uid) await updatePrefs(withTopics, uid); setMsg('Pronto! Você vai receber os avisos escolhidos.'); }
    catch (e: any) { setMsg(e?.message || 'Não foi possível ativar.'); }
    finally { setBusy(false); }
  };
  const now = () => new Date().toISOString();
  /** Muda uma escolha; se os avisos já estão ligados, salva na hora (aparelho e conta). */
  const change = async (patch: Partial<NotifPrefs>) => {
    const next = { ...prefs, ...patch, updatedAt: now() };
    setPrefs(next);
    if (on) { try { setPrefs(await updatePrefs(next, uid)); } catch { setMsg('Não foi possível salvar agora. Tente de novo.'); } }
  };
  const setProfile = (id: NotifProfile) => change({ profile: id, dest: id === 'planejando' ? prefs.dest : [] });
  const toggleDest = (id: string) => change({ dest: prefs.dest.includes(id) ? prefs.dest.filter(x => x !== id) : [...prefs.dest, id] });
  const setQuiet = (k: 'from' | 'to', v: number) => {
    const q = { ...prefs.quiet, [k]: v };
    if (q.from === q.to) { setMsg('O início e o fim do silêncio não podem ser iguais.'); return; }
    setMsg(''); change({ quiet: q });
  };
  const setCity = (id: string) => change({ cityId: id || null });
  const toggleFollow = (id: string) => change({ follow: prefs.follow.includes(id) ? prefs.follow.filter(x => x !== id) : [...prefs.follow, id] });
  const setAds = async (v: boolean) => {
    const next = withAdsConsent(prefs, v, 'tela_avisos');
    setPrefs(next);
    try { setPrefs(await updatePrefs(next, uid)); } catch { setMsg('Não foi possível salvar agora. Tente de novo.'); }
  };
  const setBehavior = async (v: boolean) => {
    const next = withBehaviorConsent(prefs, v, 'tela_avisos');
    setPrefs(next);
    try { setPrefs(await updatePrefs(next, uid)); } catch { setMsg('Não foi possível salvar agora. Tente de novo.'); }
  };
  const deactivate = async () => { setBusy(true); await disablePush(); setState(null); setBusy(false); setMsg('Avisos desligados neste aparelho.'); };

  return (
    <section className={`bg-white rounded-3xl border border-slate-100 ${compact ? 'p-4' : 'p-5'} space-y-3`} data-testid="push-prefs">
      <div className="flex items-center gap-3">
        <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${on ? 'bg-emerald-50 text-emerald-600' : 'bg-ocean-50 text-ocean-600'}`}>{on ? <Bell size={18} /> : <BellOff size={18} />}</span>
        <div className="flex-1">
          <p className="font-black text-ocean-950 text-sm">Avisos no celular</p>
          <p className="text-xs text-slate-500">{on ? 'Ativos neste aparelho.' : 'Receba cupons, matérias e eventos da região.'}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {PUSH_TOPICS.map(t => (
          <button key={t.id} onClick={() => toggle(t.id)} aria-pressed={topics.includes(t.id)} data-testid={`push-topic-${t.id}`}
            className={`px-3 h-8 rounded-full text-xs font-bold border ${topics.includes(t.id) ? 'bg-ocean-600 text-white border-ocean-600' : 'bg-white text-slate-600 border-slate-200'}`}>{t.label}</button>
        ))}
      </div>
      <div role="group" aria-label="Seu perfil" data-testid="push-profile">
        <p className="text-xs font-bold text-slate-600 mb-1">Como você usa o Lagos GO?</p>
        <div className="flex flex-wrap gap-2">
          {PROFILES.map(o => (
            <button key={o.id} type="button" onClick={() => setProfile(o.id)} aria-pressed={prefs.profile === o.id} data-testid={`push-profile-${o.id}`}
              className={`px-3 h-8 rounded-full text-xs font-bold border ${prefs.profile === o.id ? 'bg-ocean-600 text-white border-ocean-600' : 'bg-white text-slate-600 border-slate-200'}`}>{o.label}</button>
          ))}
        </div>
      </div>
      {prefs.profile === 'planejando' && (
        <div data-testid="push-dest">
          <p className="text-xs font-bold text-slate-600 mb-1">Para onde você pretende ir?</p>
          <div className="flex flex-wrap gap-2">
            {REGION_MUNICIPALITIES.map(m => (
              <button key={m.id} type="button" onClick={() => toggleDest(m.id)} aria-pressed={prefs.dest.includes(m.id)} data-testid={`push-dest-${m.id}`}
                className={`px-3 h-8 rounded-full text-xs font-bold border ${prefs.dest.includes(m.id) ? 'bg-ocean-600 text-white border-ocean-600' : 'bg-white text-slate-600 border-slate-200'}`}>{m.name}</button>
            ))}
          </div>
        </div>
      )}
      <div>
        <label htmlFor="push-city" className="block text-xs font-bold text-slate-600 mb-1">{prefs.profile === 'planejando' ? 'Cidade onde eu moro (opcional)' : 'Minha cidade na região'}</label>
        <select id="push-city" data-testid="push-city" value={prefs.cityId || ''} onChange={e => setCity(e.target.value)} className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm">
          <option value="">Não informar</option>
          {REGION_MUNICIPALITIES.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </div>
      <button type="button" onClick={() => setMore(v => !v)} aria-expanded={more} data-testid="push-personalize" className="text-xs font-black text-ocean-700 underline">{more ? 'Ocultar opções' : 'Personalizar'}</button>
      {more && (
        <div className="space-y-3" data-testid="push-more">
          <div>
            <p className="text-xs font-bold text-slate-600 mb-1">Também quero saber do que acontece em</p>
            <div className="flex flex-wrap gap-2">
              {REGION_MUNICIPALITIES.filter(m => m.id !== prefs.cityId).map(m => (
                <button key={m.id} type="button" onClick={() => toggleFollow(m.id)} aria-pressed={prefs.follow.includes(m.id)} data-testid={`push-follow-${m.id}`}
                  className={`px-3 h-8 rounded-full text-xs font-bold border ${prefs.follow.includes(m.id) ? 'bg-ocean-600 text-white border-ocean-600' : 'bg-white text-slate-600 border-slate-200'}`}>{m.name}</button>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={prefs.freq === 'menos'} onChange={e => change({ freq: e.target.checked ? 'menos' : 'normal' })} data-testid="push-less" />
            Menos avisos (só o mais importante)
          </label>
          <div data-testid="push-quiet">
            <p className="text-xs font-bold text-slate-600 mb-1">Não me avise entre (horário de Brasília)</p>
            <div className="flex items-center gap-2 text-xs">
              <select aria-label="Início do silêncio" data-testid="push-quiet-from" value={prefs.quiet.from} onChange={e => setQuiet('from', Number(e.target.value))} className="h-9 rounded-lg border border-slate-200 bg-white px-2">
                {HOURS.map(h => <option key={h} value={h}>{fmtHour(h)}</option>)}
              </select>
              <span>e</span>
              <select aria-label="Fim do silêncio" data-testid="push-quiet-to" value={prefs.quiet.to} onChange={e => setQuiet('to', Number(e.target.value))} className="h-9 rounded-lg border border-slate-200 bg-white px-2">
                {HOURS.map(h => <option key={h} value={h}>{fmtHour(h)}</option>)}
              </select>
            </div>
          </div>
        </div>
      )}
      <label className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 cursor-pointer">
        <input type="checkbox" className="mt-0.5" checked={adsAllowed(prefs)} onChange={e => setAds(e.target.checked)} data-testid="push-ads" />
        <span>{ADS_CONSENT_TEXT}</span>
      </label>
      <label className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 cursor-pointer">
        <input type="checkbox" className="mt-0.5" checked={behaviorAllowed(prefs.behavior)} onChange={e => setBehavior(e.target.checked)} data-testid="push-behavior" />
        <span>{BEHAVIOR_CONSENT_TEXT}</span>
      </label>
      <div className="flex gap-2">
        <button onClick={activate} disabled={busy} data-testid="push-enable" className="h-10 px-4 rounded-xl bg-ocean-600 text-white text-xs font-black flex items-center gap-2 disabled:opacity-60">
          {busy && <Loader2 size={14} className="animate-spin" />} {on ? 'Salvar escolhas' : 'Ativar avisos'}
        </button>
        {on && <button onClick={deactivate} disabled={busy} data-testid="push-disable" className="h-10 px-4 rounded-xl bg-slate-100 text-slate-700 text-xs font-black">Desligar</button>}
      </div>
      {msg && <p role="status" className="text-xs font-bold text-slate-600" data-testid="push-msg">{msg}</p>}
    </section>
  );
};
