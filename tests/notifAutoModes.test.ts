import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeFakeDb } from './helpers/fakeDb';
import { runAuto } from '../server/notifAuto';
import { approvedAndSent, canGoAutomatic, effectiveMode, AUTO_MIN_SENT } from '../services/notifAutoModes';
import type { Sender } from '../server/notifDeliver';

const NOW = Date.parse('2026-12-04T18:00:00Z'); // sexta 15h BRT
const hist = (n: number, detector = 'evento_hoje', by = 'adm') => Object.fromEntries(Array.from({ length: n }, (_, i) => [`old${detector}${i}`, {
  kind: 'organica', status: 'enviado', title: 'x', body: 'y', link: '/eventos/z', audience: { cities: [], topic: 'eventos' }, createdBy: 'automacao',
  approval: { by }, result: { sent: 5, failed: 0, removed: 0, eligible: 5, at: '2026-11-20T12:00:00Z' }, auto: { detector, candidateId: `old${i}`, base: 80, tags: [], cities: [], score: 90, reach: 5, runId: 'r', expiresAt: 1 },
}]));
const seed = (settings: any, queue: any = {}) => ({
  events: { e1: { title: 'Show na praia', category: 'musica', startDate: '2026-12-04', cityId: 'arraial-do-cabo', status: 'published', source: 'admin' } },
  coupons: {}, blog_posts: { p1: { title: 'Matéria nova', date: '2026-12-04', status: 'published', category: 'Dicas', excerpt: 'x' } }, opportunities: {},
  push_tokens: {
    t1: { topics: ['eventos'], cityId: 'arraial-do-cabo', platform: 'web', token: 't1' },
    t2: { topics: ['materias'], cityId: 'cabo-frio', platform: 'web', token: 't2', profile: 'morador', interests: ['dicas'] },
  },
  settings: { notif: settings }, notif_queue: queue,
});
const sender = () => { const calls: string[][] = []; const send: Sender = async (t) => { calls.push(t); return { responses: t.map(() => ({ success: true })) }; }; return { calls, send }; };

test('regra do histórico: só conta o que o admin aprovou e saiu; aprovação da própria automação não conta', () => {
  const items = [...Object.values(hist(2)), ...Object.values(hist(5, 'evento_hoje', 'automacao')), ...Object.values(hist(4, 'materia'))] as any[];
  assert.equal(approvedAndSent(items, 'evento_hoje'), 2);
  assert.equal(canGoAutomatic(items, 'evento_hoje'), false);
  assert.equal(canGoAutomatic(items, 'materia'), true);
  assert.equal(AUTO_MIN_SENT, 3);
  const s = { autoOrganic: true, autoModes: { evento_hoje: 'automatico' as const, materia: 'automatico' as const } };
  assert.equal(effectiveMode(s, items, 'evento_hoje'), 'revisar');
  assert.equal(effectiveMode(s, items, 'materia'), 'automatico');
  assert.equal(effectiveMode({ ...s, autoOrganic: false }, items, 'materia'), 'revisar');
});

test('padrão: nenhum tipo é automático; o relógio só propõe e NADA é enviado', async () => {
  const { db, data } = makeFakeDb(seed({ autoOrganic: true }, hist(5)));
  const { calls, send } = sender();
  const r = await runAuto(db as any, { trigger: 'relogio', now: NOW, send });
  assert.equal(r.proposed, 2);
  assert.equal(r.autoSent, 0);
  assert.equal(calls.length, 0);
  assert.equal(data.push_tokens.t1.sentToday, undefined);
  assert.equal(Object.values<any>(data.notif_queue).filter(i => i.createdBy === 'automacao' && i.status === 'aguardando').length, 2);
});

test('tipo pedido como automático SEM histórico suficiente: continua revisar e o log avisa', async () => {
  const { db, data } = makeFakeDb(seed({ autoOrganic: true, autoModes: { evento_hoje: 'automatico' } }, hist(2)));
  const { calls, send } = sender();
  const r = await runAuto(db as any, { trigger: 'relogio', now: NOW, send });
  assert.equal(r.autoBlocked, 1);
  assert.equal(r.autoSent, 0);
  assert.equal(calls.length, 0);
  const pend = Object.values<any>(data.notif_queue).find(i => i.auto?.detector === 'evento_hoje' && i.status === 'aguardando');
  assert.ok(pend, 'a proposta ficou aguardando aprovação');
});

