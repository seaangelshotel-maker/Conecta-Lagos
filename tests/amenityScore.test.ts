import test from 'node:test';
import assert from 'node:assert/strict';
import { amenityScore, hasFewAmenities } from '../services/amenityScore';

test('restaurante sem comodidades = básico; sugere o que falta', () => {
  const s = amenityScore({ category: 'Gastronomia', subcategory: 'Restaurantes', amenities: [] });
  assert.equal(s.level, 'basico'); assert.equal(s.pct, 0); assert.ok(s.missing.includes('card'));
  assert.ok(hasFewAmenities({ category: 'Gastronomia', subcategory: 'Restaurantes' }));
});
test('praia com 6 marcadas = completo; comodidade que não se aplica não conta', () => {
  const full = amenityScore({ category: 'Passeios', subcategory: 'Praias', amenities: ['open_air', 'free_entry', 'lifeguard', 'restrooms', 'kiosks', 'parking'] });
  assert.equal(full.level, 'completo');
  const wrong = amenityScore({ category: 'Passeios', subcategory: 'Praias', amenities: ['delivery', 'pool', 'open_air'] });
  assert.equal(wrong.selected, 1);
});
test('tipo sem meta (categoria nova) não alerta', () => {
  assert.equal(hasFewAmenities({ category: 'Coisa nova', amenities: [] }), false);
});

test('reintegração: praia ganha o que é fato do tipo; lugar que cobra entrada e praia privativa não', async () => {
  const { intrinsicAmenities } = await import('../services/amenityRules');
  assert.deepEqual(intrinsicAmenities({ category: 'Passeios', subcategory: 'Praias', name: 'Praia do Forno', amenities: [] }).sort(), ['free_access', 'free_entry', 'open_air']);
  assert.deepEqual(intrinsicAmenities({ category: 'Passeios', subcategory: 'Praias', amenities: ['open_air', 'free_entry'] }), ['free_access']);
  assert.deepEqual(intrinsicAmenities({ category: 'Passeios', subcategory: 'Trilhas', name: 'Trilha X', amenities: [] }), ['open_air']);
  assert.deepEqual(intrinsicAmenities({ category: 'Passeios', subcategory: 'Praias', name: 'Praia Privativa do Resort', amenities: [] }), []);
  assert.deepEqual(intrinsicAmenities({ category: 'Passeios', subcategory: 'Natureza', name: 'Parque', amenities: ['entry_fee'] }), ['open_air']);
  assert.deepEqual(intrinsicAmenities({ category: 'Gastronomia', subcategory: 'Restaurantes', amenities: [] }), []);
});
