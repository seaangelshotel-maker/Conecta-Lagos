import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeFakeDb } from './helpers/fakeDb';
import { runAuto, queueIdOf, RUN_LEASE_MS } from '../server/notifAuto';
import { sendQueueItem, QueueError } from '../server/notifQueue';
import type { Sender } from '../server/notifDeliver';

const NOW = Date.parse('2026-12-04T18:00:00Z'); // sexta 15h BRT
const seed = (x: Record<string, any> = {}) => ({
  events: { e1: { title: 'Show na praia', category: 'musica', startDate: '2026-12-04', cityId: 'arraial-do-cabo', status: 'published', source: 'admin' } },
  coupons: {}, blog_posts: {}, opportunities: {},
  push_tokens: {
    t1: { topics: ['eventos'], cityId: 'arraial-do-cabo', platform: 'web', token: 't1', profile: 'visitante' },
    t2: { topics: ['eventos'], cityId: 'buzios', platform: 'web', token: 't2' },
  },
  settings: { notif: { autoOrganic: true } },
  ...x,
});
const ok: Sender = async (t) => ({ responses: t.map(() => ({ success: true })) });

test('rodada propõe na fila como "aguardando", sem enviar nada e sem mexer nos aparelhos', async () => {
  const { db, data } = makeFakeDb(seed());
  const tokensBefore = JSON.stringify(data.push_tokens);
  const r = await runAuto(db as any, { trigger: 'relogio', now: NOW });
  assert.equal(r.status, 'ok');
  assert.equal(r.proposed, 1);
  const q = Object.values<any>(data.notif_queue);
  assert.equal(q.length, 1);
  assert.equal(q[0].status, 'aguardando');
  assert.equal(q[0].kind, 'organica');
  assert.equal(q[0].createdBy, 'automacao');
  assert.equal(q[0].id, queueIdOf('org:evento_hoje:e1:2026-12-04'));
  assert.ok(q[0].auto.score >= 60 && q[0].auto.expiresAt > NOW);
  assert.equal(JSON.stringify(data.push_tokens), tokensBefore, 'aparelhos intactos: nada foi reservado nem enviado');
  assert.equal(Object.keys(data.push_campaigns || {}).length, 0);
  const log = Object.values<any>(data.notif_runs).find(x => x.id === r.id);
  assert.ok(log && log.proposed === 1 && log.trigger === 'relogio', 'a rodada ficou registrada');
});

test('rodar de novo (ou duas vezes seguidas) não duplica propostas', async () => {
  const { db, data } = makeFakeDb(seed());
  await runAuto(db as any, { trigger: 'relogio', now: NOW });
  const again = await runAuto(db as any, { trigger: 'relogio', now: NOW + 5 * 60000 });
  assert.equal(again.proposed, 0);
  assert.equal(again.existing, 1);
  assert.equal(Object.keys(data.notif_queue).length, 1);
});

test('duas execuções ao mesmo tempo: só uma trabalha, a outra é pulada', async () => {
  const { db, data } = makeFakeDb(seed());
  const [a, b] = await Promise.all([runAuto(db as any, { trigger: 'relogio', now: NOW }), runAuto(db as any, { trigger: 'relogio', now: NOW })]);
  const statuses = [a.status, b.status].sort();
  assert.deepEqual(statuses.includes('pulado') || (a.proposed + b.proposed === 1), true);
  assert.equal(Object.keys(data.notif_queue).length, 1, 'nunca duplica, nem sob concorrência');
  assert.equal(a.proposed + b.proposed, 1);
});

test('trava viva bloqueia; trava vencida (execução morta) permite retomar', async () => {
  const { db, data } = makeFakeDb(seed({ notif_runs: { _lock: { by: 'outra', until: NOW + 60000 } } }));
  const r1 = await runAuto(db as any, { trigger: 'manual', by: 'adm', now: NOW });
  assert.equal(r1.status, 'pulado'); assert.equal(r1.reason, 'em_andamento');
  assert.equal(Object.keys(data.notif_queue || {}).length, 0);
  const r2 = await runAuto(db as any, { trigger: 'manual', by: 'adm', now: NOW + RUN_LEASE_MS + 120000 });
  assert.equal(r2.status, 'ok');
  assert.equal(data.notif_runs._lock.until, 0, 'a trava é solta ao terminar');
});

