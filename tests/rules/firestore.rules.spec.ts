/**
 * Testes das regras de segurança do Firestore (firestore.rules) no EMULADOR.
 * Nunca rodam contra produção.
 *
 * Pré-requisitos (uma vez):
 *   npm i -D @firebase/rules-unit-testing firebase-tools
 * Rodar:
 *   npm run test:rules
 */
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import {
    initializeTestEnvironment, assertFails, assertSucceeds, RulesTestEnvironment
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where, writeBatch, serverTimestamp, addDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;

before(async () => {
    env = await initializeTestEnvironment({
        projectId: 'lagosgo-rules-test',
        firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    });
});
after(async () => { await env.cleanup(); });

beforeEach(async () => {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await setDoc(doc(db, 'users/ana'), { id: 'ana', name: 'Ana', email: 'ana@x.com', role: 'COMPANY' });
        await setDoc(doc(db, 'users/bruno'), { id: 'bruno', name: 'Bruno', email: 'b@x.com', role: 'CUSTOMER', phone: '22999990000' });
        await setDoc(doc(db, 'users/adm'), { id: 'adm', name: 'Adm', email: 'adm@x.com', role: 'SUPER_ADMIN' });
        await setDoc(doc(db, 'businesses/ana'), { id: 'ana', ownerId: 'ana', name: 'Barco Azul', status: 'approved', isBlocked: false, isFeatured: false, plan: 'free' });
        await setDoc(doc(db, 'coupons/c1'), { id: 'c1', companyId: 'ana', status: 'approved', currentRedemptions: 0, maxRedemptions: 1 });
        await setDoc(doc(db, 'settings/payment'), { isPaymentActive: false });
        await setDoc(doc(db, 'opportunities/o1'), {
            id: 'o1', title: 'Marinheiro sábado', description: 'Descrição com mais de vinte caracteres.', category: 'Outros',
            type: 'temporario', recurrence: 'pontual', ownerId: 'ana', posterName: 'Ana', compensationType: 'to_agree',
            peopleNeeded: 1, contactMethod: 'in_app', status: 'published', isHidden: false,
            createdAt: '2026-11-01', updatedAt: '2026-11-01', publishedAt: '2026-11-01',
        });
    });
});

const as = (uid: string | null, extra: Record<string, unknown> = {}) =>
    (uid ? env.authenticatedContext(uid, extra) : env.unauthenticatedContext()).firestore();

// ---- Usuários / privilégios ----
test('usuário NÃO pode se promover a administrador', async () => {
    await assertFails(updateDoc(doc(as('bruno'), 'users/bruno'), { role: 'SUPER_ADMIN' }));
});
test('usuário NÃO lê dados de outros usuários (e-mail/telefone)', async () => {
    await assertFails(getDoc(doc(as('ana'), 'users/bruno')));
    await assertFails(getDocs(collection(as('ana'), 'users')));
});
test('usuário edita o próprio nome', async () => {
    await assertSucceeds(updateDoc(doc(as('bruno'), 'users/bruno'), { name: 'Bruno S.' }));
});
test('cadastro nasce como CUSTOMER', async () => {
    await assertFails(setDoc(doc(as('novo'), 'users/novo'), { id: 'novo', role: 'COMPANY' }));
    await assertSucceeds(setDoc(doc(as('novo'), 'users/novo'), { id: 'novo', role: 'CUSTOMER', savedAmount: 0 }));
});
test('e-mail admin NÃO verificado não vira admin', async () => {
    await assertFails(getDoc(doc(as('x', { email: 'sea.angelshotel@gmail.com', email_verified: false }), 'settings/payment')));
});
test('admin lê configurações de pagamento', async () => {
    await assertSucceeds(getDoc(doc(as('adm'), 'settings/payment')));
});

