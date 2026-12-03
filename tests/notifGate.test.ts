import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  gateReason, selectTargets, afterSend, undoSend, mergeAccountHistory, subjectFromLink, titleSig, similarSig, DAILY_MAX, GateNotice, DeviceInfo, RecentSend,
} from '../services/notifGate';
import { ADS_CONSENT_VERSION } from '../services/notifPrefs';

// 03/12/2026 15:00 em Brasília = 18:00 UTC
const NOW = Date.parse('2026-12-03T18:00:00Z');
const H = 3600000;
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const consent = { on: true, at: '2026-12-01T00:00:00Z', v: ADS_CONSENT_VERSION, origin: 'tela_avisos' as const };
const dev = (x: Partial<DeviceInfo> = {}): DeviceInfo => ({ id: 'd', topics: ['eventos', 'lembretes'], ...x });
const info = (key = 'n1', x: Partial<GateNotice> = {}): GateNotice => ({ cls: 'informativo', kind: 'organica', key, ...x });
const ess = (key = 'e1', x: Partial<GateNotice> = {}): GateNotice => ({ cls: 'essencial', kind: 'lembrete', key, ...x });
const promo = (key = 'p1'): GateNotice => ({ cls: 'promocional', kind: 'patrocinada', key, needsAdsConsent: true });
const r = (cls: RecentSend['cls'], msAgo: number, extra: Partial<RecentSend> = {}): RecentSend => ({ at: ago(msAgo), kind: cls === 'promocional' ? 'patrocinada' : cls === 'essencial' ? 'lembrete' : 'organica', cls, key: `k${msAgo}${cls}`, ...extra });

test('teto ABSOLUTO: duas essenciais no dia e nada mais passa, nem outra essencial', () => {
  assert.equal(DAILY_MAX, 2);
  const d = dev({ recent: [r('essencial', 2 * H), r('essencial', 1 * H)] });
  assert.equal(gateReason(ess('e9'), d, NOW), 'limite_diario');
  assert.equal(gateReason(info('i9'), d, NOW), 'limite_diario');
  assert.equal(gateReason(promo('p9'), dev({ ...d, ads: consent }), NOW), 'limite_diario');
  // uma essencial + um informativo também fecha o dia
  assert.equal(gateReason(ess('e9'), dev({ recent: [r('essencial', 2 * H), r('informativo', 1 * H)] }), NOW), 'limite_diario');
  // ontem não conta
  assert.equal(gateReason(ess('e9'), dev({ recent: [r('essencial', 20 * H), r('essencial', 19 * H)] }), NOW), null);
});

test('contador antigo (sentToday) também vale para aparelhos sem histórico detalhado', () => {
  assert.equal(gateReason(ess(), dev({ sentDay: '2026-12-03', sentToday: 2 }), NOW), 'limite_diario');
});

test('informativo: 1 por dia, 4 por semana (2 com "menos avisos"); essencial fica fora dessa cota', () => {
  assert.equal(gateReason(info('a'), dev({ recent: [r('informativo', 2 * H)] }), NOW), 'limite_informativo');
  assert.equal(gateReason(ess('a'), dev({ recent: [r('informativo', 2 * H)] }), NOW), null, 'essencial passa mesmo com informativo hoje (1 vaga do teto)');
  const week = [1, 2, 3, 4].map(d => r('informativo', d * 24 * H + 5 * H));
  assert.equal(gateReason(info('a'), dev({ recent: week }), NOW), 'limite_semanal');
  assert.equal(gateReason(info('a'), dev({ recent: week.slice(0, 3) }), NOW), null);
  const two = [1, 2].map(d => r('informativo', d * 24 * H + 5 * H));
  assert.equal(gateReason(info('a'), dev({ recent: two, freq: 'menos' }), NOW), 'limite_semanal');
  assert.equal(gateReason(info('a'), dev({ recent: two }), NOW), null);
  // essenciais não consomem a cota semanal de informativos
  const ess5 = [1, 2, 3, 4, 5].map(d => r('essencial', d * 24 * H + 5 * H));
  assert.equal(gateReason(info('a'), dev({ recent: ess5 }), NOW), null);
});

test('promocional: 1 a cada 10 dias, nunca no dia de um informativo (nem o contrário); essencial não impede', () => {
  const d = (recent: RecentSend[]) => dev({ ads: consent, recent });
  assert.equal(gateReason(promo(), d([r('promocional', 9 * 24 * H)]), NOW), 'limite_patrocinada');
  assert.equal(gateReason(promo(), d([r('promocional', 11 * 24 * H)]), NOW), null);
  assert.equal(gateReason(promo(), d([r('informativo', 2 * H)]), NOW), 'promocional_no_dia');
  assert.equal(gateReason(info('a'), d([r('promocional', 2 * H)]), NOW), 'promocional_no_dia');
  assert.equal(gateReason(promo(), d([r('essencial', 2 * H)]), NOW), null);
  assert.equal(gateReason(promo(), dev(), NOW), 'consentimento');
});

test('mesmo assunto não repete em 7 dias (menos para essencial); lista e home não contam como assunto', () => {
  const subj = '/eventos/abc';
  assert.equal(subjectFromLink('/eventos/abc?ref=n_1'), subj);
  assert.equal(subjectFromLink('/eventos'), undefined);
  assert.equal(subjectFromLink('/'), undefined);
  const d = dev({ recent: [r('informativo', 3 * 24 * H, { subject: subj })] });
  assert.equal(gateReason(info('x', { subject: subj }), d, NOW), 'assunto_repetido');
  assert.equal(gateReason(info('x', { subject: '/eventos/outro' }), d, NOW), null);
  assert.equal(gateReason(ess('x', { subject: subj }), d, NOW), null);
  assert.equal(gateReason(info('x', { subject: subj }), dev({ recent: [r('informativo', 8 * 24 * H, { subject: subj })] }), NOW), null);
});

