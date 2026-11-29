import test from 'node:test';
import assert from 'node:assert/strict';
import { scheduleDay, publishScheduled } from '../server/studioImport.js';

const mk = (docs: Record<string, any>) => {
    const col = (name: string) => ({
        where: () => ({ where: () => ({ get: async () => ({ docs: Object.entries(docs).filter(([k]) => k.startsWith(name + '/')).map(([k, v]) => ({ id: k.split('/')[1], data: () => v, ref: { set: async (p: any) => { Object.assign(docs[k], p); } } })) }) }) }),
    });
    return { collection: col } as any;
};

test('scheduleDay valida AAAA-MM-DD', () => {
    assert.equal(scheduleDay('2026-12-01'), '2026-12-01');
    assert.equal(scheduleDay('01/12/2026'), '');
    assert.equal(scheduleDay(''), '');
    assert.equal(scheduleDay(undefined), '');
});

test('publishScheduled publica matéria agendada que chegou na data e mantém a futura', async () => {
    const base = { title: 'T', content: 'texto', sources: ['https://a.com/1', 'https://b.com/2', 'https://c.com/3'], status: 'draft' };
    const docs: any = {
        'blog_posts/guia_hoje': { ...base, scheduledFor: '2026-12-01' },
        'blog_posts/guia_futura': { ...base, scheduledFor: '2026-12-09' },
        'blog_posts/guia_ja': { ...base, status: 'published', scheduledFor: '2026-12-01' },
        'events/x': {},
    };
    const r = await publishScheduled(mk(docs), '2026-12-05');
    assert.deepEqual(r.articles.sort(), ['guia_hoje', 'guia_futura'].filter(i => i === 'guia_hoje'));
});
