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