// ---- Empresas / planos ----
test('dono NÃO ativa plano nem destaque por conta própria', async () => {
    await assertFails(updateDoc(doc(as('ana'), 'businesses/ana'), { plan: 'premium' }));
    await assertFails(updateDoc(doc(as('ana'), 'businesses/ana'), { isFeatured: true }));
    await assertFails(updateDoc(doc(as('ana'), 'businesses/ana'), { status: 'approved', subscriptionEndsAt: '2099-01-01' }));
});
test('dono edita descrição da própria empresa', async () => {
    await assertSucceeds(updateDoc(doc(as('ana'), 'businesses/ana'), { description: 'Nova descrição' }));
});
test('outro usuário não edita a empresa', async () => {
    await assertFails(updateDoc(doc(as('bruno'), 'businesses/ana'), { description: 'hack' }));
});
test('nova empresa nasce pendente', async () => {
    await assertFails(setDoc(doc(as('bruno'), 'businesses/bruno'), { id: 'bruno', ownerId: 'bruno', status: 'approved' }));
    await assertSucceeds(setDoc(doc(as('bruno'), 'businesses/bruno'), { id: 'bruno', ownerId: 'bruno', status: 'PENDING', name: 'Loja' }));
});

// ---- Cupons ----
test('resgate incrementa contador em exatamente 1 e respeita o limite', async () => {
    await assertFails(updateDoc(doc(as('bruno'), 'coupons/c1'), { currentRedemptions: 5 }));
    await assertSucceeds(updateDoc(doc(as('bruno'), 'coupons/c1'), { currentRedemptions: 1 }));
});
test('empresa não autoaprova cupom', async () => {
    await assertFails(setDoc(doc(as('ana'), 'coupons/c2'), { id: 'c2', companyId: 'ana', status: 'approved', currentRedemptions: 0 }));
    await assertSucceeds(setDoc(doc(as('ana'), 'coupons/c2'), { id: 'c2', companyId: 'ana', status: 'pending', currentRedemptions: 0 }));
});

// ---- Registro de conexões ----
test('visitante anônimo registra evento válido, sem poder ler', async () => {
    const ev = { type: 'business_view', entityType: 'business', entityId: 'ana', ownerId: 'ana', sessionId: 's1', isAuthenticated: false, createdAt: 'x', day: '2026-11-05', ts: serverTimestamp() };
    await assertSucceeds(addDoc(collection(as(null), 'interactions'), ev));
    await assertFails(addDoc(collection(as(null), 'interactions'), { ...ev, ownerId: 'bruno' }));
    await assertFails(addDoc(collection(as(null), 'interactions'), { ...ev, email: 'x@y.com' }));
    await assertFails(getDocs(query(collection(as('bruno'), 'interactions'), where('ownerId', '==', 'ana'))));
    await assertSucceeds(getDocs(query(collection(as('ana'), 'interactions'), where('ownerId', '==', 'ana'))));
});

// ---- Ajuda Colaborativa ----
const newOpp = (id: string, ownerId: string, extra: Record<string, unknown> = {}) => ({
    id, title: 'Garçom para sábado', description: 'Atendimento no restaurante no sábado à noite.', category: 'Outros',
    type: 'temporario', recurrence: 'pontual', ownerId, posterName: 'Bruno', compensationType: 'to_agree',
    peopleNeeded: 1, contactMethod: 'in_app', status: 'published', isHidden: false, createdAt: 'x', updatedAt: 'x', ...extra,
});

