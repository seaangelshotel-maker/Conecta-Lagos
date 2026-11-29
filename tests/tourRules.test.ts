import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Tour } from '../types';
import {
  scheduledTimes, dayAvailability, dayStatus, validateBooking, validateTour, slotId, brtDate, slotInstant, departureDates, bookingWhatsappText, whatsappLink, priceLabel, totalLabel, filterTours, nextDeparture,
} from '../services/tourRules';

const tour = (o: Partial<Tour> = {}): Tour => ({
  id: 't1', title: 'Passeio de barco', shortDescription: 'x', description: 'y', coverImage: 'c', gallery: [], cityId: 'arraial-do-cabo',
  meetingPoint: 'Cais', durationText: '3h', includes: [], notIncluded: [], capacityPerSlot: 10, minPeople: 1, maxPeoplePerBooking: 6,
  minNoticeHours: 12, schedule: { weekdays: [6, 0], times: ['09:00', '14:00'], blockedDates: [], extraDates: [] },
  operatorName: 'Guida Trips', operatorWhatsapp: '22999998888', status: 'published', ...o,
});
// Sexta 2026-11-20 12:00 em Brasília = 15:00Z. Sábado 21/11 e domingo 22/11 são saídas.
const NOW = new Date('2026-11-20T15:00:00Z');

test('datas e horários em Brasília', () => {
  assert.equal(brtDate(new Date('2026-11-21T02:30:00Z')), '2026-11-20');
  assert.equal(slotInstant('2026-11-21', '09:00'), Date.parse('2026-11-21T12:00:00Z'));
});

test('saídas por dia da semana, temporada, bloqueios e datas extras', () => {
  assert.deepEqual(scheduledTimes(tour(), '2026-11-21'), ['09:00', '14:00']); // sábado
  assert.deepEqual(scheduledTimes(tour(), '2026-11-23'), []); // segunda
  const t = tour({ schedule: { weekdays: [6], times: ['09:00'], startDate: '2026-12-01', endDate: '2026-12-31', blockedDates: ['2026-12-12'], extraDates: [{ date: '2026-11-24', times: ['10:00'] }] } });
  assert.deepEqual(scheduledTimes(t, '2026-11-21'), []); // fora da temporada
  assert.deepEqual(scheduledTimes(t, '2026-12-05'), ['09:00']);
  assert.deepEqual(scheduledTimes(t, '2026-12-12'), []); // bloqueado
  assert.deepEqual(scheduledTimes(t, '2026-11-24'), ['10:00']); // extra fora da temporada
});

test('disponibilidade: vagas, lotação, antecedência e saída fechada', () => {
  const slots = { [slotId('t1', '2026-11-21', '09:00')]: { booked: 10 }, [slotId('t1', '2026-11-21', '14:00')]: { booked: 7 } };
  const v = dayAvailability(tour(), '2026-11-21', slots, NOW);
  assert.equal(v[0].state, 'full'); assert.equal(v[0].bookable, false);
  assert.equal(v[1].left, 3); assert.equal(v[1].bookable, true);
  // antecedência: às 20h de sexta, a saída de sábado 09:00 (13h depois) ainda vale; com 24h não
  const late = dayAvailability(tour({ minNoticeHours: 24 }), '2026-11-21', {}, NOW);
  assert.equal(late[0].state, 'late'); assert.equal(late[1].state, 'open');
  const closed = dayAvailability(tour(), '2026-11-21', { [slotId('t1', '2026-11-21', '14:00')]: { booked: 0, closed: true } }, NOW);
  assert.equal(closed[1].state, 'closed');
  assert.equal(dayAvailability(tour(), '2026-11-14', {}, NOW)[0].state, 'past');
});

