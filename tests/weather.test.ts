import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyWeather, suggestionsFor } from '../services/weather';

test('classifica o tempo pelo código WMO e pela chuva', () => {
  assert.equal(classifyWeather(0), 'sol');
  assert.equal(classifyWeather(1), 'sol');
  assert.equal(classifyWeather(3), 'nublado');
  assert.equal(classifyWeather(61), 'chuva');
  assert.equal(classifyWeather(81), 'chuva');
  assert.equal(classifyWeather(95), 'chuva');
  assert.equal(classifyWeather(0, 1.2), 'chuva');
});

test('chuva sugere plano B (cinema); sol sugere praia e passeio', () => {
  assert.ok(suggestionsFor('chuva').items.some(i => i.page === 'cinema'));
  assert.ok(suggestionsFor('sol').items.some(i => i.page === 'tours'));
  assert.ok(suggestionsFor('sol').items.every(i => i.label && i.page));
});

test('lê umidade, nuvens e chance de chuva: noite úmida e garoa não são "dia de sol"', () => {
  assert.equal(classifyWeather(0, 0, { cloud: 20, humidity: 60 }), 'sol');
  assert.equal(classifyWeather(1, 0, { cloud: 85, humidity: 80 }), 'nublado');
  assert.equal(classifyWeather(1, 0, { cloud: 50, humidity: 93 }), 'nublado');
  assert.equal(classifyWeather(3, 0, { cloud: 95, humidity: 95 }), 'chuva');
  assert.equal(classifyWeather(2, 0, { cloud: 80, rainProb: 70 }), 'chuva');
  assert.equal(classifyWeather(0, 0.1), 'chuva');
});

test('à noite a frase e as sugestões mudam (sem praia nem mapa)', () => {
  const n = suggestionsFor('sol', true);
  assert.equal(n.title, 'Noite de céu limpo');
  assert.ok(!n.items.some(i => i.page === 'map' || i.params?.q === 'praia'));
  assert.equal(suggestionsFor('nublado', true, 90).title, 'Noite úmida');
  assert.equal(suggestionsFor('chuva', true).items[0].page, 'cinema');
});

test('noite úmida com céu quase limpo (24°, 84% de umidade) não vira "céu limpo"', () => {
  const k = classifyWeather(1, 0, { cloud: 39, humidity: 84, rainProb: 8, night: true });
  assert.equal(k, 'nublado');
  assert.equal(suggestionsFor(k, true, 84).title, 'Noite úmida');
  assert.equal(classifyWeather(0, 0, { cloud: 10, humidity: 60, night: true }), 'sol');
});

import { availabilityFrom } from '../services/weather';

test('plano do momento: some o que está vazio, conta o que existe e põe evento de hoje na frente', () => {
  const sol = suggestionsFor('sol', false, 50, { praias: 26, trilhas: 0 });
  assert.deepEqual(sol.items.map(i => i.page + (i.params?.q || '')), ['discoverpraia', 'tours', 'map']);
  assert.equal(sol.items[0].label, 'Praias (26)');
  const noite = suggestionsFor('nublado', true, 85, { events: 2, cinema: null, restaurantes: 36 });
  assert.equal(noite.items[0].label, '2 eventos hoje');
  assert.ok(noite.items.some(i => i.page === 'cinema' && i.label === 'Cinema'));
  const semEvento = suggestionsFor('chuva', false, 70, { events: 0, cinema: 3 });
  assert.ok(!semEvento.items.some(i => i.page === 'events'));
  assert.equal(semEvento.items[0].label, 'Cinema (3 filmes)');
  assert.ok(suggestionsFor('sol', false, 50, { praias: 0, trilhas: 0 }).items.length >= 2);
});

test('availabilityFrom conta eventos de hoje, filmes e lugares por tipo', () => {
  const a = availabilityFrom([{ subcategory: 'Praias' }, { subcategory: 'Praias' }, { subcategory: 'Trilhas' }, { subcategory: 'Restaurantes' }],
    [{ startDate: '2026-11-29' }, { startDate: '2026-11-28', endDate: '2026-11-30' }, { startDate: '2026-12-01' }, { startDate: '2026-11-01', endDate: '2026-11-10' }], null, '2026-11-29');
  assert.deepEqual(a, { events: 2, cinema: null, praias: 2, trilhas: 1, restaurantes: 1 });
});