test('publicação exige lote com antispam e limita 1 por minuto', async () => {
    const db = as('bruno');
    await assertFails(setDoc(doc(db, 'opportunities/o2'), newOpp('o2', 'bruno')));
    const b1 = writeBatch(db);
    b1.set(doc(db, 'opportunities/o2'), newOpp('o2', 'bruno'));
    b1.set(doc(db, 'rateLimits/bruno'), { lastOpportunityAt: serverTimestamp() });
    await assertSucceeds(b1.commit());
    const b2 = writeBatch(db);
    b2.set(doc(db, 'opportunities/o3'), newOpp('o3', 'bruno'));
    b2.set(doc(db, 'rateLimits/bruno'), { lastOpportunityAt: serverTimestamp() });
    await assertFails(b2.commit());
});
test('não publica em nome de outra pessoa nem já oculta', async () => {
    const db = as('bruno');
    const b = writeBatch(db);
    b.set(doc(db, 'opportunities/o4'), newOpp('o4', 'ana'));
    b.set(doc(db, 'rateLimits/bruno'), { lastOpportunityAt: serverTimestamp() });
    await assertFails(b.commit());
});
test('terceiro não altera nem encerra oportunidade alheia', async () => {
    await assertFails(updateDoc(doc(as('bruno'), 'opportunities/o1'), { status: 'closed' }));
});
test('dono não reabre oportunidade encerrada e não se desoculta', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
        await updateDoc(doc(ctx.firestore(), 'opportunities/o1'), { status: 'closed', isHidden: true });
    });
    await assertFails(updateDoc(doc(as('ana'), 'opportunities/o1'), { status: 'published' }));
    await assertFails(updateDoc(doc(as('ana'), 'opportunities/o1'), { isHidden: false }));
});
test('candidatura: uma por pessoa, contato visível só ao anunciante', async () => {
    const app = {
        id: 'bruno', opportunityId: 'o1', opportunityTitle: 'Marinheiro sábado', opportunityOwnerId: 'ana',
        applicantId: 'bruno', applicantName: 'Bruno', applicantContact: '22999990000', status: 'interested', createdAt: 'x', updatedAt: 'x',
    };
    await assertFails(setDoc(doc(as('bruno'), 'opportunities/o1/applications/outro'), app));
    await assertSucceeds(setDoc(doc(as('bruno'), 'opportunities/o1/applications/bruno'), app));
    await assertSucceeds(getDoc(doc(as('ana'), 'opportunities/o1/applications/bruno')));
    await assertFails(getDoc(doc(as('adm2'), 'opportunities/o1/applications/bruno')));
    await assertFails(updateDoc(doc(as('bruno'), 'opportunities/o1/applications/bruno'), { status: 'selected' }));
    await assertSucceeds(updateDoc(doc(as('ana'), 'opportunities/o1/applications/bruno'), { status: 'selected', updatedAt: 'y' }));
});
test('anunciante não se candidata à própria oportunidade', async () => {
    await assertFails(setDoc(doc(as('ana'), 'opportunities/o1/applications/ana'), {
        id: 'ana', opportunityId: 'o1', opportunityTitle: 't', opportunityOwnerId: 'ana', applicantId: 'ana',
        applicantName: 'Ana', status: 'interested', createdAt: 'x', updatedAt: 'x',
    }));
});
test('denúncia só pode ser lida por quem denunciou e por admin', async () => {
    const r = { id: 'r1', targetType: 'opportunity', targetId: 'o1', reporterId: 'bruno', reason: 'Spam', status: 'open', createdAt: 'x' };
    await assertSucceeds(setDoc(doc(as('bruno'), 'reports/r1'), r));
    await assertFails(getDoc(doc(as('ana'), 'reports/r1')));
    await assertSucceeds(getDoc(doc(as('adm'), 'reports/r1')));
});

// ---- Descubra: matérias do Guia e curadoria ----
test('só o admin cria matéria do Guia (kind guia)', async () => {
    const post = { id: 'guia_x', kind: 'guia', title: 'T', authorId: 'adm', status: 'published' };
    await assertSucceeds(setDoc(doc(as('adm'), 'blog_posts/guia_x'), post));
    await assertFails(setDoc(doc(as('bruno'), 'blog_posts/guia_y'), { ...post, id: 'guia_y', authorId: 'bruno' }));
});
test('qualquer visitante lê matérias do Guia', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), 'blog_posts/guia_x'), { kind: 'guia', title: 'T', status: 'published' }); });
    await assertSucceeds(getDocs(query(collection(as(null), 'blog_posts'), where('kind', '==', 'guia'))));
});
test('dono da empresa NÃO altera experienceTags (curadoria é do admin)', async () => {
    await assertFails(updateDoc(doc(as('ana'), 'businesses/ana'), { experienceTags: ['gratuito'] }));
    await assertSucceeds(updateDoc(doc(as('adm'), 'businesses/ana'), { experienceTags: ['gratuito'] }));
});

