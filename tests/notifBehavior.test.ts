import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeFakeDb } from './helpers/fakeDb';
import { affinityBonus, behaviorAllowed, computeAffinity, BEHAVIOR_CONSENT_VERSION, BEHAVIOR_MAX_BONUS } from '../services/notifBehavior';
import { scoreFor, Candidate } from '../services/notifCandidates';
import { withBehaviorConsent, sanitizePrefs, mergePrefs, toAccountFields, defaultPrefs } from '../services/notifPrefs';
import { enrichAffinity } from '../server/notifBehavior';
import { deviceKeyOf } from '../server/notifHealth';
import type { DeviceInfo } from '../services/notifGate';

const NOW = Date.parse('2026-12-10T18:00:00Z');
const D = 86400000;
const ok = { on: true, at: '2026-12-01T00:00:00Z', v: BEHAVIOR_CONSENT_VERSION, origin: 'tela_avisos' as const };
const cand = { id: 'c1', detector: 'materia', base: 55, cities: ['arraial-do-cabo'], tags: [], topic: 'materias', link: '/blog', title: 't' } as unknown as Candidate;
const dev = (x: Partial<DeviceInfo> = {}): DeviceInfo => ({ id: 'tokA', topics: ['materias'], cityId: 'arraial-do-cabo', ...x });

test('bônus: 0 sem abertura, escalonado, no máximo +10, nunca negativo', () => {
  assert.equal(affinityBonus(undefined), 0);
  assert.equal(affinityBonus(0), 0);
  assert.equal(affinityBonus(-3), 0);
  assert.equal(affinityBonus(1), 4);
  assert.equal(affinityBonus(3), 7);
  assert.equal(affinityBonus(50), BEHAVIOR_MAX_BONUS);
});

test('consentimento só vale ligado e na versão atual', () => {
  assert.equal(behaviorAllowed(ok), true);
  assert.equal(behaviorAllowed({ ...ok, on: false }), false);
  assert.equal(behaviorAllowed({ ...ok, v: 'comportamento-v0' }), false);
  assert.equal(behaviorAllowed(null), false);
});

test('nota: sem consentimento a afinidade é ignorada; com consentimento soma; ausência não desconta', () => {
  const base = scoreFor(cand, dev(), NOW).score;
  assert.equal(scoreFor(cand, dev({ affinity: { materia: 9 } }), NOW).score, base);
  assert.equal(scoreFor(cand, dev({ behavior: { ...ok, on: false }, affinity: { materia: 9 } }), NOW).score, base);
  const com = scoreFor(cand, dev({ behavior: ok, affinity: { materia: 9 } }), NOW);
  assert.equal(com.parts.comportamento, 10);
  assert.equal(com.score, base + 10);
  assert.equal(scoreFor(cand, dev({ behavior: ok, affinity: {} }), NOW).score, base);
  assert.equal(scoreFor(cand, dev({ behavior: ok, affinity: { novidade: 9 } }), NOW).score, base);
});

test('nota continua entre 0 e 100', () => {
  const alta = { ...cand, base: 98 } as Candidate;
  assert.equal(scoreFor(alta, dev({ behavior: ok, affinity: { materia: 9 }, profile: 'morador' as any }), NOW).score <= 100, true);
});

test('afinidade: conta só aberturas dos últimos 60 dias, por tipo, ignora aviso sem tipo e datas futuras', () => {
  const m = new Map<string, any>([['n_a', 'materia'], ['n_b', 'evento_hoje']]);
  const at = (d: number) => new Date(NOW - d * D).toISOString();
  const r = computeAffinity([{ ref: 'n_a', at: at(1) }, { ref: 'n_a', at: at(30) }, { ref: 'n_a', at: at(61) }, { ref: 'n_b', at: at(2) }, { ref: 'n_x', at: at(2) }, { ref: 'n_a', at: new Date(NOW + D).toISOString() }], m, NOW);
  assert.deepEqual(r, { materia: 2, evento_hoje: 1 });
});

test('prefs: consentimento é guardado com versão/origem, sanitizado, mesclado e vai para a conta', () => {
  const p = withBehaviorConsent(defaultPrefs(), true, 'tela_avisos', '2026-12-01T00:00:00Z');
  assert.deepEqual(p.behavior, ok);
  assert.deepEqual(sanitizePrefs({ ...p, behavior: { on: 'sim' } }).behavior, null);
  assert.deepEqual(sanitizePrefs(p).behavior, ok);
  assert.deepEqual((toAccountFields(p) as any).behavior, ok);
  const off = withBehaviorConsent(p, false, 'perfil', '2026-12-05T00:00:00Z');
  assert.equal(mergePrefs(p, off).behavior?.on, false); // o mais recente vence
  assert.equal(mergePrefs(off, p).behavior?.on, false);
  assert.equal(defaultPrefs().behavior, null);
});

test('servidor: só aparelho consentido recebe afinidade; recurso desligado não lê nada; no-click não vira penalidade', async () => {
  const { db } = makeFakeDb({
    notif_queue: { q1: { auto: { detector: 'materia' }, kind: 'organica' }, q2: { kind: 'organica' } },
    notif_opens: {
      a1: { ref: 'n_q1', deviceKey: deviceKeyOf('tokA'), at: new Date(NOW - D).toISOString() },
      a2: { ref: 'n_q1', deviceKey: deviceKeyOf('tokA'), at: new Date(NOW - 2 * D).toISOString() },
      a3: { ref: 'n_q2', deviceKey: deviceKeyOf('tokA'), at: new Date(NOW - D).toISOString() },
      b1: { ref: 'n_q1', deviceKey: deviceKeyOf('tokB'), at: new Date(NOW - D).toISOString() },
    },
  });
  const devices = [dev({ id: 'tokA', behavior: ok }), dev({ id: 'tokB' }), dev({ id: 'tokC', behavior: ok })];
  const off = await enrichAffinity(db as any, devices, false, NOW);
  assert.ok(off.every(d => !d.affinity));
  const on = await enrichAffinity(db as any, devices, true, NOW);
  assert.deepEqual(on[0].affinity, { materia: 2 });
  assert.equal(on[1].affinity, undefined);       // não consentiu
  assert.deepEqual(on[2].affinity, {});          // consentiu, nunca abriu: vazio, sem desconto
  const sem = await enrichAffinity(db as any, [dev({ id: 'tokB' })], true, NOW);
  assert.equal(sem[0].affinity, undefined);
});
