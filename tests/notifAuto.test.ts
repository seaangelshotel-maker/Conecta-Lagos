import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeFakeDb } from './helpers/fakeDb';
import { simulateAuto } from '../server/notifAuto';

const NOW = Date.parse('2026-12-04T18:00:00Z'); // sexta 15h BRT

const seed = () => ({
  events: {
    e1: { title: 'Show na praia', category: 'musica', startDate: '2026-12-04', cityId: 'arraial-do-cabo', status: 'published', source: 'admin' },
    e2: { title: 'Rascunho', category: 'musica', startDate: '2026-12-04', cityId: 'arraial-do-cabo', status: 'pending', source: 'admin' },
  },
  coupons: { c1: { companyId: 'x', companyName: 'Loja', title: 'Pizza', discountPercentage: 30, originalPrice: 100, discountedPrice: 70, expiryDate: '2026-12-05T23:59:00', active: true, status: 'approved', category: 'comida' } },
  blog_posts: { p1: { title: 'Velha', date: '2026-11-01', status: 'published', category: 'Dicas', excerpt: 'x' } },
  opportunities: {},
  push_tokens: { t1: { topics: ['eventos', 'cupons'], cityId: 'arraial-do-cabo', platform: 'web', token: 't1' } },
});

test('simulação lê as fontes, propõe candidatos e NÃO grava nada (nem nos aparelhos)', async () => {
  const { db, data } = makeFakeDb(seed());
  const before = JSON.stringify({ ...data, settings: undefined });
  const { candidates, report } = await simulateAuto(db as any, NOW);
  assert.deepEqual(candidates.map(c => c.detector).sort(), ['cupom_vence', 'evento_hoje']);
  assert.equal(report.devices, 1);
  assert.equal(report.candidates.find(c => c.candidate.detector === 'evento_hoje')!.wouldReach, 1);
  assert.equal(JSON.stringify({ ...data, settings: undefined }), before, 'nada foi gravado');
});

test('sem candidato, não lê os aparelhos', async () => {
  const s = seed(); s.events.e1.startDate = '2026-12-20'; s.coupons = {} as any;
  const { db } = makeFakeDb(s);
  let reads = 0;
  const orig = db.collection.bind(db);
  db.collection = (n: string) => { if (n === 'push_tokens') reads++; return orig(n); };
  const { candidates, report } = await simulateAuto(db as any, NOW);
  assert.equal(candidates.length, 0);
  assert.equal(report.devices, 0);
  assert.equal(reads, 0);
});
