import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCreator, normalizeInstagram, normalizePhone, saveCreator, updateCreator } from '../server/creators';

const ok = { name: 'Ana Souza', instagram: '@Ana.Viaja', whatsapp: '(22) 99999-1234', email: '', city: 'Arraial do Cabo', niche: 'Viagem e turismo', size: '5 a 20 mil', otherNetworks: '', mediaKit: 'drive.google.com/abc', message: '', consent: true };

test('instagram: tira arroba, link e maiúsculas', () => {
  assert.equal(normalizeInstagram('@Ana.Viaja'), 'ana.viaja');
  assert.equal(normalizeInstagram('https://www.instagram.com/ana.viaja/?hl=pt'), 'ana.viaja');
  assert.equal(normalizeInstagram('nome com espaço invalido!'), 'nome');
  assert.equal(normalizeInstagram('@@@'), '');
});

test('telefone: aceita DDD e põe 55', () => {
  assert.equal(normalizePhone('(22) 99999-1234'), '5522999991234');
  assert.equal(normalizePhone('+55 22 99999-1234'), '5522999991234');
  assert.equal(normalizePhone('999'), '');
});

test('formulário válido é limpo; mídia kit ganha https', () => {
  const r = parseCreator(ok);
  assert.ok(r.ok);
  if (r.ok) { assert.equal(r.value.instagram, 'ana.viaja'); assert.equal(r.value.whatsapp, '5522999991234'); assert.ok(r.value.mediaKit.startsWith('https://drive.google.com')); }
});

test('formulário recusa campo faltando, sem autorização e opção inventada', () => {
  assert.equal(parseCreator({ ...ok, name: '' }).ok, false);
  assert.equal(parseCreator({ ...ok, instagram: '' }).ok, false);
  assert.equal(parseCreator({ ...ok, whatsapp: '12' }).ok, false);
  assert.equal(parseCreator({ ...ok, consent: false }).ok, false);
  assert.equal(parseCreator({ ...ok, niche: 'x' }).ok, false);
  assert.equal(parseCreator({ ...ok, size: 'x' }).ok, false);
  assert.equal(parseCreator({ ...ok, email: 'sem-arroba' }).ok, false);
  assert.equal(parseCreator({ ...ok, mediaKit: 'javascript:alert(1)' }).ok, false);
});

const fakeDb = () => {
  const docs = new Map<string, any>(); let n = 0;
  const ref = (id: string) => ({ id, get: async () => ({ exists: docs.has(id) }), set: async (d: any) => { docs.set(id, { ...(docs.get(id) || {}), ...d }); } });
  return { docs, db: { collection: () => ({
    where: (_f: string, _o: string, v: string) => ({ limit: () => ({ get: async () => { const e = [...docs.entries()].find(([, d]) => d.instagram === v); return { empty: !e, docs: e ? [{ id: e[0], ref: ref(e[0]) }] : [] }; } }) }),
    add: async (d: any) => { const id = `c${++n}`; docs.set(id, d); return { id }; },
    doc: (id: string) => ref(id),
  }) } as any };
};

test('cadastro novo entra como "novo"; o mesmo Instagram não duplica', async () => {
  const { db, docs } = fakeDb();
  const r = parseCreator(ok); assert.ok(r.ok); if (!r.ok) return;
  const a = await saveCreator(db, r.value, 1000);
  assert.equal(a.duplicate, false);
  assert.equal(docs.get(a.id).status, 'novo');
  const b = await saveCreator(db, { ...r.value, city: 'Cabo Frio' }, 2000);
  assert.equal(b.duplicate, true);
  assert.equal(docs.size, 1);
  assert.equal(docs.get(a.id).city, 'Cabo Frio');
  assert.equal(docs.get(a.id).status, 'novo');
});

test('admin muda status e anotação; status inventado é recusado', async () => {
  const { db, docs } = fakeDb();
  const r = parseCreator(ok); assert.ok(r.ok); if (!r.ok) return;
  const a = await saveCreator(db, r.value, 1);
  assert.equal(await updateCreator(db, a.id, { status: 'aprovado', note: 'Ligar amanhã' }, 5), true);
  assert.equal(docs.get(a.id).status, 'aprovado');
  assert.equal(docs.get(a.id).note, 'Ligar amanhã');
  assert.equal(await updateCreator(db, a.id, { status: 'virou-rei' }, 6), false);
  assert.equal(await updateCreator(db, 'nao-existe', { status: 'novo' }, 7), false);
});
