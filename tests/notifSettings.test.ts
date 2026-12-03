import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeFakeDb } from './helpers/fakeDb';
import { sanitizeSettings, switchBlock } from '../services/notifSettings';
import { deliver, loadDevices, Sender } from '../server/notifDeliver';
import { sendQueueItem, QueueError } from '../server/notifQueue';
import { runReminders } from '../server/reminders';
import { ADS_CONSENT_VERSION } from '../services/notifPrefs';

const NOW = Date.parse('2026-12-03T18:00:00Z');
const consent = { on: true, at: '2026-12-01T00:00:00Z', v: ADS_CONSENT_VERSION, origin: 'tela_avisos' };
const tok = (x: any = {}) => ({ topics: ['eventos', 'lembretes', 'todos'], ads: consent, ...x });
const ok: Sender = async (t) => ({ responses: t.map(() => ({ success: true })) });
const item = (kind: string, x: any = {}) => ({ kind, status: 'aprovado', ref: 'n_q', title: 'Aviso de teste', body: 'Texto.', link: '/eventos/abc', audience: { cities: [], topic: kind === 'patrocinada' ? 'todos' : 'eventos' },
  ...(kind === 'patrocinada' ? { sponsor: { businessId: 'b', businessName: 'Barco Azul', bonus: true } } : {}), createdBy: 'a', createdAt: '2026-12-03T10:00:00Z', ...x });

test('interruptores: documento ausente = ligado; só false desliga; Ads desligado não toca no orgânico', () => {
  assert.deepEqual(sanitizeSettings(undefined), { enabled: true, adsEnabled: true, autoOrganic: false, behavior: false, autoModes: {} });
  assert.deepEqual(sanitizeSettings({ enabled: 'x', autoOrganic: 'sim' }), { enabled: true, adsEnabled: true, autoOrganic: false, behavior: false, autoModes: {} });
  assert.deepEqual(sanitizeSettings({ autoModes: { materia: 'automatico', ajuda: 'sim', xx: 'automatico' } }).autoModes, { materia: 'automatico' });
  assert.equal(sanitizeSettings({ autoOrganic: true }).autoOrganic, true);
  assert.equal(switchBlock(sanitizeSettings({ enabled: false }), 'essencial'), 'geral_desligado');
  assert.equal(switchBlock(sanitizeSettings({ adsEnabled: false }), 'promocional'), 'ads_desligado');
  for (const c of ['essencial', 'informativo'] as const) assert.equal(switchBlock(sanitizeSettings({ adsEnabled: false }), c), null);
});

test('Ads desligado: campanha patrocinada é recusada, item continua aprovado; orgânico segue enviando', async () => {
  const { db, data } = makeFakeDb({ settings: { notif: { adsEnabled: false } }, push_tokens: { t0: tok(), t1: tok() }, notif_queue: { ads1: item('patrocinada'), org1: item('organica') } });
  await assert.rejects(sendQueueItem('ads1', 'adm', { db, now: NOW, send: ok }), (e: any) => e instanceof QueueError && e.status === 409 && /Ads está desligado/.test(e.message));
  assert.equal(data.notif_queue.ads1.status, 'aprovado');
  const r = await sendQueueItem('org1', 'adm', { db, now: NOW, send: ok });
  assert.equal(r.sent, 2);
});

test('interruptor geral desligado: nada sai (fila, entrega direta e lembretes); religar volta ao normal', async () => {
  const { db, data } = makeFakeDb({
    settings: { notif: { enabled: false } }, push_tokens: { t0: tok({ uid: 'u1' }) }, notif_queue: { org1: item('organica') },
    event_reminders: { r1: { uid: 'u1', eventId: 'abc', title: 'Show', date: '2026-12-03' } }, redemptions: {}, inbox_user: {},
  });
  await assert.rejects(sendQueueItem('org1', 'adm', { db, now: NOW, send: ok }), (e: any) => e.status === 409 && /desligados/.test(e.message));
  const d = await deliver(db, { cls: 'essencial', kind: 'lembrete', key: 'k' }, { title: 'T', body: 'B', link: '/' }, await loadDevices(db), NOW, ok);
  assert.deepEqual([d.sent, d.blocked], [0, 'geral_desligado']);
  const rem = await runReminders(db, NOW, ok);
  assert.equal(rem.pushed, 0);
  assert.equal(rem.inboxed, 1, 'a cópia no sininho não é push e continua');
  data.settings.notif.enabled = true;
  const r = await sendQueueItem('org1', 'adm', { db, now: NOW + 1000, send: ok });
  assert.equal(r.sent, 1);
});

test('Ads respeita os mesmos limites: patrocinada não passa do teto do dia nem do intervalo de 10 dias', async () => {
  const two = [0, 1].map(i => ({ at: new Date(NOW - (i + 1) * 3600000).toISOString(), kind: 'lembrete', cls: 'essencial', key: 'k' + i }));
  const recentPromo = [{ at: new Date(NOW - 5 * 86400000).toISOString(), kind: 'patrocinada', cls: 'promocional', key: 'old' }];
  const { db } = makeFakeDb({ push_tokens: { cheio: tok({ recent: two, sentDay: '2026-12-03', sentToday: 2 }), recente: tok({ recent: recentPromo }), livre: tok() }, notif_queue: { ads1: item('patrocinada') } });
  const r = await sendQueueItem('ads1', 'adm', { db, now: NOW, send: ok });
  assert.equal(r.sent, 1);
  assert.deepEqual([r.excluded.limite_diario, r.excluded.limite_patrocinada], [1, 1]);
});