// ---- LGPD: pedidos de privacidade e exclusão ----
const privacyReq = (over: Record<string, unknown> = {}) => ({ id: 'p1', userId: 'bruno', userName: 'Bruno', email: 'b@x.com', type: 'access', message: 'Quero meus dados', status: 'open', createdAt: 'x', ...over });
test('pedido de privacidade: o titular cria o próprio, aberto, com tipo válido', async () => {
    await assertSucceeds(setDoc(doc(as('bruno'), 'privacyRequests/p1'), privacyReq()));
    await assertFails(setDoc(doc(as('ana'), 'privacyRequests/p2'), privacyReq({ id: 'p2' })));          // em nome de outro
    await assertFails(setDoc(doc(as(null), 'privacyRequests/p3'), privacyReq({ id: 'p3' })));            // sem login
    await assertFails(setDoc(doc(as('bruno'), 'privacyRequests/p4'), privacyReq({ id: 'p4', status: 'done' })));
    await assertFails(setDoc(doc(as('bruno'), 'privacyRequests/p5'), privacyReq({ id: 'p5', type: 'hack' })));
    await assertFails(setDoc(doc(as('bruno'), 'privacyRequests/p6'), privacyReq({ id: 'p6', extra: 1 })));
});
test('pedido de privacidade: só o titular e o admin leem; só o admin responde', async () => {
    await assertSucceeds(setDoc(doc(as('bruno'), 'privacyRequests/p1'), privacyReq()));
    await assertSucceeds(getDoc(doc(as('bruno'), 'privacyRequests/p1')));
    await assertSucceeds(getDoc(doc(as('adm'), 'privacyRequests/p1')));
    await assertFails(getDoc(doc(as('ana'), 'privacyRequests/p1')));
    await assertFails(updateDoc(doc(as('bruno'), 'privacyRequests/p1'), { status: 'done' }));
    await assertSucceeds(updateDoc(doc(as('adm'), 'privacyRequests/p1'), { status: 'done' }));
});
test('pedido de empresa: o autor retira enquanto pendente; aprovado só o admin apaga', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'companyRequests/r1'), { userId: 'bruno', status: 'PENDING' });
        await setDoc(doc(ctx.firestore(), 'companyRequests/r2'), { userId: 'bruno', status: 'APPROVED' });
    });
    await assertFails(deleteDoc(doc(as('ana'), 'companyRequests/r1')));
    await assertSucceeds(deleteDoc(doc(as('bruno'), 'companyRequests/r1')));
    await assertFails(deleteDoc(doc(as('bruno'), 'companyRequests/r2')));
    await assertSucceeds(deleteDoc(doc(as('adm'), 'companyRequests/r2')));
});

// ---- Passeios: reservas e vagas ----
const TOUR = { id: 't1', title: 'Barco', status: 'published', capacityPerSlot: 10, minPeople: 1, maxPeoplePerBooking: 6 };
const seedTour = async (over: Record<string, unknown> = {}) => env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'tours/t1'), { ...TOUR, ...over });
});
const SID = 't1_2026-12-05_0900';
const bk = (id: string, uid: string, people: number, over: Record<string, unknown> = {}) => ({
    id, tourId: 't1', tourTitle: 'Barco', operatorName: 'Guida Trips', date: '2026-12-05', time: '09:00', people,
    customerName: 'Bruno Souza', customerPhone: '22999990000', userId: uid, status: 'pending', createdAt: '2026-11-20T10:00:00Z', ...over,
});
const slot = (booked: number, last: string, over: Record<string, unknown> = {}) =>
    ({ tourId: 't1', date: '2026-12-05', time: '09:00', booked, closed: false, lastBookingId: last, ...over });
const reserve = (uid: string, id: string, people: number, before: number, over: Record<string, unknown> = {}) => {
    const db = as(uid); const b = writeBatch(db);
    b.set(doc(db, 'tourBookings/' + id), bk(id, uid, people, over));
    b.set(doc(db, 'tourSlots/' + SID), slot(before + people, id));
    return b.commit();
};

