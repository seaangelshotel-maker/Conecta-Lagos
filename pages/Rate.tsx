import React, { useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Loader2, MapPin, Search, Star } from 'lucide-react';
import { SEO } from '../components/SEO';
import { useNotification } from '../components/NotificationSystem';
import { BusinessProfile, Review, User } from '../types';
import { addReview, getAllBusinesses, getMyReview, hasConfirmedCoupon } from '../services/dataService';
import { checkinCheck, CHECKIN_MESSAGES, CHECKIN_RADIUS_M, distanceMeters, isValidLatLng } from '../services/geoRules';
import { getDevicePosition, type DevicePosition } from '../services/geoService';
import { canReviewAgain, COMMENT_MAX, COMMENT_MIN, daysUntilReviewAgain } from '../services/reviewRules';

const fold = (s: string = '') => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

type Located = BusinessProfile & { distanceM?: number };

/** Página única de avaliação: serve para o QR de qualquer empresa. A pessoa busca a empresa, confirma que está perto e avalia. */
export const RatePage: React.FC<{ currentUser: User | null; onNavigate: (page: string, params?: any) => void }> = ({ currentUser, onNavigate }) => {
  const { notify } = useNotification();
  const [all, setAll] = useState<BusinessProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [pos, setPos] = useState<DevicePosition | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoMsg, setGeoMsg] = useState('');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<BusinessProfile | null>(null);
  const [hasCoupon, setHasCoupon] = useState(false);
  const [mine, setMine] = useState<Review | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => { void getAllBusinesses().then(b => setAll(b)).finally(() => setLoading(false)); }, []);

  const locate = async () => {
    setLocating(true); setGeoMsg('');
    try { setPos(await getDevicePosition()); }
    catch (e: any) { setGeoMsg(e?.message || 'Não conseguimos ler a sua localização. Ative o GPS e tente de novo.'); }
    finally { setLocating(false); }
  };
  useEffect(() => { void locate(); }, []);

  const withDist: Located[] = useMemo(() => all.map(b => ({
    ...b,
    distanceM: pos && isValidLatLng({ lat: b.lat, lng: b.lng }) ? distanceMeters(pos, { lat: b.lat as number, lng: b.lng as number }) : undefined,
  })), [all, pos]);

  const nearby = useMemo(() => withDist.filter(b => b.distanceM !== undefined && b.distanceM <= CHECKIN_RADIUS_M).sort((a, b) => (a.distanceM! - b.distanceM!)).slice(0, 8), [withDist]);
  const results = useMemo(() => {
    const t = fold(q).trim();
    if (t.length < 2) return [];
    return withDist.filter(b => fold([b.name, b.category, b.subcategory, b.address].filter(Boolean).join(' ')).includes(t)).slice(0, 10);
  }, [withDist, q]);

  const choose = async (b: BusinessProfile) => {
    setPicked(b); setDone(null); setMine(null); setHasCoupon(false); setComment(''); setRating(5);
    if (!pos) void locate();
  };

  const uid = currentUser?.id;
  useEffect(() => {
    if (!picked || !uid) return;
    let alive = true;
    void Promise.all([hasConfirmedCoupon(picked.id).catch(() => false), getMyReview(picked.id).catch(() => null)])
      .then(([c, r]) => { if (alive) { setHasCoupon(c); setMine(r); } });
    return () => { alive = false; };
  }, [picked?.id, uid]);

  const isOwner = !!picked && !!currentUser && (picked.ownerId === currentUser.id || picked.id === currentUser.id);
  const check = picked ? checkinCheck(pos, picked) : null;
  const cooldown = !!mine && mine.status !== 'archived' && !canReviewAgain(mine.date);
  const proofOk = hasCoupon || !!check?.ok;

  const [pendingSend, setPendingSend] = useState(false);

  const send = async () => {
    if (!picked) return;
    setSending(true);
    try {
      const out = await addReview(picked.id, { rating, comment }, hasCoupon ? null : pos);
      setDone(out.reviewStatus === 'approved' ? 'Avaliação publicada. Obrigado por ajudar quem vem depois!' : 'Recebemos a sua avaliação. Ela passa por uma conferência rápida antes de aparecer.');
    } catch (err: any) {
      notify('error', err?.message || 'Não foi possível enviar a avaliação.');
    } finally { setSending(false); }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!picked) return;
    if (comment.trim().length < COMMENT_MIN) return notify('error', 'Conte um pouco mais sobre a sua experiência (mínimo de 10 letras).');
    // Só pede o login na hora de enviar: a pessoa já viu a página e preencheu a avaliação.
    if (!currentUser) { setPendingSend(true); onNavigate('login'); return; }
    void send();
  };

  // Depois de entrar pelo painel de login, envia a avaliação que ela já tinha preenchido.
  useEffect(() => {
    if (pendingSend && currentUser && picked && !mine) { setPendingSend(false); void send(); }
  }, [pendingSend, currentUser?.id, picked?.id, mine]);

  const Row: React.FC<{ b: Located }> = ({ b }) => (
    <button onClick={() => void choose(b)} className="w-full text-left bg-white border border-slate-100 rounded-2xl px-4 py-3 flex items-center gap-3 active:scale-[.99]" data-testid="rate-option">
      <div className="w-10 h-10 rounded-xl bg-ocean-50 text-ocean-600 flex items-center justify-center font-black shrink-0">{(b.name || '?').trim().charAt(0).toUpperCase()}</div>
      <div className="min-w-0 flex-1">
        <p className="font-bold text-ocean-950 text-sm truncate">{b.name}</p>
        <p className="text-xs text-slate-400 truncate">{[b.category, b.address].filter(Boolean).join(' · ')}</p>
      </div>
      {b.distanceM !== undefined && <span className="text-[11px] font-bold text-emerald-600 shrink-0">{b.distanceM} m</span>}
    </button>
  );

  return (
    <main className="min-h-screen bg-gradient-to-b from-ocean-50 to-white px-4 pt-8 pb-28 md:pt-24">
      <SEO title="Avalie uma empresa | Lagos GO" description="Esteve em uma empresa da Região dos Lagos? Conte como foi." noindex />
      <div className="max-w-md mx-auto">
        <div className="text-center">
          <img src="/icons/icon-192.png" alt="Lagos GO" className="w-14 h-14 rounded-2xl mx-auto" />
          <h1 className="text-3xl font-black text-ocean-950 mt-4 leading-tight">Como foi a sua visita?</h1>
          <p className="text-sm text-slate-500 mt-2">Aqui você avalia a empresa onde está. Em 1 minuto, ajudando quem vem depois.</p>
        </div>

        {done ? (
          <div className="mt-8 bg-white rounded-3xl border border-emerald-100 p-6 text-center" data-testid="rate-done">
            <BadgeCheck className="mx-auto text-emerald-500" size={40} />
            <p className="font-black text-ocean-950 mt-3">{done}</p>
            <button onClick={() => { setPicked(null); setDone(null); setQ(''); }} className="mt-5 text-sm font-bold text-ocean-600">Avaliar outra empresa</button>
          </div>
        ) : !picked ? (
          <>
            <label className="mt-8 flex items-center gap-3 bg-white rounded-2xl border border-slate-200 shadow-sm px-4 h-14 focus-within:ring-2 focus-within:ring-ocean-500">
              <Search size={18} className="text-slate-400" />
              <input value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar empresa" placeholder="Qual empresa você está?"
                className="flex-1 bg-transparent border-0 outline-none ring-0 focus:ring-0 p-0 text-base text-slate-800" data-testid="rate-search" />
            </label>

            {results.length > 0 && <div className="mt-3 space-y-2">{results.map(b => <Row key={b.id} b={b} />)}</div>}
            {q.trim().length >= 2 && results.length === 0 && !loading && <p className="mt-4 text-sm text-slate-500 text-center">Não achamos essa empresa. Tente outro pedaço do nome.</p>}

            {q.trim().length < 2 && (
              <div className="mt-6">
                {locating && <p className="text-sm text-slate-500 flex items-center gap-2 justify-center"><Loader2 size={16} className="animate-spin" /> Procurando empresas perto de você...</p>}
                {!locating && nearby.length > 0 && (
                  <>
                    <h2 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Perto de você agora</h2>
                    <div className="space-y-2">{nearby.map(b => <Row key={b.id} b={b} />)}</div>
                  </>
                )}
                {!locating && pos && nearby.length === 0 && <p className="text-sm text-slate-500 text-center">Nenhuma empresa cadastrada num raio de {CHECKIN_RADIUS_M} m. Use a busca acima.</p>}
                {!locating && !pos && (
                  <div className="text-center">
                    <p className="text-sm text-slate-500">{geoMsg || 'Ative a localização para ver as empresas perto de você.'}</p>
                    <button onClick={() => void locate()} className="mt-3 px-5 py-2.5 bg-ocean-600 text-white rounded-full text-sm font-bold inline-flex items-center gap-2"><MapPin size={15} /> Usar minha localização</button>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="mt-8 bg-white rounded-3xl border border-slate-100 shadow-sm p-5 space-y-4" data-testid="rate-form">
            <button onClick={() => setPicked(null)} className="text-xs font-bold text-slate-400">← Trocar empresa</button>
            <div>
              <h2 className="text-xl font-black text-ocean-950">{picked.name}</h2>
              <p className="text-xs text-slate-400">{[picked.category, picked.address].filter(Boolean).join(' · ')}</p>
            </div>

            {isOwner ? (
              <p className="text-sm text-slate-500 bg-slate-50 rounded-2xl p-4">Você é o responsável por esta empresa e não pode avaliá-la.</p>
            ) : cooldown ? (
              <p className="text-sm text-slate-600 bg-slate-50 rounded-2xl p-4">Você já avaliou esta empresa. Dá para avaliar de novo em {daysUntilReviewAgain(mine!.date)} dia(s).</p>
            ) : !proofOk ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-600 bg-amber-50 rounded-2xl p-4">
                  {pos && check && !check.ok ? CHECKIN_MESSAGES[check.reason] + (check.reason === 'too_far' && check.distanceM ? ` (você está a cerca de ${check.distanceM >= 1000 ? `${(check.distanceM / 1000).toFixed(1)} km` : `${check.distanceM} m`})` : '') : (geoMsg || 'Precisamos da sua localização para confirmar que você está aqui.')}
                </p>
                <button onClick={() => void locate()} disabled={locating} className="w-full py-3 bg-ocean-600 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50">
                  {locating ? <Loader2 size={16} className="animate-spin" /> : <MapPin size={16} />} {locating ? 'Lendo o GPS...' : 'Tentar de novo'}
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-600"><BadgeCheck size={16} />{hasCoupon ? 'Cupom usado confirmado' : `Você está a ${check && check.ok ? check.distanceM : ''} m da empresa`}</div>
                <div className="flex justify-center gap-2" role="radiogroup" aria-label="Nota">
                  {[1, 2, 3, 4, 5].map(s => (
                    <button key={s} type="button" role="radio" aria-checked={s === rating} aria-label={`${s} estrela(s)`} onClick={() => setRating(s)} className="focus:outline-none">
                      <Star size={36} className={s <= rating ? 'text-gold-400 fill-current' : 'text-slate-300'} />
                    </button>
                  ))}
                </div>
                <textarea value={comment} onChange={e => setComment(e.target.value)} maxLength={COMMENT_MAX} rows={4} placeholder="Conte como foi sua experiência..."
                  className="w-full p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-ocean-500 outline-none resize-none text-sm" />
                <button type="submit" disabled={sending || comment.trim().length < COMMENT_MIN} className="w-full py-3.5 bg-ocean-600 text-white rounded-xl font-black text-sm disabled:opacity-50">
                  {sending ? 'Enviando...' : currentUser ? 'Enviar avaliação' : 'Entrar e enviar avaliação'}
                </button>
              </form>
            )}
          </div>
        )}
        <p className="text-[11px] text-slate-400 text-center mt-6">Só avalia quem esteve no local. Sua localização é usada apenas para confirmar a visita.</p>
      </div>
    </main>
  );
};
