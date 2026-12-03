import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AppEvent, BlogPost, Coupon, Opportunity } from '../types';
import { detectCandidates, scoreFor, simulate, BASE_SCORE, SCORE_THRESHOLD, Candidate, noticeOf } from '../services/notifCandidates';
import { DeviceInfo, RecentSend } from '../services/notifGate';

// Sexta, 04/12/2026, 15:00 em Brasília = 18:00 UTC
const NOW = Date.parse('2026-12-04T18:00:00Z');
const TODAY = '2026-12-04';
const H = 3600000;
const ev = (id: string, x: Partial<AppEvent> = {}): AppEvent => ({ id, title: `Evento ${id}`, category: 'musica', startDate: TODAY, cityId: 'arraial-do-cabo', source: 'admin', status: 'published', ...x } as AppEvent);
const cp = (id: string, x: Partial<Coupon> = {}): Coupon => ({ id, companyId: `c${id}`, companyName: `Loja ${id}`, title: `Cupom ${id}`, description: '', originalPrice: 100, discountedPrice: 70, discountPercentage: 30, imageUrl: '', category: 'comida', expiryDate: `${TODAY}T23:59:00`, code: 'X', active: true, status: 'approved', ...x } as Coupon);
const post = (id: string, x: Partial<BlogPost> = {}): BlogPost => ({ id, title: `Matéria ${id}`, excerpt: 'Resumo', content: '', imageUrl: '', category: 'Dicas', date: TODAY, author: 'a', status: 'published', ...x } as BlogPost);
const opp = (id: string, x: Partial<Opportunity> = {}): Opportunity => ({ id, title: `Preciso de ajuda ${id}`, description: '', category: 'servicos', ownerId: 'o', posterName: 'Maria', status: 'published', createdAt: `${TODAY}T10:00:00Z`, cityId: 'cabo-frio', cityName: 'Cabo Frio', ...x } as Opportunity);
const none = { events: [] as AppEvent[], coupons: [] as Coupon[], posts: [] as BlogPost[], opportunities: [] as Opportunity[], now: NOW };
const dev = (x: Partial<DeviceInfo> = {}): DeviceInfo => ({ id: 'd', topics: ['eventos', 'cupons', 'materias', 'ajuda'], cityId: 'arraial-do-cabo', ...x });
const ago = (ms: number) => new Date(NOW - ms).toISOString();

test('detectores: cada tipo gera o candidato certo, com id estável e só o que vale', () => {
  const c = detectCandidates({
    events: [ev('e1'), ev('e2', { startDate: '2026-12-05' }), ev('e3', { status: 'pending' }), ev('e4', { startDate: '2026-11-01' })],
    coupons: [cp('1'), cp('2', { expiryDate: '2026-12-20' }), cp('3', { active: false })],
    posts: [post('p1'), post('p2', { sponsored: { businessId: 'b', businessName: 'B', bonus: true } }), post('p3', { date: '2026-11-01' }), post('p4', { status: 'draft' })],
    opportunities: [opp('o1'), opp('o2', { status: 'closed' })], now: NOW,
  });
  const ids = c.map(x => x.id).sort();
  assert.deepEqual(ids, [
    `org:ajuda:o1`, `org:cupom_vence:${TODAY}`, `org:evento_fim_semana:${TODAY}`, `org:evento_hoje:e1:${TODAY}`, 'org:materia:p1',
  ].sort());
  assert.deepEqual(detectCandidates({ ...none, events: [ev('e1')] }).map(x => x.id), detectCandidates({ ...none, events: [ev('e1')] }).map(x => x.id));
});

test('matéria patrocinada nunca vira candidato (Ads fica de fora da automação orgânica)', () => {
  assert.equal(detectCandidates({ ...none, posts: [post('s', { sponsored: { businessId: 'b', businessName: 'B', bonus: true } })] }).length, 0);
  const all = detectCandidates({ ...none, events: [ev('e1')], coupons: [cp('1')], posts: [post('p1')], opportunities: [opp('o1')] });
  assert.ok(all.every(c => noticeOf(c).kind === 'organica' && noticeOf(c).cls === 'informativo' && !noticeOf(c).needsAdsConsent));
});