test('passeios: público lê só publicados; só admin escreve', async () => {
    await seedTour(); await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), 'tours/t2'), { ...TOUR, id: 't2', status: 'draft' }); });
    await assertSucceeds(getDoc(doc(as(null), 'tours/t1')));
    await assertFails(getDoc(doc(as(null), 'tours/t2')));
    await assertSucceeds(getDoc(doc(as('adm'), 'tours/t2')));
    await assertFails(setDoc(doc(as('bruno'), 'tours/x'), TOUR));
    await assertSucceeds(setDoc(doc(as('adm'), 'tours/x'), TOUR));
});
test('reserva: logado reserva e o contador sobe junto', async () => {
    await seedTour();
    await assertSucceeds(reserve('bruno', 'b1', 3, 0));
    await assertSucceeds(reserve('ana', 'b2', 4, 3));
});
test('reserva: sem login, passando da capacidade ou do limite por reserva é negada', async () => {
    await seedTour();
    await assertFails(reserve('bruno', 'b0', 7, 0)); // acima do máximo por reserva (6)
    await assertSucceeds(reserve('bruno', 'b1', 6, 0));
    await assertFails(reserve('ana', 'b2', 5, 6)); // 6+5=11 > 10
    const d = as(null); const b = writeBatch(d);
    b.set(doc(d, 'tourBookings/b3'), bk('b3', 'x', 1)); b.set(doc(d, 'tourSlots/' + SID), slot(7, 'b3'));
    await assertFails(b.commit());
});
test('reserva: contador adulterado (subir menos que as pessoas) ou em nome de outro é negado', async () => {
    await seedTour();
    const db = as('bruno'); const b = writeBatch(db);
    b.set(doc(db, 'tourBookings/b1'), bk('b1', 'bruno', 5)); b.set(doc(db, 'tourSlots/' + SID), slot(1, 'b1'));
    await assertFails(b.commit());
    await assertFails(reserve('bruno', 'b2', 2, 0, { userId: 'ana' }));
    await assertFails(reserve('bruno', 'b3', 2, 0, { status: 'confirmed' }));
});
test('reserva: saída fechada e passeio em rascunho não aceitam', async () => {
    await seedTour({ status: 'draft' });
    await assertFails(reserve('bruno', 'b1', 2, 0));
    await seedTour();
    await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), 'tourSlots/' + SID), slot(0, 'x', { closed: true })); });
    await assertFails(reserve('bruno', 'b2', 2, 0));
});
test('reserva: só o dono e o admin leem; terceiros não', async () => {
    await seedTour(); await assertSucceeds(reserve('bruno', 'b1', 2, 0));
    await assertSucceeds(getDoc(doc(as('bruno'), 'tourBookings/b1')));
    await assertSucceeds(getDoc(doc(as('adm'), 'tourBookings/b1')));
    await assertFails(getDoc(doc(as('ana'), 'tourBookings/b1')));
    await assertFails(getDocs(collection(as('ana'), 'tourBookings')));
});
test('cancelar: a pessoa cancela a sua e devolve as vagas; não cancela a de outro nem mexe em outros campos', async () => {
    await seedTour(); await assertSucceeds(reserve('bruno', 'b1', 3, 0));
    const db = as('bruno'); const b = writeBatch(db);
    b.update(doc(db, 'tourBookings/b1'), { status: 'cancelled', cancelledBy: 'customer', updatedAt: 'x' });
    b.update(doc(db, 'tourSlots/' + SID), { booked: 0, lastBookingId: 'b1' });
    await assertSucceeds(b.commit());
    await seedTour(); await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), 'tourBookings/b9'), bk('b9', 'bruno', 2)); await setDoc(doc(c.firestore(), 'tourSlots/' + SID), slot(2, 'b9')); });
    const o = as('ana'); const b2 = writeBatch(o);
    b2.update(doc(o, 'tourBookings/b9'), { status: 'cancelled', cancelledBy: 'customer' }); b2.update(doc(o, 'tourSlots/' + SID), { booked: 0, lastBookingId: 'b9' });
    await assertFails(b2.commit());
    await assertFails(updateDoc(doc(as('bruno'), 'tourBookings/b9'), { people: 1 }));
    await assertFails(updateDoc(doc(as('bruno'), 'tourBookings/b9'), { status: 'confirmed' }));
});
test('cancelar: contador não pode cair mais que as pessoas da reserva', async () => {
    await seedTour(); await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), 'tourBookings/b9'), bk('b9', 'bruno', 2)); await setDoc(doc(c.firestore(), 'tourSlots/' + SID), slot(8, 'b9')); });
    const db = as('bruno'); const b = writeBatch(db);
    b.update(doc(db, 'tourBookings/b9'), { status: 'cancelled', cancelledBy: 'customer' }); b.update(doc(db, 'tourSlots/' + SID), { booked: 0, lastBookingId: 'b9' });
    await assertFails(b.commit());
});
test('admin confirma reserva e fecha saída; comum não fecha', async () => {
    await seedTour(); await assertSucceeds(reserve('bruno', 'b1', 2, 0));
    await assertSucceeds(updateDoc(doc(as('adm'), 'tourBookings/b1'), { status: 'confirmed' }));
    await assertSucceeds(updateDoc(doc(as('adm'), 'tourSlots/' + SID), { closed: true }));
    await assertFails(updateDoc(doc(as('bruno'), 'tourSlots/' + SID), { closed: false }));
    await assertSucceeds(getDoc(doc(as(null), 'tourSlots/' + SID)));
});