test('estado do dia no calendário', () => {
  assert.equal(dayStatus(tour(), '2026-11-23', {}, NOW), 'none');
  assert.equal(dayStatus(tour(), '2026-11-21', {}, NOW), 'open');
  const full = { [slotId('t1', '2026-11-21', '09:00')]: { booked: 10 }, [slotId('t1', '2026-11-21', '14:00')]: { booked: 10 } };
  assert.equal(dayStatus(tour(), '2026-11-21', full, NOW), 'full');
  assert.equal(departureDates(tour(), NOW, 7).join(','), '2026-11-21,2026-11-22,2026-11-28'.split(',').slice(0, 2).join(','));
});

test('valida o pedido de reserva', () => {
  const ok = { date: '2026-11-21', time: '14:00', people: 3, customerName: 'Maria Souza', customerPhone: '(22) 99999-8888' };
  assert.deepEqual(validateBooking(tour(), ok, { booked: 2 }, NOW), {});
  assert.ok(validateBooking(tour(), { ...ok, people: 9 }, { booked: 2 }, NOW).people); // acima do máximo por reserva
  assert.ok(validateBooking(tour(), { ...ok, people: 6 }, { booked: 7 }, NOW).people); // só restam 3
  assert.ok(validateBooking(tour(), ok, { booked: 10 }, NOW).slot); // lotado
  assert.ok(validateBooking(tour(), { ...ok, time: '10:00' }, undefined, NOW).slot); // horário que não existe
  assert.ok(validateBooking(tour(), { ...ok, date: '2026-11-23' }, undefined, NOW).slot); // segunda: não sai
  assert.ok(validateBooking(tour({ status: 'draft' }), ok, undefined, NOW).slot);
  assert.ok(validateBooking(tour(), { ...ok, customerPhone: '123' }, undefined, NOW).customerPhone);
  assert.ok(validateBooking(tour(), { ...ok, customerName: 'A' }, undefined, NOW).customerName);
  assert.ok(validateBooking(tour({ minPeople: 2 }), { ...ok, people: 1 }, undefined, NOW).people);
});

test('valida o cadastro do passeio', () => {
  assert.ok(validateTour({ title: '' }, false).title);
  assert.deepEqual(validateTour({ title: 'Barco' }, false), {});
  const e = validateTour({ title: 'Barco' }, true);
  assert.ok(e.description && e.coverImage && e.operatorWhatsapp && e.schedule && e.capacityPerSlot);
  const good = tour({ shortDescription: 'Passeio de barco pelas praias de Arraial', description: 'd'.repeat(120) });
  assert.deepEqual(validateTour(good, true), {});
  assert.ok(validateTour({ ...good, minPeople: 11 }, true).minPeople);
  assert.ok(validateTour({ ...good, maxPeoplePerBooking: 20 }, true).maxPeoplePerBooking);
  assert.ok(validateTour({ ...good, schedule: { weekdays: [], times: [], blockedDates: [], extraDates: [] } }, true).schedule);
});

test('textos: preço, total e WhatsApp', () => {
  assert.equal(priceLabel({ price: 150 }), 'R$ 150 por pessoa');
  assert.equal(priceLabel({}), 'Consulte o valor');
  assert.equal(totalLabel({ price: 150 }, 3), 'R$ 450,00');
  assert.equal(totalLabel({}, 3), null);
  const url = whatsappLink('(22) 99999-8888', bookingWhatsappText({ tourTitle: 'Barco', date: '2026-11-21', time: '09:00', people: 2, customerName: 'Ana' }));
  assert.ok(url.startsWith('https://wa.me/5522999998888?text='));
  assert.ok(decodeURIComponent(url).includes('Sáb, 21/11/2026 às 09:00'));
});