test('aviso do fim de semana só quinta e sexta, e só uma vez por semana', () => {
  const sab = Date.parse('2026-12-05T18:00:00Z'); // sábado
  const quin = Date.parse('2026-12-03T18:00:00Z');
  const evs = [ev('f1', { startDate: '2026-12-05' }), ev('f2', { startDate: '2026-12-06', cityId: 'buzios' })];
  assert.equal(detectCandidates({ ...none, events: evs, now: sab }).filter(c => c.detector === 'evento_fim_semana').length, 0);
  const q = detectCandidates({ ...none, events: evs, now: quin }).filter(c => c.detector === 'evento_fim_semana');
  assert.equal(q.length, 1);
  assert.deepEqual(q[0].groupedFrom.sort(), ['f1', 'f2']);
  assert.match(q[0].title, /2 eventos/);
  const sexta = detectCandidates({ ...none, events: evs, now: NOW }).find(c => c.detector === 'evento_fim_semana')!;
  assert.equal(sexta.id, q[0].id, 'quinta e sexta da mesma semana geram o MESMO aviso (o portão impede repetir)');
});

test('agrupamento: vários itens parecidos viram UM candidato', () => {
  const c = detectCandidates({ ...none, posts: [post('a'), post('b'), post('c')], coupons: [cp('1'), cp('2')], opportunities: [opp('x'), opp('y')] });
  assert.equal(c.filter(x => x.detector === 'materia').length, 1);
  assert.equal(c.filter(x => x.detector === 'cupom_vence').length, 1);
  assert.equal(c.filter(x => x.detector === 'ajuda').length, 1);
  assert.match(c.find(x => x.detector === 'materia')!.title, /3 matérias/);
});

test('evento que já tem aviso próprio não vira "novidade" de novo', () => {
  const e = ev('e1', { createdAt: `${TODAY}T08:00:00Z` });
  const c = detectCandidates({ ...none, events: [e] });
  assert.equal(c.filter(x => x.detector === 'novidade').length, 0);
  const novo = ev('e9', { startDate: '2026-12-20', approvedAt: `${TODAY}T08:00:00Z` });
  assert.equal(detectCandidates({ ...none, events: [novo] }).filter(x => x.detector === 'novidade').length, 1);
});

test('nota: sempre entre 0 e 100, com os ajustes aprovados', () => {
  const c: Candidate = { id: 'x', detector: 'evento_hoje', title: 't', body: 'b', link: '/eventos/x', topic: 'eventos', cities: ['arraial-do-cabo'], tags: ['musica'], base: BASE_SCORE.evento_hoje, groupedFrom: [] };
  assert.equal(scoreFor(c, dev(), NOW).score, 95); // 80 + cidade 15
  assert.equal(scoreFor(c, dev({ profile: 'visitante', interests: ['Música'] }), NOW).score, 100); // 80+15+10+10 = 115 → 100
  assert.equal(scoreFor(c, dev({ cityId: 'cabo-frio', follow: ['arraial-do-cabo'] }), NOW).parts.acompanhada, 8);
  const tired = dev({ recent: [r(1), r(2), r(3)] });
  assert.equal(scoreFor(c, tired, NOW).parts.fadiga, -15);
  const low: Candidate = { ...c, base: 5 };
  assert.equal(scoreFor(low, dev({ recent: tired.recent, cityId: 'x' }), NOW).score, 0, 'nunca fica negativa');
});

function r(h: number): RecentSend { return { at: ago(h * H), kind: 'organica', cls: 'informativo', key: `k${h}` }; }