// ---- Aparelhos de notificação (push_tokens) ----
const pushDoc = (extra: Record<string, unknown> = {}) => ({ token: 'tk1', topics: ['eventos'], platform: 'web', updatedAt: '2026-12-03T10:00:00Z', lang: 'pt-BR', ...extra });
test('push: aparelho grava as escolhas (cidade, temas, silêncio, consentimento)', async () => {
    const db = as(null);
    await assertSucceeds(setDoc(doc(db, 'push_tokens/tk1'), pushDoc({
        cityId: 'cabo-frio', follow: ['cabo-frio', 'buzios'], interests: ['eventos'], freq: 'menos',
        quiet: { from: 22, to: 8 }, ads: { on: true, at: '2026-12-03T10:00:00Z', v: 'ofertas-v1', origin: 'tela_avisos' },
    })));
    await assertSucceeds(setDoc(doc(db, 'push_tokens/tk1'), { cityId: 'buzios', updatedAt: '2026-12-04T10:00:00Z' }, { merge: true }));
});
test('push: aparelho NÃO cria nem altera campos do servidor (contadores/pausa)', async () => {
    const db = as(null);
    await assertFails(setDoc(doc(db, 'push_tokens/tk1'), pushDoc({ sentToday: 0 })));
    await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), 'push_tokens/tk1'), pushDoc({ sentToday: 2, sentDay: '2026-12-03' })); });
    await assertFails(setDoc(doc(db, 'push_tokens/tk1'), { sentToday: 0 }, { merge: true }));
    await assertFails(setDoc(doc(db, 'push_tokens/tk1'), { pausedUntil: '2099-01-01' }, { merge: true }));
    // atualizar só campos do aparelho continua valendo mesmo com contadores já gravados
    await assertSucceeds(setDoc(doc(db, 'push_tokens/tk1'), { freq: 'normal', updatedAt: '2026-12-05T10:00:00Z' }, { merge: true }));
});
test('push: valores inválidos são recusados', async () => {
    const db = as(null);
    await assertFails(setDoc(doc(db, 'push_tokens/tk1'), pushDoc({ quiet: { from: 30, to: 8 } })));
    await assertFails(setDoc(doc(db, 'push_tokens/tk1'), pushDoc({ freq: 'spam' })));
    await assertFails(setDoc(doc(db, 'push_tokens/tk1'), pushDoc({ ads: { on: true, at: 'x', v: 'v1', origin: 'hack' } })));
    await assertFails(setDoc(doc(db, 'push_tokens/tk1'), pushDoc({ ads: { on: true, at: 'x', v: 'v1', origin: 'perfil', extra: 1 } })));
    await assertFails(setDoc(doc(db, 'push_tokens/tk1'), pushDoc({ follow: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] })));
    await assertFails(setDoc(doc(db, 'push_tokens/tk1'), pushDoc({ foo: 1 })));
    await assertFails(setDoc(doc(db, 'push_tokens/tk1'), pushDoc({ token: 'outro' })));
});
test('push: só admin lê; qualquer aparelho pode se descadastrar', async () => {
    await assertSucceeds(setDoc(doc(as(null), 'push_tokens/tk1'), pushDoc()));
    await assertFails(getDoc(doc(as('bruno'), 'push_tokens/tk1')));
    await assertSucceeds(getDoc(doc(as('adm'), 'push_tokens/tk1')));
    await assertSucceeds(deleteDoc(doc(as(null), 'push_tokens/tk1')));
});

