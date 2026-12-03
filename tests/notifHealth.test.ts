import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fatigueVerdict, isInactive, countedSends, FATIGUE_SENDS, FATIGUE_PAUSE_DAYS, INACTIVE_DAYS } from '../services/notifHealth';
import { gateReason, DeviceInfo, RecentSend, GateNotice } from '../services/notifGate';

const NOW = Date.parse('2026-12-10T18:00:00Z');
const D = 86400000;
const send = (daysAgo: number, cls: RecentSend['cls'] = 'informativo', i = 0): RecentSend => ({ at: new Date(NOW - daysAgo * D - i * 1000).toISOString(), kind: 'organica', cls, key: `k${daysAgo}-${i}-${cls}` });
const many = (n: number, cls: RecentSend['cls'] = 'informativo') => Array.from({ length: n }, (_, i) => send(1 + i * 0.5, cls, i));
const dev = (x: Partial<DeviceInfo> = {}): DeviceInfo => ({ id: 'd', topics: ['eventos'], opensFrom: '2026-11-20T00:00:00Z', recent: many(FATIGUE_SENDS), ...x });

test('cansaço: 6 avisos sem nenhuma abertura pausam por 7 dias', () => {
  const until = fatigueVerdict(dev(), [], NOW)!;
  assert.equal(Date.parse(until) - NOW, FATIGUE_PAUSE_DAYS * D);
});

test('uma abertura qualquer já evita a pausa (o freio é só para quem nunca abre)', () => {
  assert.equal(fatigueVerdict(dev(), [NOW - 3 * D], NOW), null);
});

test('menos de 6 envios: nada; essenciais não contam', () => {
  assert.equal(fatigueVerdict(dev({ recent: many(FATIGUE_SENDS - 1) }), [], NOW), null);
  assert.equal(fatigueVerdict(dev({ recent: many(FATIGUE_SENDS, 'essencial') }), [], NOW), null);
  assert.equal(countedSends(dev({ recent: [...many(3), ...many(4, 'essencial')] }), NOW).length, 3);
});

test('sem medição (opensFrom ausente) NUNCA há pausa: não abrir não prova nada', () => {
  assert.equal(fatigueVerdict(dev({ opensFrom: undefined }), [], NOW), null);
});

test('só conta envios depois do início da medição', () => {
  assert.equal(fatigueVerdict(dev({ opensFrom: new Date(NOW - 1 * D).toISOString() }), [], NOW), null);
});

test('já pausado: não renova a pausa; depois que acaba, a contagem recomeça do zero', () => {
  assert.equal(fatigueVerdict(dev({ fatigueUntil: new Date(NOW + 2 * D).toISOString() }), [], NOW), null);
  const ended = dev({ fatigueUntil: new Date(NOW - 1 * D).toISOString() });
  assert.equal(fatigueVerdict(ended, [], NOW), null, 'os envios de antes da pausa não contam de novo');
  const again = dev({ fatigueUntil: new Date(NOW - 12 * 3600000).toISOString(), recent: [...many(FATIGUE_SENDS).map(r => ({ ...r, at: new Date(NOW - 20 * D).toISOString() })), ...Array.from({ length: FATIGUE_SENDS }, (_, i) => send(0.2, 'informativo', i))] });
  assert.ok(fatigueVerdict(again, [], NOW), 'se, depois da pausa, recebeu 6 de novo sem abrir, pausa outra vez');
});

test('o portão: pausa por cansaço barra informativo e promocional, mas NÃO o essencial', () => {
  const d = dev({ fatigueUntil: new Date(NOW + D).toISOString(), recent: [] });
  const n = (cls: GateNotice['cls']): GateNotice => ({ cls, kind: cls === 'essencial' ? 'lembrete' : cls === 'promocional' ? 'patrocinada' : 'organica', key: `x-${cls}`, topic: 'eventos', ...(cls === 'promocional' ? { needsAdsConsent: true } : {}) });
  assert.equal(gateReason(n('informativo'), d, NOW), 'fadiga');
  assert.equal(gateReason(n('promocional'), { ...d, ads: { on: true, at: '2026-12-01T00:00:00Z', v: 'ofertas-v1', origin: 'perfil' } }, NOW), 'fadiga');
  assert.equal(gateReason({ ...n('essencial'), topic: undefined }, d, NOW), null);
});

test('limpeza: só sai quem tem renovação ao abrir e passou de 120 dias parado', () => {
  const old = new Date(NOW - (INACTIVE_DAYS + 1) * D).toISOString();
  assert.equal(isInactive({ opensFrom: '2026-06-01T00:00:00Z', updatedAt: old }, NOW), true);
  assert.equal(isInactive({ opensFrom: '2026-06-01T00:00:00Z', updatedAt: new Date(NOW - 30 * D).toISOString() }, NOW), false);
  assert.equal(isInactive({ updatedAt: old }, NOW), false, 'registro antigo sem renovação é preservado (pode ser pessoa ativa de versão anterior)');
  assert.equal(isInactive({ opensFrom: '2026-06-01T00:00:00Z' }, NOW), false);
});
