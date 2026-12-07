import test from 'node:test';
import assert from 'node:assert/strict';
import { shortName, goingLabel, safeAvatar, splitGoing, goingNames } from '../services/eventGoingRules';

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

test('foto só entra se for https curto (base64 e http ficam de fora)', () => {
  assert.equal(safeAvatar('https://exemplo.com/a.jpg'), 'https://exemplo.com/a.jpg');
  assert.equal(safeAvatar('http://exemplo.com/a.jpg'), '');
  assert.equal(safeAvatar('data:image/png;base64,AAAA'), '');
  assert.equal(safeAvatar('https://x.com/' + 'a'.repeat(500)), '');
  assert.equal(safeAvatar(undefined), '');
});

test('ocultos contam no total mas não aparecem na lista', () => {
  const list = [
    { uid: 'a', name: 'Ana S.', createdAt: '3' },
    { uid: 'b', name: 'Anônimo', hidden: true, createdAt: '2' },
    { uid: 'c', name: 'Bruno G.', photo: 'https://x.com/b.jpg', createdAt: '1' },
  ];
  const { visible, hiddenCount } = splitGoing(list);
  assert.deepEqual(visible.map(g => g.uid), ['a', 'c']);
  assert.equal(hiddenCount, 1);
  assert.equal(goingNames(visible, list.length), 'Ana S., Bruno G. e mais 1');
});

test('só ocultos: nenhum nome na linha curta', () => {
  assert.equal(goingNames([], 4), '');
  assert.equal(goingNames([], 0), '');
});
