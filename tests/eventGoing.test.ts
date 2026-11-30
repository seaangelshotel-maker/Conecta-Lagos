import test from 'node:test';
import assert from 'node:assert/strict';
import { shortName, goingLabel } from '../services/eventGoingRules';

test('nome curto público: primeiro nome + inicial', () => {
  assert.equal(shortName('Bruno', 'Guerra'), 'Bruno G.');
  assert.equal(shortName('Ana Maria Souza'), 'Ana S.');
  assert.equal(shortName('Yuri'), 'Yuri');
  assert.equal(shortName(''), 'Alguém');
});

test('texto da contagem', () => {
  assert.equal(goingLabel(0, false), 'Seja a primeira pessoa a confirmar');
  assert.equal(goingLabel(1, true), 'Você vai');
  assert.equal(goingLabel(2, true), 'Você e mais 1 pessoa vão');
  assert.equal(goingLabel(12, true), 'Você e mais 11 pessoas vão');
  assert.equal(goingLabel(1, false), '1 pessoa vai');
  assert.equal(goingLabel(12, false), '12 pessoas vão');
});
