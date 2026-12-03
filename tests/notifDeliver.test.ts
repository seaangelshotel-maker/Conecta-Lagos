import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeFakeDb } from './helpers/fakeDb';
import { deliver, loadDevices, DeliverError, Sender } from '../server/notifDeliver';
import { sendQueueItem, QueueError, LEASE_MS } from '../server/notifQueue';
import { runReminders } from '../server/reminders';
import type { GateNotice } from '../services/notifGate';

// 03/12/2026 15:00 em Brasília = 18:00 UTC
const NOW = Date.parse('2026-12-03T18:00:00Z');
const tok = (extra: any = {}) => ({ topics: ['eventos', 'lembretes', 'todos'], quiet: { from: 22, to: 8 }, ...extra });
const seedDevices = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`t${i}`, tok()]));
const ok: Sender = async (tokens) => ({ responses: tokens.map(() => ({ success: true })) });
const info = (key: string): GateNotice => ({ cls: 'informativo', kind: 'organica', key, topic: 'eventos' });
const ess = (key: string): GateNotice => ({ cls: 'essencial', kind: 'lembrete', key });
const msg = { title: 'T', body: 'B', link: '/eventos/abc' };

test('entrega: manda uma vez e a repetição da rotina (mesma chave) não reenvia ao mesmo aparelho', async () => {
  const { db } = makeFakeDb({ push_tokens: seedDevices(3) });
  let calls = 0; const send: Sender = async (t, m) => { calls += t.length; return ok(t, m); };
  const r1 = await deliver(db, info('q:1'), msg, await loadDevices(db), NOW, send);
  assert.deepEqual([r1.sent, r1.reserved], [3, 3]);
  const r2 = await deliver(db, info('q:1'), msg, await loadDevices(db), NOW + 60000, send);
  assert.equal(r2.sent, 0);
  assert.equal(r2.excluded.ja_enviado, 3);
  assert.equal(calls, 3);
  // Mesmo com os dados velhos em mãos (leitura anterior), a reserva relê e barra a duplicata.
  const stale = await loadDevices(db); // já inclui o envio; simulamos leitura antiga limpando o histórico
  const old = stale.map(d => ({ ...d, recent: [], sentToday: 0, sentDay: undefined }));
  const r3 = await deliver(db, info('q:1'), msg, old, NOW + 120000, send);
  assert.equal(r3.sent, 0);
  assert.equal(calls, 3);
});

test('duas entregas ao mesmo tempo: o teto de 2 por dia vale mesmo para essenciais', async () => {
  const { db, data } = makeFakeDb({ push_tokens: { t0: tok() } });
  const devices = await loadDevices(db);
  const rs = await Promise.all(['e1', 'e2', 'e3', 'e4'].map(k => deliver(db, ess(k), msg, devices, NOW, ok)));
  assert.equal(rs.reduce((a, x) => a + x.sent, 0), 2);
  assert.equal(data.push_tokens.t0.sentToday, 2);
});

test('falha do FCM devolve a vaga; aparelho morto é apagado', async () => {
  const { db, data } = makeFakeDb({ push_tokens: seedDevices(3) });
  const send: Sender = async (t) => ({ responses: t.map(id => id === 't0' ? { success: false, error: { code: 'messaging/internal-error' } } : id === 't1' ? { success: false, error: { code: 'messaging/registration-token-not-registered' } } : { success: true }) });
  const r = await deliver(db, info('q:2'), msg, await loadDevices(db), NOW, send);
  assert.deepEqual([r.sent, r.failed, r.removed], [1, 1, 1]);
  assert.equal(data.push_tokens.t1, undefined);
  assert.equal(data.push_tokens.t0.sentToday, 0, 'vaga devolvida');
  assert.equal(data.push_tokens.t0.recent.length, 0);
  // nova tentativa alcança só quem falhou
  const r2 = await deliver(db, info('q:2'), msg, await loadDevices(db), NOW + 1000, ok);
  assert.deepEqual([r2.sent, r2.excluded.ja_enviado], [1, 1]);
});

test('queda no meio: devolve as vagas dos não enviados e a retomada não duplica ninguém', async () => {
  const n = 1200; // 3 lotes de FCM (500, 500, 200)
  const { db } = makeFakeDb({ push_tokens: seedDevices(n) });
  const got = new Set<string>(); let batch = 0;
  const flaky: Sender = async (t) => { if (++batch === 2) throw new Error('rede caiu'); t.forEach(x => { assert.ok(!got.has(x), 'duplicado ' + x); got.add(x); }); return ok(t, msg); };
  await assert.rejects(deliver(db, info('q:3'), msg, await loadDevices(db), NOW, flaky), (e: any) => e instanceof DeliverError && e.partial.sent === 500);
  assert.equal(got.size, 500);
  const r = await deliver(db, info('q:3'), msg, await loadDevices(db), NOW + 5000, async (t) => { t.forEach(x => { assert.ok(!got.has(x), 'duplicado ' + x); got.add(x); }); return ok(t, msg); });
  assert.equal(r.sent, 700);
  assert.equal(got.size, n);
});

