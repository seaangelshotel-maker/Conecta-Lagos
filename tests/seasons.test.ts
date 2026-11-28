import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seasonFor, seasonOverrideFromUrl, SEASONS } from '../services/seasons';

test('Natal vale de 28/11 a 26/12 (horário de Brasília)', () => {
  assert.equal(seasonFor(new Date('2026-11-27T15:00:00Z')), null);
  assert.equal(seasonFor(new Date('2026-11-28T15:00:00Z'))?.id, 'natal');
  assert.equal(seasonFor(new Date('2026-12-25T15:00:00Z'))?.id, 'natal');
  assert.equal(seasonFor(new Date('2026-12-26T23:00:00Z'))?.id, 'natal'); // 20h em Brasília
  assert.equal(seasonFor(new Date('2026-12-27T15:00:00Z')), null);
  assert.equal(seasonFor(new Date('2026-07-10T15:00:00Z')), null);
});

test('prévia por URL força ou desliga a temporada', () => {
  const julho = new Date('2026-07-10T15:00:00Z');
  assert.equal(seasonFor(julho, 'natal')?.id, 'natal');
  assert.equal(seasonFor(new Date('2026-12-10T15:00:00Z'), 'off'), null);
  assert.equal(seasonFor(julho, 'inexistente'), null);
  assert.equal(seasonOverrideFromUrl('?temporada=NATAL'), 'natal');
  assert.equal(seasonOverrideFromUrl(''), null);
});

test('temporadas têm datas MM-DD válidas e cores', () => {
  for (const s of SEASONS) {
    assert.match(s.from, /^\d\d-\d\d$/); assert.match(s.to, /^\d\d-\d\d$/);
    assert.ok(s.colors.length >= 2 && s.tagline.length > 10);
  }
});