test('silêncio vale para TODAS as classes; consentimento, tema, cidade e pausa continuam valendo', () => {
  const night = Date.parse('2026-12-03T06:00:00Z'); // 03:00 BRT
  for (const n of [info(), ess()]) {
    assert.equal(gateReason(n, dev(), night), 'silencio');
    assert.equal(gateReason(n, dev(), night, { ignoreQuiet: true }), null);
  }
  assert.equal(gateReason(info('a', { topic: 'cupons' }), dev(), NOW), 'tema');
  assert.equal(gateReason(info('a', { cities: ['cabo-frio'] }), dev(), NOW), 'cidade');
  assert.equal(gateReason(info('a', { cities: ['cabo-frio'] }), dev({ follow: ['cabo-frio'] }), NOW), null);
  assert.equal(gateReason(info(), dev({ pausedUntil: new Date(NOW + 1000).toISOString() }), NOW), 'pausado');
});

test('o mesmo aviso nunca vai duas vezes ao mesmo aparelho (chave)', () => {
  const sent = afterSend(dev(), { kind: 'lembrete', cls: 'essencial', key: 'lembrete:evento:u1:2026-12-03' }, NOW - H);
  const d = dev({ ...sent });
  assert.equal(gateReason(ess('lembrete:evento:u1:2026-12-03'), d, NOW), 'ja_enviado');
  assert.equal(gateReason(ess('lembrete:evento:u1:2026-12-04'), d, NOW), null);
});

test('afterSend/undoSend: reserva conta no dia; devolver tira o registro e a vaga', () => {
  const a = afterSend(dev({ sentDay: '2026-12-03', sentToday: 1 }), { kind: 'organica', cls: 'informativo', key: 'k1', subject: '/blog/x' }, NOW);
  assert.equal(a.sentToday, 2);
  assert.equal(a.recent[a.recent.length - 1].subject, '/blog/x');
  const back = undoSend(dev({ ...a }), 'k1');
  assert.equal(back.sentToday, 1);
  assert.equal(back.recent.length, 0);
  // histórico curto: guarda só os últimos
  let d = dev();
  for (let i = 0; i < 30; i++) d = dev({ ...d, ...afterSend(d, { kind: 'organica', cls: 'informativo', key: `k${i}` }, NOW - (30 - i) * 60000) });
  assert.ok((d.recent || []).length <= 16);
});

test('conta com vários aparelhos tem UMA cota; aparelho sem conta fica como está', () => {
  const a = dev({ id: 'a', uid: 'u1', recent: [r('informativo', 2 * H)] });
  const b = dev({ id: 'b', uid: 'u1' });
  const c = dev({ id: 'c' });
  const merged = mergeAccountHistory([a, b, c]);
  assert.equal(merged[1].recent!.length, 1);
  assert.equal(merged[2].recent, undefined);
  const sel = selectTargets(info('z'), [a, b, c], NOW);
  assert.deepEqual(sel.targets.map(t => t.id), ['c']);
  assert.deepEqual(sel.excluded, { limite_informativo: 2 });
});

test('aviso reescrito quase igual a um recente é barrado; título diferente ou essencial passa', () => {
  const sig = titleSig('Hoje tem show de samba na Praça da Cidade');
  const d = dev({ recent: [r('informativo', 24 * H, { sig })] });
  assert.equal(gateReason(info('x', { title: 'Hoje tem show de samba na praça da cidade!' }), d, NOW), 'muito_parecido');
  assert.equal(gateReason(info('x', { title: 'Hoje: show de samba na Praça da Cidade' }), d, NOW), 'muito_parecido');
  assert.equal(gateReason(info('x', { title: 'Cupom de 20% vence amanhã no Quiosque' }), d, NOW), null);
  assert.equal(gateReason(ess('x', { title: 'Hoje tem show de samba na praça da cidade' }), d, NOW), null);
  // passou de 3 dias, volta a valer
  assert.equal(gateReason(info('x', { title: 'Hoje tem show de samba na praça da cidade' }), dev({ recent: [r('informativo', 4 * 24 * H, { sig })] }), NOW), null);
  // título curto demais não gera falso positivo
  assert.equal(similarSig(titleSig('Evento hoje'), titleSig('Evento hoje')), false);
});

test('cidades: planejando é alcançado pelos DESTINOS (não pela cidade onde mora); morador, pela sua cidade', () => {
  const n = info('c1', { cities: ['buzios'] });
  assert.equal(gateReason(n, dev({ profile: 'planejando', cityId: 'cabo-frio', dest: ['buzios'] }), NOW), null);
  assert.notEqual(gateReason(n, dev({ profile: 'planejando', cityId: 'buzios', dest: ['arraial-do-cabo'] }), NOW), null);
  assert.equal(gateReason(n, dev({ profile: 'morador', cityId: 'buzios', dest: [] }), NOW), null);
  // quem já tinha só cityId (sem perfil) continua sendo alcançado como antes
  assert.equal(gateReason(n, dev({ cityId: 'buzios' }), NOW), null);
});