const queueItem = (x: any = {}) => ({ kind: 'organica', status: 'aprovado', ref: 'n_q1', title: 'Evento hoje', body: 'Tem música.', link: '/eventos/abc', audience: { cities: [], topic: 'eventos' }, createdBy: 'a', createdAt: '2026-12-03T10:00:00Z', ...x });

test('fila: duas chamadas simultâneas enviam uma vez só; o envio fecha como enviado', async () => {
  const { db, data } = makeFakeDb({ push_tokens: seedDevices(5), notif_queue: { q1: queueItem() } });
  const [a, b] = await Promise.allSettled([sendQueueItem('q1', 'adm', { db, now: NOW, send: ok }), sendQueueItem('q1', 'adm', { db, now: NOW, send: ok })]);
  const fulfilled = [a, b].filter(x => x.status === 'fulfilled') as PromiseFulfilledResult<any>[];
  assert.equal(fulfilled.length, 1);
  assert.equal(fulfilled[0].value.sent, 5);
  const rej = [a, b].find(x => x.status === 'rejected') as PromiseRejectedResult;
  assert.ok(rej.reason instanceof QueueError && rej.reason.status === 409);
  assert.equal(data.notif_queue.q1.status, 'enviado');
  assert.equal(data.notif_queue.q1.lease, undefined);
});

test('fila: trava viva bloqueia; trava vencida permite retomar sem reenviar a quem já recebeu', async () => {
  const live = makeFakeDb({ push_tokens: seedDevices(2), notif_queue: { q1: queueItem({ status: 'enviando', lease: { by: 'x', until: NOW + 1000 } }) } });
  await assert.rejects(sendQueueItem('q1', 'adm', { db: live.db, now: NOW, send: ok }), (e: any) => e.status === 409);

  const tokens = seedDevices(4);
  const sentAlready = { at: new Date(NOW - 60000).toISOString(), kind: 'organica', cls: 'informativo', key: 'q:q1' };
  tokens.t0 = tok({ sentDay: '2026-12-03', sentToday: 1, recent: [sentAlready] });
  tokens.t1 = tok({ sentDay: '2026-12-03', sentToday: 1, recent: [sentAlready] });
  const dead = makeFakeDb({ push_tokens: tokens, notif_queue: { q1: queueItem({ status: 'enviando', lease: { by: 'x', until: NOW - LEASE_MS }, progress: { sent: 2, failed: 0 } }) } });
  const sentTo: string[] = [];
  const r = await sendQueueItem('q1', 'adm', { db: dead.db, now: NOW, send: async (t) => { sentTo.push(...t); return ok(t, msg); } });
  assert.deepEqual(sentTo.sort(), ['t2', 't3']);
  assert.equal(r.sent, 4, 'soma o que já tinha saído antes da queda');
  assert.equal(dead.data.notif_queue.q1.status, 'enviado');
});

test('fila: erro no envio volta para aprovado com o progresso; tentar de novo não duplica', async () => {
  const { db, data } = makeFakeDb({ push_tokens: seedDevices(3), notif_queue: { q1: queueItem() } });
  let n = 0;
  await assert.rejects(sendQueueItem('q1', 'adm', { db, now: NOW, send: async (t) => { if (++n === 1) throw new Error('boom'); return ok(t, msg); } }));
  assert.equal(data.notif_queue.q1.status, 'aprovado');
  assert.equal(data.notif_queue.q1.lease, undefined);
  const r = await sendQueueItem('q1', 'adm', { db, now: NOW + 1000, send: ok });
  assert.equal(r.sent, 3);
});

test('fila: respeita o teto — aparelho que já recebeu 2 hoje fica de fora', async () => {
  const two = [0, 1].map(i => ({ at: new Date(NOW - (i + 1) * 3600000).toISOString(), kind: 'lembrete', cls: 'essencial', key: 'k' + i }));
  const { db } = makeFakeDb({ push_tokens: { t0: tok({ recent: two, sentDay: '2026-12-03', sentToday: 2 }), t1: tok() }, notif_queue: { q1: queueItem() } });
  const r = await sendQueueItem('q1', 'adm', { db, now: NOW, send: ok });
  assert.deepEqual([r.sent, r.excluded.limite_diario], [1, 1]);
});

test('lembretes: a rotina rodada duas vezes no mesmo dia não reenvia ao mesmo aparelho', async () => {
  const today = '2026-12-03';
  const { db } = makeFakeDb({
    event_reminders: { r1: { uid: 'u1', eventId: 'abc', title: 'Show', date: today } },
    redemptions: {}, inbox_user: {},
    push_tokens: { t0: tok({ uid: 'u1' }), t1: tok({ uid: 'u1' }) },
  });
  let calls = 0; const send: Sender = async (t, m) => { calls += t.length; return ok(t, m); };
  const a = await runReminders(db, NOW, send);
  assert.deepEqual([a.candidates, a.pushed], [1, 2]);
  // a rotina é repetida (ex.: relógio de reserva): o marcador do dia seria limpo para simular a pior hipótese
  await db.collection('event_reminders').doc('r1').set({ uid: 'u1', eventId: 'abc', title: 'Show', date: today });
  const b = await runReminders(db, NOW + 60000, send);
  assert.equal(b.pushed, 0);
  assert.equal(calls, 2);
});
