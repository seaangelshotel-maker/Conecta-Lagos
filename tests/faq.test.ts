import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FAQ_TOPICS, faqJsonLd, faqCount } from '../data/faq';
import { FAQ_PATH_SLUGS, isKnownPath } from '../services/seoRoutes';
import { buildLlms, buildLlmsFull } from '../services/llmsText';

test('slugs de perguntas batem com as rotas públicas', () => {
  assert.deepEqual(FAQ_TOPICS.map(t => t.slug), FAQ_PATH_SLUGS);
  assert.ok(isKnownPath('/perguntas'));
  for (const s of FAQ_PATH_SLUGS) assert.ok(isKnownPath(`/perguntas/${s}`));
});

test('cada assunto tem perguntas únicas, respostas e descrição de tamanho adequado', () => {
  assert.ok(faqCount() >= 50);
  const seen = new Set<string>();
  for (const t of FAQ_TOPICS) {
    assert.ok(t.description.length >= 80 && t.description.length <= 175, `${t.slug}: descrição ${t.description.length}`);
    assert.ok(t.title.length <= 75, `${t.slug}: título longo`);
    for (const i of t.items) {
      assert.ok(i.q.endsWith('?'), i.q);
      assert.ok(i.a.length >= 60, i.q);
      assert.ok(!seen.has(i.q), `duplicada: ${i.q}`);
      seen.add(i.q);
    }
  }
});

test('respostas não trazem valores que mudam (R$, preço, horário fixo)', () => {
  for (const t of FAQ_TOPICS) for (const i of t.items) assert.ok(!/R\$\s*\d/.test(i.a), i.q);
});

test('FAQPage JSON-LD', () => {
  const ld = faqJsonLd(FAQ_TOPICS[0]) as any;
  assert.equal(ld['@type'], 'FAQPage');
  assert.equal(ld.mainEntity.length, FAQ_TOPICS[0].items.length);
});

test('llms.txt e llms-full.txt estão em dia com data/faq.ts', () => {
  assert.equal(readFileSync(new URL('../public/llms.txt', import.meta.url), 'utf8'), buildLlms());
  assert.equal(readFileSync(new URL('../public/llms-full.txt', import.meta.url), 'utf8'), buildLlmsFull());
});
