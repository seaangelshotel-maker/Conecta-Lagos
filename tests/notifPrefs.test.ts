import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultPrefs, sanitizePrefs, withAdsConsent, adsAllowed, mergePrefs, planSync, toDeviceFields, ADS_CONSENT_VERSION,
} from '../services/notifPrefs';

test('padrão: sem cidade, sem consentimento de ofertas, silêncio 22h–8h', () => {
  const p = defaultPrefs('2026-12-03T10:00:00Z');
  assert.equal(p.cityId, null);
  assert.equal(p.ads, null);
  assert.equal(adsAllowed(p), false);
  assert.deepEqual(p.quiet, { from: 22, to: 8 });
});

test('sanitizePrefs descarta lixo, cidades inválidas e duplicadas', () => {
  const p = sanitizePrefs({ cityId: 'narnia', follow: ['cabo-frio', 'cabo-frio', 'x', 'buzios'], interests: ['eventos', 5, ''], quiet: { from: 30, to: 7 }, freq: 'xx', ads: { on: 'sim' } });
  assert.equal(p.cityId, null);
  assert.deepEqual(p.follow, ['cabo-frio', 'buzios']);
  assert.deepEqual(p.interests, ['eventos']);
  assert.deepEqual(p.quiet, { from: 22, to: 7 });
  assert.equal(p.freq, 'normal');
  assert.equal(p.ads, null);
  assert.deepEqual(sanitizePrefs(null).follow, []);
});

test('consentimento grava versão, data e origem; versão antiga não vale', () => {
  const p = withAdsConsent(defaultPrefs(), true, 'tela_avisos', '2026-12-03T10:00:00Z');
  assert.deepEqual(p.ads, { on: true, at: '2026-12-03T10:00:00Z', v: ADS_CONSENT_VERSION, origin: 'tela_avisos' });
  assert.equal(adsAllowed(p), true);
  assert.equal(adsAllowed({ ...p, ads: { ...p.ads!, v: 'ofertas-v0' } }), false);
  assert.equal(adsAllowed(withAdsConsent(p, false, 'perfil')), false);
});

test('merge: vale o mais recente; consentimento mais recente vence; empate = não', () => {
  const acc = { ...withAdsConsent(defaultPrefs('2026-12-01T00:00:00Z'), true, 'cadastro', '2026-12-01T00:00:00Z'), cityId: 'cabo-frio' };
  const dev = { ...withAdsConsent(defaultPrefs('2026-12-02T00:00:00Z'), false, 'tela_avisos', '2026-12-02T00:00:00Z'), cityId: 'buzios' };
  const m = mergePrefs(acc, dev);
  assert.equal(m.cityId, 'buzios');
  assert.equal(m.ads?.on, false);
  const tieA = withAdsConsent(defaultPrefs(), true, 'cadastro', '2026-12-05T00:00:00Z');
  const tieD = withAdsConsent(defaultPrefs(), false, 'tela_avisos', '2026-12-05T00:00:00Z');
  assert.equal(mergePrefs(tieA, tieD).ads?.on, false);
  assert.equal(mergePrefs(tieD, tieA).ads?.on, false);
  assert.equal(mergePrefs(null, null).ads, null);
  assert.equal(mergePrefs(acc, null), acc);
});

test('toDeviceFields só devolve campos permitidos e omite ads quando não há', () => {
  const keys = Object.keys(toDeviceFields(defaultPrefs())).sort();
  assert.deepEqual(keys, ['cityId', 'dest', 'follow', 'freq', 'interests', 'profile', 'quiet']);
  assert.ok(!('topics' in toDeviceFields(defaultPrefs())), 'sem escolha de categorias, não mexe nos temas do aparelho');
  assert.ok('ads' in toDeviceFields(withAdsConsent(defaultPrefs(), true, 'perfil')));
});

test('perfil e destinos: dest só vale para "planejando"; perfil inválido vira null', () => {
  const a = sanitizePrefs({ profile: 'planejando', dest: ['arraial-do-cabo', 'buzios', 'xx'] });
  assert.equal(a.profile, 'planejando');
  assert.ok(a.dest.length >= 1 && !a.dest.includes('xx'));
  const b = sanitizePrefs({ profile: 'morador', dest: ['arraial-do-cabo'] });
  assert.deepEqual(b.dest, []);
  assert.equal(sanitizePrefs({ profile: 'qualquer' }).profile, null);
});

test('categorias: só ids conhecidos; ausente = null (não mexe no aparelho)', () => {
  assert.deepEqual(sanitizePrefs({ topics: ['cupons', 'lixo', 'cupons'] }).topics, ['cupons']);
  assert.equal(sanitizePrefs({}).topics, null);
});

test('silêncio com início = fim volta ao padrão', () => {
  const q = sanitizePrefs({ quiet: { from: 9, to: 9 } }).quiet;
  assert.deepEqual(q, { from: 22, to: 8 });
});


test('planSync: aparelho novo recebe a conta; conta vazia recebe o aparelho; iguais não gravam', () => {
  const acc = sanitizePrefs({ profile: 'morador', cityId: 'arraial-do-cabo', updatedAt: '2026-12-01T10:00:00Z' });
  const p1 = planSync(acc, null);
  assert.equal(p1.merged.cityId, 'arraial-do-cabo');
  assert.equal(p1.writeLocal, true);
  assert.equal(p1.writeAccount, false);
  const dev = sanitizePrefs({ profile: 'visitante', updatedAt: '2026-12-02T10:00:00Z' });
  const p2 = planSync(null, dev);
  assert.equal(p2.writeAccount, true);
  assert.equal(p2.writeLocal, false);
  const p3 = planSync(dev, dev);
  assert.equal(p3.writeAccount, false);
  assert.equal(p3.writeLocal, false);
  assert.equal(planSync(null, null).writeAccount, false);
});

test('planSync: o mais recente vence e os dois lados convergem', () => {
  const acc = sanitizePrefs({ profile: 'morador', updatedAt: '2026-12-01T10:00:00Z' });
  const dev = sanitizePrefs({ profile: 'visitante', updatedAt: '2026-12-02T10:00:00Z' });
  const p = planSync(acc, dev);
  assert.equal(p.merged.profile, 'visitante');
  assert.equal(p.writeAccount, true);
  assert.equal(p.writeLocal, false);
});