test('rotina desligada: o relógio não faz nada; o admin ainda pode rodar na mão (só propõe)', async () => {
  const { db, data } = makeFakeDb(seed({ settings: { notif: {} } }));
  const r = await runAuto(db as any, { trigger: 'relogio', now: NOW });
  assert.deepEqual([r.status, r.reason], ['pulado', 'rotina_desligada']);
  assert.equal(Object.keys(data.notif_queue || {}).length, 0);
  assert.equal(Object.keys(data.notif_runs || {}).length, 0, 'sem barulho no registro quando está desligada');
  const m = await runAuto(db as any, { trigger: 'manual', by: 'adm', now: NOW });
  assert.equal(m.proposed, 1);
});

test('interruptor geral desligado: nada é proposto', async () => {
  const { db, data } = makeFakeDb(seed({ settings: { notif: { enabled: false, autoOrganic: true } } }));
  const r = await runAuto(db as any, { trigger: 'relogio', now: NOW });
  assert.deepEqual([r.status, r.reason], ['pulado', 'geral_desligado']);
  assert.equal(Object.keys(data.notif_queue || {}).length, 0);
});

test('Ads desligado não afeta o orgânico; item do Ads na fila não é tocado pela rotina', async () => {
  const ads = { kind: 'patrocinada', status: 'aguardando', title: 'Camp', body: 'x', link: '/', audience: { cities: [], topic: 'todos' } };
  const { db, data } = makeFakeDb(seed({ settings: { notif: { autoOrganic: true, adsEnabled: false } }, notif_queue: { ads1: ads } }));
  const r = await runAuto(db as any, { trigger: 'relogio', now: NOW + 36 * 3600000 });
  assert.equal(r.status, 'ok');
  assert.deepEqual(data.notif_queue.ads1, ads);
  const r2 = await runAuto(db as any, { trigger: 'relogio', now: NOW });
  assert.equal(r2.proposed, 1, 'orgânico segue normalmente com o Ads desligado');
});

test('proposta vencida (dia anterior) é cancelada e nunca enviada', async () => {
  const { db, data } = makeFakeDb(seed());
  await runAuto(db as any, { trigger: 'relogio', now: NOW });
  const id = Object.keys(data.notif_queue)[0];
  const next = NOW + 24 * 3600000;
  const r = await runAuto(db as any, { trigger: 'relogio', now: next });
  assert.equal(r.expired, 1);
  assert.equal(data.notif_queue[id].status, 'cancelado');
  // aprovada mas vencida: o envio recusa
  data.notif_queue[id].status = 'aprovado';
  await assert.rejects(sendQueueItem(id, 'adm', { db: db as any, now: next, send: ok }), (e: any) => e instanceof QueueError && e.status === 409 && /venceu/.test(e.message));
});

test('envio da proposta aprovada só chega a quem passa da nota mínima e passa pelo portão', async () => {
  const s = seed();
  (s.push_tokens as any).t3 = { topics: ['eventos'], cityId: 'cabo-frio', follow: ['arraial-do-cabo'], platform: 'web', token: 't3' };
  const { db, data } = makeFakeDb(s);
  await runAuto(db as any, { trigger: 'relogio', now: NOW });
  const id = Object.keys(data.notif_queue)[0];
  data.notif_queue[id].status = 'aprovado';
  const calls: string[][] = [];
  const send: Sender = async (t) => { calls.push(t); return { responses: t.map(() => ({ success: true })) }; };
  const r = await sendQueueItem(id, 'adm', { db: db as any, now: NOW + 600000, send });
  assert.equal(r.sent, 2, 'Arraial (nota 95) e quem acompanha Arraial (nota 88); Búzios fica de fora pela cidade');
  assert.deepEqual(calls.flat().sort(), ['t1', 't3']);
  assert.equal(data.push_tokens.t2.sentToday, undefined);
  // reenviar não duplica
  data.notif_queue[id].status = 'aprovado';
  const again = await sendQueueItem(id, 'adm', { db: db as any, now: NOW + 700000, send });
  assert.equal(again.sent, 0);
});