test('pacotes: preço "a partir de", total por pacote e pacote obrigatório na reserva', () => {
  const t = tour({ price: undefined, packages: [{ id: 'b', name: 'Básico', price: 49.99, includes: ['Água livre'] }, { id: 'c', name: 'Completo', price: 99.99, includes: ['Almoço'] }] });
  assert.match(priceLabel(t), /A partir de R\$\s?49,99 por pessoa/);
  assert.match(totalLabel(t, 2, 'c') || '', /199,98/);
  assert.equal(totalLabel(t, 2), null);
  const ok = { date: '2026-11-21', time: '14:00', people: 2, customerName: 'Ana Souza', customerPhone: '(22) 99999-1111' };
  assert.ok(validateBooking(t, ok, undefined, NOW).packageId);
  assert.ok(validateBooking(t, { ...ok, packageId: 'x' }, undefined, NOW).packageId);
  assert.equal(validateBooking(t, { ...ok, packageId: 'b' }, undefined, NOW).packageId, undefined);
  assert.ok(validateTour({ ...t, packages: [{ id: 'z', name: 'A', price: 0, includes: [] }] }, true).packages);
  assert.match(bookingWhatsappText({ tourTitle: 'X', date: '2026-11-21', time: '14:00', people: 2, customerName: 'Ana', packageName: 'Completo' }), /Pacote: Completo/);
});

test('filtros da lista: busca sem acento, cidade, operadora, saída em breve e ordem por preço', () => {
  const now = new Date('2026-11-23T12:00:00-03:00');
  const a = tour({ id: 'a', title: 'Passeio de escuna', price: 80, schedule: { weekdays: [0, 1, 2, 3, 4, 5, 6], times: ['12:00'], startDate: '2026-11-23', endDate: '2026-12-07', blockedDates: [], extraDates: [] } });
  const b = tour({ id: 'b', title: 'Mergulho batismo', cityId: 'cabo-frio', operatorName: 'Outra Op', price: 50, schedule: { weekdays: [0, 1, 2, 3, 4, 5, 6], times: ['09:00'], startDate: '2027-02-01', blockedDates: [], extraDates: [] } });
  const all = [a, b];
  const names = (l: Tour[]) => l.map(t => t.id).join(',');
  assert.equal(names(filterTours(all, { q: 'ESCUNA' }, () => '', now)), 'a');
  assert.equal(names(filterTours(all, { q: 'batismo mergulho' }, () => '', now)), 'b');
  assert.equal(names(filterTours(all, { q: 'cabo frio' }, id => (id === 'cabo-frio' ? 'Cabo Frio' : 'Arraial do Cabo'), now)), 'b');
  assert.equal(names(filterTours(all, { cityId: 'cabo-frio' }, () => '', now)), 'b');
  assert.equal(names(filterTours(all, { operator: 'Guida Trips' }, () => '', now)), 'a');
  assert.equal(names(filterTours(all, { withinDays: 7 }, () => '', now)), 'a');
  assert.equal(names(filterTours(all, { sort: 'menor-preco' }, () => '', now)), 'b,a');
});

test('próxima saída ignora horário que já passou hoje e respeita a antecedência', () => {
  const t = tour({ minNoticeHours: 12, schedule: { weekdays: [0, 1, 2, 3, 4, 5, 6], times: ['12:00'], blockedDates: [], extraDates: [] } });
  assert.equal(nextDeparture(t, new Date('2026-11-23T19:00:00-03:00')), '2026-11-24'); // hoje 12h já passou
  assert.equal(nextDeparture(t, new Date('2026-11-24T02:00:00-03:00')), '2026-11-25'); // 12h do dia 24 está a menos de 12h
  assert.equal(nextDeparture(t, new Date('2026-11-23T08:00:00-03:00')), '2026-11-24');
});

test('cobrança por veículo: preço por quadriciclo e total por veículo usado', () => {
  const t = tour({ price: 210, pricingUnit: 'vehicle', unitName: 'quadriciclo', unitSize: 2 });
  assert.match(priceLabel(t), /R\$\s?210 por quadriciclo \(até 2 pessoas\)/);
  assert.match(totalLabel(t, 1) || '', /210,00/);
  assert.match(totalLabel(t, 2) || '', /210,00/);
  assert.match(totalLabel(t, 3) || '', /420,00/);
});

