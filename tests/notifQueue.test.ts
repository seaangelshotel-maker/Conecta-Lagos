import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canTransition, validateDraft, renderPush, excludeReason, estimateAudience, afterSend, inQuiet, dayBRT, BODY_MAX, DeviceInfo } from '../services/notifQueue';
import { ADS_CONSENT_VERSION } from '../services/notifPrefs';

const CITIES = ['cabo-frio', 'arraial-do-cabo', 'buzios'];
const ok = { kind: 'organica', title: 'Evento hoje', body: 'Tem música na praça.', link: '/eventos', audience: { cities: [], topic: 'todos' } };
// 03/12/2026 15:00 em Brasília = 18:00 UTC
const NOW = Date.parse('2026-12-03T18:00:00Z');
const consent = { on: true, at: '2026-12-01T00:00:00Z', v: ADS_CONSENT_VERSION, origin: 'tela_avisos' as const };
const dev = (x: Partial<DeviceInfo> = {}): DeviceInfo => ({ id: 'd', topics: ['eventos'], ...x });

test('fila: só as transições combinadas são permitidas', () => {
  assert.ok(canTransition('rascunho', 'aguardando'));
  assert.ok(canTransition('aguardando', 'aprovado'));
  assert.ok(canTransition('aprovado', 'enviando'));
  assert.equal(canTransition('rascunho', 'enviado'), false);
  assert.equal(canTransition('aguardando', 'enviando'), false);
  assert.equal(canTransition('enviado', 'rascunho'), false);
});

test('validação: aviso normal ok; link externo, cidade inválida e texto longo são barrados', () => {
  assert.deepEqual(validateDraft(ok, CITIES), []);
  assert.ok(validateDraft({ ...ok, link: 'https://x.com' }, CITIES).length);
  assert.ok(validateDraft({ ...ok, audience: { cities: ['narnia'], topic: 'todos' } }, CITIES).length);
  assert.ok(validateDraft({ ...ok, body: 'a'.repeat(BODY_MAX + 1) }, CITIES).length);
  assert.ok(validateDraft({ ...ok, sponsor: { businessId: 'b', businessName: 'X', bonus: true } }, CITIES).length);
});

test('patrocinada: exige empresa e bonificação; o rótulo conta no limite e vai no texto enviado', () => {
  const sp = { ...ok, kind: 'patrocinada', sponsor: { businessId: 'b1', businessName: 'Barco Azul', bonus: true as const } };
  assert.deepEqual(validateDraft(sp, CITIES), []);
  assert.ok(validateDraft({ ...sp, sponsor: undefined }, CITIES).length);
  assert.ok(validateDraft({ ...sp, sponsor: { ...sp.sponsor, bonus: false } }, CITIES).length, 'sem cobrança nesta fase: só bonificação');
  assert.ok(validateDraft({ ...sp, body: 'a'.repeat(BODY_MAX - 5) }, CITIES).length);
  assert.equal(renderPush(sp as any).body, 'Tem música na praça. · Patrocinado por Barco Azul');
  assert.equal(renderPush(ok as any).body, 'Tem música na praça.');
});

test('elegibilidade: patrocinada só com consentimento atual; tema, cidade e silêncio valem', () => {
  const sp = { kind: 'patrocinada' as const, audience: { cities: [], topic: 'todos' as const } };
  assert.equal(excludeReason(sp, dev(), NOW), 'consentimento');
  assert.equal(excludeReason(sp, dev({ ads: { ...consent, v: 'ofertas-v0' } }), NOW), 'consentimento');
  assert.equal(excludeReason(sp, dev({ ads: consent }), NOW), null);
  const ev = { kind: 'organica' as const, audience: { cities: [], topic: 'eventos' as const } };
  assert.equal(excludeReason(ev, dev({ topics: ['cupons'] }), NOW), 'tema');
  const cf = { kind: 'organica' as const, audience: { cities: ['cabo-frio'], topic: 'todos' as const } };
  assert.equal(excludeReason(cf, dev(), NOW), 'cidade');
  assert.equal(excludeReason(cf, dev({ follow: ['cabo-frio'] }), NOW), null);
  assert.equal(excludeReason(cf, dev({ cityId: 'cabo-frio' }), NOW), null);
  // 03:00 em Brasília = 06:00 UTC → silêncio
  assert.equal(excludeReason(ev, dev(), Date.parse('2026-12-03T06:00:00Z')), 'silencio');
  assert.equal(excludeReason(ev, dev(), Date.parse('2026-12-03T06:00:00Z'), { ignoreQuiet: true }), null);
});

test('limites: 2 por dia por aparelho (teto absoluto); patrocinada 1 a cada 10 dias; pausa vale', () => {
  const ev = { kind: 'organica' as const, audience: { cities: [], topic: 'todos' as const } };
  assert.equal(excludeReason(ev, dev({ sentDay: dayBRT(NOW), sentToday: 2 }), NOW), 'limite_diario');
  assert.equal(excludeReason(ev, dev({ sentDay: '2026-12-02', sentToday: 2 }), NOW), null);
  const sp = { kind: 'patrocinada' as const, audience: { cities: [], topic: 'todos' as const } };
  const d9 = new Date(NOW - 9 * 86400000).toISOString(), d11 = new Date(NOW - 11 * 86400000).toISOString();
  assert.equal(excludeReason(sp, dev({ ads: consent, recent: [{ at: d9, kind: 'patrocinada' }] }), NOW), 'limite_patrocinada');
  assert.equal(excludeReason(sp, dev({ ads: consent, recent: [{ at: d11, kind: 'patrocinada' }] }), NOW), null);
  assert.equal(excludeReason(sp, dev({ ads: consent, recent: [{ at: d9, kind: 'organica' }] }), NOW), null);
  assert.equal(excludeReason(ev, dev({ pausedUntil: new Date(NOW + 1000).toISOString() }), NOW), 'pausado');
});

test('estimativa conta de verdade e diz por que excluiu; afterSend atualiza contadores', () => {
  const sp = { kind: 'patrocinada' as const, audience: { cities: [], topic: 'todos' as const } };
  const e = estimateAudience(sp, [dev({ ads: consent }), dev(), dev({ ads: consent })], NOW);
  assert.deepEqual(e, { total: 3, eligible: 2, excluded: { consentimento: 1 } });
  const a = afterSend(dev({ sentDay: dayBRT(NOW), sentToday: 1 }), { kind: 'patrocinada', cls: 'promocional', key: 'q:x' }, NOW);
  assert.equal(a.sentToday, 2);
  assert.equal(a.recent[a.recent.length - 1].kind, 'patrocinada');
  assert.equal(afterSend(dev({ sentDay: '2026-01-01', sentToday: 9 }), { kind: 'organica', cls: 'informativo', key: 'q:y' }, NOW).sentToday, 1);
  assert.equal(inQuiet({ from: 22, to: 8 }, 23), true);
  assert.equal(inQuiet({ from: 22, to: 8 }, 12), false);
});
