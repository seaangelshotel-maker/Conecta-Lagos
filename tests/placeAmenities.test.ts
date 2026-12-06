import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACE_AMENITIES } from '../data/placeAmenities';
import { AMENITY_CATALOG } from '../data/amenityCatalog';

test('toda comodidade pesquisada existe no catálogo e tem fonte', () => {
  const ids = new Set((AMENITY_CATALOG as any[]).map(a => a.id));
  for (const [key, e] of Object.entries(PLACE_AMENITIES)) {
    assert.ok(key.startsWith('pub_'), key);
    assert.ok(e.sources.length >= 1, `${key} sem fonte`);
    for (const a of e.add) assert.ok(ids.has(a), `${key}: ${a} fora do catálogo`);
    assert.ok(!(e.add.includes('free_entry') && e.add.includes('entry_fee')), key);
  }
});