test('cobrança por veículo sem tamanho definido: valor de um veículo, sem multiplicar por pessoa', () => {
  const t = tour({ price: 600, pricingUnit: 'vehicle', unitName: 'buggy' });
  assert.match(priceLabel(t), /R\$\s?600 por buggy$/);
  assert.match(totalLabel(t, 3) || '', /600,00/);
});

test('preço por tamanho do grupo: 2 = 250, 3 = 280, 4 = 300; acima de 4 soma outro buggy', () => {
  const t = tour({ price: 250, pricingUnit: 'vehicle', unitName: 'buggy', unitSize: 4, groupPrices: [{ people: 2, price: 250 }, { people: 3, price: 280 }, { people: 4, price: 300 }] });
  assert.equal(priceLabel(t), 'A partir de R$ 250 por buggy');
  const n = (x: string | null) => (x || '').replace(/\u00a0/g, ' ');
  assert.equal(n(totalLabel(t, 1)), 'R$ 250,00');
  assert.equal(n(totalLabel(t, 2)), 'R$ 250,00');
  assert.equal(n(totalLabel(t, 3)), 'R$ 280,00');
  assert.equal(n(totalLabel(t, 4)), 'R$ 300,00');
  assert.equal(n(totalLabel(t, 6)), 'R$ 550,00');
});

test('categoria deduzida do título e filtro por categoria/nota', async () => {
  const { tourCategory, summarizeReviews, filterTours } = await import('../services/tourRules');
  assert.equal(tourCategory({ title: 'Passeio de escuna em Arraial' } as any), 'barco');
  assert.equal(tourCategory({ title: 'Mergulho de batismo com cilindro' } as any), 'mergulho');
  assert.equal(tourCategory({ title: 'Quadriciclo: trilha 4x4' } as any), 'aventura');
  assert.equal(tourCategory({ title: 'Qualquer', category: 'barco' } as any), 'barco');
  const r = summarizeReviews([{ tourId: 'a', rating: 5 }, { tourId: 'a', rating: 4 }, { tourId: 'b', rating: 3 }, { tourId: 'b', rating: 9 }]);
  assert.deepEqual(r.a, { avg: 4.5, count: 2 });
  assert.deepEqual(r.b, { avg: 3, count: 1 });
  const mk = (id: string, title: string) => ({ id, title, shortDescription: '', operatorName: 'X', meetingPoint: '', cityId: 'c', includes: [], price: 10, schedule: { weekdays: [0,1,2,3,4,5,6], times: ['10:00'], blockedDates: [], extraDates: [] }, minNoticeHours: 0 }) as any;
  const tours = [mk('a', 'Escuna A'), mk('b', 'Mergulho B')];
  assert.deepEqual(filterTours(tours, { category: 'mergulho' }).map(t => t.id), ['b']);
  assert.deepEqual(filterTours(tours, { minRating: 4 }, () => '', new Date(), r).map(t => t.id), ['a']);
  assert.deepEqual(filterTours(tours, { sort: 'mais-avaliado' }, () => '', new Date(), r).map(t => t.id), ['a', 'b']);
});

test('extras do passeio: leitura do admin e total por pessoa/reserva', async () => {
  const { parseExtras, extrasTotal, formatExtras } = await import('../services/tourRules');
  const xs = parseExtras('Fotografia profissional | 120 | reserva | 30 fotos\nDrone | 250,50 | reserva\nVídeo | 60 | pessoa\nSem preço | 0 | pessoa');
  assert.equal(xs.length, 3);
  assert.equal(xs[0].perPerson, false);
  assert.equal(xs[1].price, 250.5);
  assert.equal(xs[2].perPerson, true);
  const t = { extras: xs };
  assert.equal(extrasTotal(t, [xs[0].id, xs[2].id], 3), 120 + 60 * 3);
  assert.equal(extrasTotal(t, ['nao-existe'], 3), 0);
  assert.equal(parseExtras(formatExtras(xs)).length, 3);
});
