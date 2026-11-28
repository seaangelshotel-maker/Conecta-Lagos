import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nowInSaoPaulo, isSnapshotForToday, upcomingFilms, ratingTone, formatDayBR } from '../services/cinemaRules';
import { CINEMA_SNAPSHOT } from '../data/cinema';

test('data e hora em Brasília (UTC-3)', () => {
  const r = nowInSaoPaulo(new Date('2026-11-28T20:30:00Z'));
  assert.deepEqual(r, { day: '2026-11-28', time: '17:30' });
  assert.equal(nowInSaoPaulo(new Date('2026-11-29T01:30:00Z')).day, '2026-11-28'); // 22:30 em Brasília ainda é dia 28
});

test('retrato só vale no próprio dia', () => {
  assert.equal(isSnapshotForToday('2026-11-28', new Date('2026-11-28T15:00:00Z')), true);
  assert.equal(isSnapshotForToday('2026-11-28', new Date('2026-11-29T15:00:00Z')), false);
});

test('mostra só sessões que ainda não começaram, ordenadas pela próxima', () => {
  const up = upcomingFilms(CINEMA_SNAPSHOT.films, '19:30');
  for (const u of up) for (const s of u.sessions) for (const t of s.upcoming) assert.ok(t >= '19:30');
  assert.ok(!up.some(u => u.film.title === 'Camisas Negras')); // só 14:45
  const first = up[0].sessions.flatMap(s => s.upcoming).sort()[0];
  const last = up[up.length - 1].sessions.flatMap(s => s.upcoming).sort()[0];
  assert.ok(first <= last);
  assert.equal(upcomingFilms(CINEMA_SNAPSHOT.films, '23:59').length, 0);
});

test('classificação e formato de data', () => {
  assert.match(ratingTone('Livre'), /emerald/);
  assert.match(ratingTone('16'), /red/);
  assert.equal(formatDayBR('2026-11-28'), '28/11/2026');
});

test('sessões de cada filme em ordem de horário', () => {
  const up = upcomingFilms(CINEMA_SNAPSHOT.films, '00:00');
  for (const u of up) { const firsts = u.sessions.map(s => s.upcoming[0]); assert.deepEqual(firsts, [...firsts].sort()); }
});