test('nota: só usa o que a pessoa declarou (sem perfil, sem interesse e sem cidade = só a nota-base)', () => {
  const c: Candidate = { id: 'm', detector: 'materia', title: 't', body: 'b', link: '/blog/m', topic: 'materias', cities: [], tags: ['Dicas'], base: BASE_SCORE.materia, groupedFrom: [] };
  assert.equal(scoreFor(c, { id: 'd', topics: ['materias'] }, NOW).score, 55);
  assert.ok(55 < SCORE_THRESHOLD);
});

test('planejando: nota de cidade vem do DESTINO, não de onde mora', () => {
  const c: Candidate = { id: 'b', detector: 'evento_fim_semana', title: 't', body: 'b', link: '/eventos', topic: 'eventos', cities: ['buzios'], tags: [], base: BASE_SCORE.evento_fim_semana, groupedFrom: [] };
  assert.equal(scoreFor(c, dev({ profile: 'planejando', cityId: 'buzios', dest: ['arraial-do-cabo'] }), NOW).parts.cidade, 0);
  assert.equal(scoreFor(c, dev({ profile: 'planejando', cityId: 'cabo-frio', dest: ['buzios'] }), NOW).parts.cidade, 15);
});

test('simulação: abaixo do limiar não passa; o segundo informativo do dia fica bloqueado; nada é alterado', () => {
  const cands = detectCandidates({ ...none, events: [ev('e1')], posts: [post('p1')], opportunities: [opp('o1')] });
  const devices: DeviceInfo[] = [dev({ id: 'a' }), dev({ id: 'b', topics: ['ajuda'] })];
  const copy = JSON.stringify(devices);
  const rep = simulate(cands, devices, NOW);
  assert.equal(JSON.stringify(devices), copy, 'a simulação não altera os aparelhos');
  const hoje = rep.candidates.find(x => x.candidate.detector === 'evento_hoje')!;
  assert.equal(hoje.wouldReach, 1);
  assert.equal(hoje.proposable, true);
  const materia = rep.candidates.find(x => x.candidate.detector === 'materia')!;
  // aparelho "a" já recebeu o informativo do dia (evento hoje): a matéria é bloqueada pela cota; "b" não tem o tema
  assert.equal(materia.wouldReach, 0);
  assert.equal(materia.proposable, false);
  assert.ok(rep.candidates.every(x => x.wouldReach <= 2));
  assert.ok(rep.reachedDevices <= 2);
});

test('simulação: matéria com nota baixa é cortada pelo limiar, não pelo portão', () => {
  const cands = detectCandidates({ ...none, posts: [post('p1')] });
  const rep = simulate(cands, [{ id: 'a', topics: ['materias'] }], NOW);
  assert.equal(rep.candidates[0].wouldReach, 0);
  assert.equal(rep.candidates[0].blocked.nota_baixa, 1);
  const rep2 = simulate(cands, [{ id: 'a', topics: ['materias'], profile: 'morador', interests: ['dicas'] }], NOW);
  assert.equal(rep2.candidates[0].wouldReach, 1, '55 + 10 + 10 = 75');
});

test('simulação respeita silêncio, aparelho pausado e cota da conta (dois aparelhos da mesma conta)', () => {
  const cands = detectCandidates({ ...none, events: [ev('e1'), ev('e2', { cityId: 'arraial-do-cabo' })] });
  const quietNow = Date.parse('2026-12-04T03:00:00Z'); // 00h BRT
  assert.equal(simulate(cands, [dev()], quietNow).candidates.every(x => x.wouldReach === 0), true);
  assert.equal(simulate(cands, [dev({ pausedUntil: new Date(NOW + 5 * H).toISOString() })], NOW).reachedDevices, 0);
  const rep = simulate(cands, [dev({ id: 'p', uid: 'u1' }), dev({ id: 'q', uid: 'u1' })], NOW);
  // 2 eventos hoje (informativos): só 1 por dia por conta
  const counts = rep.candidates.map(x => x.wouldReach).sort((x, y) => y - x);
  assert.deepEqual(counts, [2, 0], 'o primeiro vai aos dois aparelhos; o segundo informativo do dia é bloqueado para a conta');
});
