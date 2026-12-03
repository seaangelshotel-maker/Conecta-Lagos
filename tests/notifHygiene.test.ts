import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeFakeDb } from './helpers/fakeDb';
import { runHygiene, deviceKeyOf } from '../server/notifHealth';
import { runAuto } from '../server/notifAuto';
import { deviceKeyOf as clientKey, refFromLink } from '../services/notifOpenRules';

const NOW = Date.parse('2026-12-10T18:00:00Z');
const D = 86400000;
const sends = (n: number, cls = 'informativo') => Array.from({ length: n }, (_, i) => ({ at: new Date(NOW - (1 + i * 0.5) * D).toISOString(), kind: 'organica', cls, key: `k${i}${cls}` }));
const tok = (x: any = {}) => ({ topics: ['eventos'], platform: 'web', opensFrom: '2026-11-20T00:00:00Z', updatedAt: new Date(NOW - D).toISOString(), recent: sends(6), ...x });

test('o código do aparelho é igual no app e no servidor', async () => {
  for (const t of ['abc', 'fcm-token:APA91b-xyz_123']) assert.equal(await clientKey(t), deviceKeyOf(t));
  assert.equal(deviceKeyOf('abc').length, 16);
});

test('refFromLink: só aceita ref de aviso (n_...), de link ou de query', () => {
  assert.equal(refFromLink('/eventos/x?ref=n_abc123'), 'n_abc123');
  assert.equal(refFromLink('?ref=n_abc123&x=1'), 'n_abc123');
  assert.equal(refFromLink('/eventos/x?ref=instagram'), null);
  assert.equal(refFromLink('/eventos/x?ref=n_'), null);
  assert.equal(refFromLink('/x?ref=n_ab<script>'), null);
  assert.equal(refFromLink(undefined), null);
});

test('higiene: pausa quem recebeu 6 e não abriu; poupa quem abriu, quem não tem medição e o essencial', async () => {
  const { db, data } = makeFakeDb({
    push_tokens: {
      cansado: tok(), abriu: tok(), semMedicao: tok({ opensFrom: undefined }), soEssencial: tok({ recent: sends(6, 'essencial') }),
    },
    notif_opens: { o1: { ref: 'n_a', deviceKey: deviceKeyOf('abriu'), at: new Date(NOW - 2 * D).toISOString(), day: '2026-12-08' } },
  });
  const r = (await runHygiene(db as any, NOW))!;
  assert.equal(r.fatigued, 1);
  assert.ok(Date.parse(data.push_tokens.cansado.fatigueUntil) > NOW);
  assert.equal(data.push_tokens.abriu.fatigueUntil, undefined);
  assert.equal(data.push_tokens.semMedicao.fatigueUntil, undefined);
  assert.equal(data.push_tokens.soEssencial.fatigueUntil, undefined);
  assert.equal(data.notif_runs[`hyg_2026-12-10`].fatigued, 1);
});

test('higiene: roda uma vez por dia', async () => {
  const { db, data } = makeFakeDb({ push_tokens: { a: tok() }, notif_opens: {} });
  assert.ok(await runHygiene(db as any, NOW));
  delete data.push_tokens.a.fatigueUntil;
  assert.equal(await runHygiene(db as any, NOW + 3600000), null);
  assert.equal(data.push_tokens.a.fatigueUntil, undefined);
});

test('limpeza: remove só aparelho com renovação que parou há mais de 120 dias; preserva a conta', async () => {
  const old = new Date(NOW - 130 * D).toISOString();
  const { db, data } = makeFakeDb({
    push_tokens: { parado: tok({ updatedAt: old, recent: [] }), antigoSemRenovar: tok({ updatedAt: old, opensFrom: undefined, recent: [] }), ativo: tok({ recent: [] }) },
    notif_prefs: { u1: { uid: 'u1', freq: 'menos' } }, notif_opens: {},
  });
  const r = (await runHygiene(db as any, NOW))!;
  assert.equal(r.cleaned, 1);
  assert.equal('parado' in data.push_tokens, false);
  assert.ok('antigoSemRenovar' in data.push_tokens && 'ativo' in data.push_tokens);
  assert.equal(data.notif_prefs.u1.freq, 'menos', 'as escolhas da conta continuam guardadas');
});

test('o relógio roda a higiene; a rodada manual não; rotina desligada não mexe em nada', async () => {
  const base = (settings: any) => ({
    events: {}, coupons: {}, blog_posts: {}, opportunities: {}, settings: { notif: settings },
    push_tokens: { cansado: tok() }, notif_opens: {},
  });
  const a = makeFakeDb(base({ autoOrganic: true }));
  const r = await runAuto(a.db as any, { trigger: 'relogio', now: NOW });
  assert.equal(r.fatigued, 1);
  const m = makeFakeDb(base({ autoOrganic: true }));
  await runAuto(m.db as any, { trigger: 'manual', by: 'adm', now: NOW });
  assert.equal(m.data.push_tokens.cansado.fatigueUntil, undefined);
  const off = makeFakeDb(base({}));
  await runAuto(off.db as any, { trigger: 'relogio', now: NOW });
  assert.equal(off.data.push_tokens.cansado.fatigueUntil, undefined);
});
