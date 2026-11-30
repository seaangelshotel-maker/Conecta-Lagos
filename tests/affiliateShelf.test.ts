import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVE_NA_MALA, MAGALU_STORE } from '../services/affiliateShelf';

test('prateleira Leve na mala: links https do meli.la, sem repetição', () => {
  assert.ok(LEVE_NA_MALA.length >= 6);
  const urls = LEVE_NA_MALA.map(i => i.url);
  assert.equal(new Set(urls).size, urls.length);
  for (const u of urls) assert.match(u, /^https:\/\/meli\.la\/\w+$/);
  assert.equal(new Set(LEVE_NA_MALA.map(i => i.id)).size, LEVE_NA_MALA.length);
});

test('loja Magalu: https no domínio magazinevoce', () => { assert.match(MAGALU_STORE.url, /^https:\/\/www\.magazinevoce\.com\.br\/magazine\w+$/); });
