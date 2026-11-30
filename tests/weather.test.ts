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
