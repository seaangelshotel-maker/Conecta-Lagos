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

import { affiliateLinkForBanner } from '../services/affiliateShelf';
test('banner de parceiro sem destino real vira link de afiliado', () => {
  assert.equal(affiliateLinkForBanner('Magazine Luiza', 'https://lagosgo.com.br/#parceiro'), MAGALU_STORE.url);
  assert.equal(affiliateLinkForBanner('Mercado Livre', ''), LEVE_NA_MALA[0].url);
  assert.equal(affiliateLinkForBanner('Mercado Livre', 'https://meli.la/abc'), null);
  assert.equal(affiliateLinkForBanner('Outro', ''), null);
});

import { classifyLink } from '../services/native';
test('links de afiliado são entregues ao celular (app da loja ou Chrome)', () => {
  for (const u of ['https://meli.la/1unyRnk', 'https://www.magazinevoce.com.br/magazinelagosgo']) assert.equal(classifyLink(u, 'lagosgo.com.br'), 'system');
});
