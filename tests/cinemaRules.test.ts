import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nowInSaoPaulo, filmsForToday, weekListIsFresh, upcomingFilms, ratingTone, formatDayBR } from '../services/cinemaRules';
import { CINEMA_SNAPSHOT } from '../data/cinema';

test('data e hora em Brasília (UTC-3)', () => {
  const r = nowInSaoPaulo(new Date('2026-11-28T20:30:00Z'));
  assert.deepEqual(r, { day: '2026-11-28', time: '17:30' });
  assert.equal(nowInSaoPaulo(new Date('2026-11-29T01:30:00Z')).day, '2026-11-28'); // 22:30 em Brasília ainda é dia 28
});

test('horários só para dia conferido; lista da semana vale 8 dias', () => {
  assert.ok(filmsForToday(CINEMA_SNAPSHOT.days, new Date('2026-11-28T15:00:00Z')));
  assert.equal(filmsForToday(CINEMA_SNAPSHOT.days, new Date('2026-11-29T15:00:00Z')), null);
  assert.equal(weekListIsFresh('2026-11-28T17:30:00-03:00', new Date('2026-12-03T12:00:00Z')), true);
  assert.equal(weekListIsFresh('2026-11-28T17:30:00-03:00', new Date('2026-12-08T12:00:00Z')), false);
});

test('mostra só sessões que ainda não começaram, ordenadas pela próxima', () => {
  const up = upcomingFilms(CINEMA_SNAPSHOT.days['2026-11-28'], '19:30');
  for (const u of up) for (const s of u.sessions) for (const t of s.upcoming) assert.ok(t >= '19:30');
  assert.ok(!up.some(u => u.film.title === 'Camisas Negras')); // só 14:45
  const first = up[0].sessions.flatMap(s => s.upcoming).sort()[0];
  const last = up[up.length - 1].sessions.flatMap(s => s.upcoming).sort()[0];
  assert.ok(first <= last);
  assert.equal(upcomingFilms(CINEMA_SNAPSHOT.days['2026-11-28'], '23:59').length, 0);
});

test('classificação e formato de data', () => {
  assert.match(ratingTone('Livre'), /emerald/);
  assert.match(ratingTone('16'), /red/);
  assert.equal(formatDayBR('2026-11-28'), '28/11/2026');
});

test('sessões de cada filme em ordem de horário', () => {
  const up = upcomingFilms(CINEMA_SNAPSHOT.days['2026-11-28'], '00:00');
  for (const u of up) { const firsts = u.sessions.map(s => s.upcoming[0]); assert.deepEqual(firsts, [...firsts].sort()); }
});

test('cada filme do retrato aponta para a página oficial do filme', async () => {
  const { CINEMA_SNAPSHOT, CINEMA, filmUrl } = await import('../data/cinema.ts');
  for (const f of CINEMA_SNAPSHOT.week) {
    assert.match(filmUrl(f), /^https:\/\/cinearaujo\.com\.br\/multiplex-park-lagos\/filme\/\d+\/[a-z0-9-]+$/, f.title);
  }
  assert.equal(filmUrl({}), CINEMA.officialUrl);
});

test('pôster sai do id do filme; sem path não há pôster', async () => {
  const { posterUrl } = await import('../data/cinema.ts');
  assert.equal(posterUrl({ path: '16672/os-farofeiros-3' }), 'https://static3.moviehub.com.br/fotos/filmes/poster/16672_medio.jpg');
  assert.equal(posterUrl({}), null);
});

test('todo filme do retrato tem chamada e público-alvo', async () => {
  const { CINEMA_SNAPSHOT } = await import('../data/cinema.ts');
  for (const f of CINEMA_SNAPSHOT.week) {
    assert.ok(f.hook && f.hook.length > 40, 'hook: ' + f.title);
    assert.ok(f.forWho, 'forWho: ' + f.title);
  }
});