test('tipo liberado com histórico: o relógio aprova e envia só aquele tipo; os outros seguem em revisar', async () => {
  const { db, data } = makeFakeDb(seed({ autoOrganic: true, autoModes: { evento_hoje: 'automatico' } }, hist(AUTO_MIN_SENT)));
  const { calls, send } = sender();
  const r = await runAuto(db as any, { trigger: 'relogio', now: NOW, send });
  assert.equal(r.autoSent, 1);
  assert.deepEqual(calls.flat(), ['t1']);
  const items = Object.values<any>(data.notif_queue);
  const ev = items.find(i => i.auto?.candidateId?.startsWith('org:evento_hoje'))!;
  assert.equal(ev.status, 'enviado');
  assert.equal(ev.approval.by, 'automacao');
  assert.equal(ev.result.sent, 1);
  const post = items.find(i => i.auto?.candidateId?.startsWith('org:materia'));
  assert.equal(post?.status, 'aguardando', 'matéria continua dependendo de aprovação');
  assert.equal(data.push_tokens.t1.sentToday, 1);
  assert.equal(data.push_tokens.t2.sentToday, undefined, 'quem só tem matérias não recebeu nada');
  // não duplica ao rodar de novo
  const again = await runAuto(db as any, { trigger: 'relogio', now: NOW + 600000, send });
  assert.equal(again.autoSent, 0);
  assert.equal(calls.length, 1);
});

test('rodada MANUAL nunca envia, mesmo com tipo liberado', async () => {
  const { db } = makeFakeDb(seed({ autoOrganic: true, autoModes: { evento_hoje: 'automatico' } }, hist(AUTO_MIN_SENT)));
  const { calls, send } = sender();
  const r = await runAuto(db as any, { trigger: 'manual', by: 'adm', now: NOW, send });
  assert.equal(r.autoSent, 0);
  assert.equal(calls.length, 0);
});

test('rotina desligada: tipo liberado não envia (o relógio nem trabalha)', async () => {
  const { db } = makeFakeDb(seed({ autoOrganic: false, autoModes: { evento_hoje: 'automatico' } }, hist(AUTO_MIN_SENT)));
  const { calls, send } = sender();
  const r = await runAuto(db as any, { trigger: 'relogio', now: NOW, send });
  assert.equal(r.reason, 'rotina_desligada');
  assert.equal(calls.length, 0);
});

test('o portão continua mandando: aparelho que já recebeu o informativo do dia não recebe o automático', async () => {
  const s = seed({ autoOrganic: true, autoModes: { evento_hoje: 'automatico' } }, hist(AUTO_MIN_SENT));
  (s.push_tokens.t1 as any).recent = [{ at: new Date(NOW - 3600000).toISOString(), kind: 'organica', cls: 'informativo', key: 'k-antigo' }];
  (s.push_tokens.t1 as any).sentDay = '2026-12-04'; (s.push_tokens.t1 as any).sentToday = 1;
  const { db } = makeFakeDb(s);
  const { calls, send } = sender();
  const r = await runAuto(db as any, { trigger: 'relogio', now: NOW, send });
  assert.equal(calls.length, 0);
  assert.equal(r.autoSent, 0);
});

test('Ads desligado não impede o automático orgânico; geral desligado impede tudo', async () => {
  const a = makeFakeDb(seed({ autoOrganic: true, adsEnabled: false, autoModes: { evento_hoje: 'automatico' } }, hist(AUTO_MIN_SENT)));
  const sa = sender();
  assert.equal((await runAuto(a.db as any, { trigger: 'relogio', now: NOW, send: sa.send })).autoSent, 1);
  const g = makeFakeDb(seed({ autoOrganic: true, enabled: false, autoModes: { evento_hoje: 'automatico' } }, hist(AUTO_MIN_SENT)));
  const sg = sender();
  const r = await runAuto(g.db as any, { trigger: 'relogio', now: NOW, send: sg.send });
  assert.equal(r.reason, 'geral_desligado');
  assert.equal(sg.calls.length, 0);
});