// ---- Fila de notificações (notif_queue) ----
const qItem = (id: string, extra: Record<string, unknown> = {}) => ({
    id, kind: 'organica', status: 'rascunho', ref: 'n_' + id, title: 'Evento hoje', body: 'Tem música na praça.', link: '/eventos',
    audience: { cities: ['cabo-frio'], topic: 'todos' }, createdBy: 'adm', createdAt: '2026-12-03T10:00:00Z', ...extra,
});
const qSponsor = { businessId: 'ana', businessName: 'Barco Azul', bonus: true };
test('fila: só admin cria; usuário comum e anônimo não leem nem criam', async () => {
    await assertSucceeds(setDoc(doc(as('adm'), 'notif_queue/q1'), qItem('q1')));
    await assertFails(setDoc(doc(as('bruno'), 'notif_queue/q2'), qItem('q2', { createdBy: 'bruno' })));
    await assertFails(getDoc(doc(as('bruno'), 'notif_queue/q1')));
    await assertFails(getDoc(doc(as(null), 'notif_queue/q1')));
});
test('fila: patrocinada só como bonificação com empresa; normal não leva patrocinador', async () => {
    await assertSucceeds(setDoc(doc(as('adm'), 'notif_queue/q3'), qItem('q3', { kind: 'patrocinada', sponsor: qSponsor })));
    await assertFails(setDoc(doc(as('adm'), 'notif_queue/q4'), qItem('q4', { kind: 'patrocinada', sponsor: { ...qSponsor, bonus: false } })));
    await assertFails(setDoc(doc(as('adm'), 'notif_queue/q5'), qItem('q5', { kind: 'patrocinada' })));
    await assertFails(setDoc(doc(as('adm'), 'notif_queue/q6'), qItem('q6', { sponsor: qSponsor })));
});
test('fila: admin não grava enviando/enviado nem resultado; link externo e ref errado barrados', async () => {
    await assertFails(setDoc(doc(as('adm'), 'notif_queue/q7'), qItem('q7', { status: 'enviado' })));
    await assertFails(setDoc(doc(as('adm'), 'notif_queue/q8'), qItem('q8', { link: 'https://x.com' })));
    await assertFails(setDoc(doc(as('adm'), 'notif_queue/q9'), qItem('q9', { link: '//x.com' })));
    await assertFails(setDoc(doc(as('adm'), 'notif_queue/qa'), qItem('qa', { ref: 'n_outro' })));
    await assertSucceeds(setDoc(doc(as('adm'), 'notif_queue/qb'), qItem('qb')));
    await assertFails(updateDoc(doc(as('adm'), 'notif_queue/qb'), { status: 'enviando' }));
    await assertFails(updateDoc(doc(as('adm'), 'notif_queue/qb'), { result: { sent: 99, failed: 0, removed: 0, eligible: 99, at: 'x' } }));
    await assertSucceeds(updateDoc(doc(as('adm'), 'notif_queue/qb'), { status: 'aguardando' }));
    await assertSucceeds(updateDoc(doc(as('adm'), 'notif_queue/qb'), { status: 'aprovado', approval: { by: 'adm', at: '2026-12-03T11:00:00Z' } }));
    await assertFails(updateDoc(doc(as('adm'), 'notif_queue/qb'), { approval: { by: 'outro', at: 'x' } }));
});
