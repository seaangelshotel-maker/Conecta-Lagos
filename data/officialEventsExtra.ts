/**
 * Eventos conferidos na varredura semanal (23/11/2026) que não constam no calendário 2026 de Arraial.
 * Cada item traz a fonte e quando foi conferido. Só entra o que tem data confirmada por fonte oficial
 * (prefeitura) ou, nos casos marcados, por imprensa/organizador. Horário só quando a fonte divulgou.
 * Importação idempotente (ver importOfficialCalendar): não sobrescreve edições do admin.
 */
import type { AppEvent, EventCategory } from '../types';

const CHECKED = 'conferido em 23/11/2026';
type Row = [city: string, start: string, end: string | null, title: string, category: EventCategory, extra: Partial<AppEvent>];

const ARR = { sourceLabel: `Prefeitura de Arraial do Cabo (divulgação via RC24H e Nossa Rádio, ${CHECKED})`, sourceUrl: 'https://www.instagram.com/prefeituradearraialdocabo/' };
const CF = { sourceLabel: `Prefeitura de Cabo Frio (${CHECKED})`, sourceUrl: 'https://cabofrio.rj.gov.br' };
const CFC = { sourceLabel: `Secretaria de Cultura de Cabo Frio (${CHECKED})`, sourceUrl: 'https://www.instagram.com/cabofriocultura/' };
const CF14 = { sourceLabel: 'Notícias da Prefeitura de Cabo Frio (conferido em 14/12/2026)', sourceUrl: 'https://noticias.cabofrio.rj.gov.br/roupa-nova-embala-pre-reveillon-na-praia-do-forte-em-cabo-frio/' };
const SPR = { sourceLabel: 'Prefeitura de São Pedro da Aldeia (conferido em 14/12/2026)', sourceUrl: 'https://pmspa.rj.gov.br/reveillon-2027-em-sao-pedro-da-aldeia-tera-queima-de-fogos-e-tres-dias-de-shows/' };
const SPN = { sourceLabel: 'Prefeitura de São Pedro da Aldeia (conferido em 14/12/2026)', sourceUrl: 'https://pmspa.rj.gov.br/natal-em-sao-pedro-da-aldeia-tem-programacao-cultural-com-atracoes-ate-22-de-dezembro/' };
const BZ = { sourceLabel: `Calendário oficial de eventos da Prefeitura de Búzios (${CHECKED})`, sourceUrl: 'https://buzios.rj.gov.br/calendario-eventos' };

const ROWS: Row[] = [
  // Arraial do Cabo — Réveillon 2027 (horários ainda não divulgados)
  ['arraial-do-cabo', '2026-12-31', null, 'Réveillon 2027: Tuca Fernandes', 'musica', { ...ARR, locationName: 'Praia Grande', detailsTentative: true }],
  ['arraial-do-cabo', '2026-12-31', null, 'Réveillon 2027: ImaginaSamba', 'musica', { ...ARR, locationName: 'Monte Alto', detailsTentative: true }],
  ['arraial-do-cabo', '2026-12-31', null, 'Réveillon 2027: Arlindinho', 'musica', { ...ARR, locationName: 'Figueira', detailsTentative: true }],
  ['arraial-do-cabo', '2027-01-01', null, 'Felipe Araújo no Réveillon de Arraial', 'musica', { ...ARR, locationName: 'Praia Grande', detailsTentative: true }],
  ['arraial-do-cabo', '2027-01-02', null, 'Yan no Réveillon de Arraial', 'musica', { ...ARR, locationName: 'Praia Grande', detailsTentative: true }],
  // Cabo Frio — Réveillon 2027 (Prefeitura, 20/11)
  ['cabo-frio', '2026-12-29', null, 'Réveillon Cabo Frio: noite gospel', 'musica', { ...CF, locationName: 'Praia do Forte', detailsTentative: true, description: 'Abertura da programação do Réveillon 2027 na Praia do Forte: o encontro gospel Clamor Brasil, com Fernandinho e outros convidados. Horário ainda não divulgado.' }],
  ['cabo-frio', '2026-12-30', null, 'Roupa Nova no Réveillon de Cabo Frio', 'musica', { ...CF14, locationName: 'Praia do Forte', startTime: '22:00', detailsTentative: false }],
  ['cabo-frio', '2026-12-31', null, 'Zé Neto & Cristiano no Réveillon de Cabo Frio', 'musica', { ...CF, locationName: 'Praia do Forte', detailsTentative: true, isFeatured: true, description: 'Show da virada na Praia do Forte, com queima de fogos. No distrito de Tamoios: Di Propósito em 30/12, Dudu Nobre na virada e Fabinho em 01/01.' }],
  ['cabo-frio', '2027-01-01', null, 'Pixote no Réveillon de Cabo Frio (Sunset)', 'musica', { ...CF, locationName: 'Praia do Forte', detailsTentative: true }],
  ['cabo-frio', '2027-01-02', null, 'Jota Quest no Réveillon de Cabo Frio', 'musica', { ...CF, locationName: 'Praia do Forte', detailsTentative: true }],
  // Cabo Frio — Semana da Consciência Negra
  ['cabo-frio', '2026-11-25', '2026-11-29', 'Semana da Consciência Negra de Cabo Frio', 'cultura', { ...CFC, isFree: undefined, detailsTentative: false,
    description: 'Programação da Secretaria de Cultura em vários locais: Tamoios (25/11), Costa Azul Iate Clube (26/11) e Museu e Casa de Cultura José de Dome (27, 28 e 29/11). Em 28/11 acontece o Prêmio Mulheres Negras 2026. Confira horários e detalhes no Instagram da Secretaria.',
    locationName: 'Tamoios, Costa Azul Iate Clube e Museu e Casa de Cultura José de Dome' }],
  // Búzios
  ['buzios', '2026-11-26', '2026-11-29', 'Parafina', 'outros', { ...BZ, detailsTentative: true }],
  ['buzios', '2026-12-01', '2026-12-31', 'Natal de Luz de Búzios', 'festa', { ...BZ, detailsTentative: true }],
  ['buzios', '2026-12-06', null, 'Meia Maratona de Búzios', 'esporte', { ...BZ, detailsTentative: true }],
  ['buzios', '2026-12-11', '2026-12-12', 'Cantata de Natal de Búzios', 'cultura', { ...BZ, detailsTentative: true }],
  ['buzios', '2026-12-31', null, 'Réveillon 2027 All Inclusive — Bar dos Pescadores e Le Sancerre', 'festa', {
    source: 'admin', sourceLabel: `Divulgação do evento nos canais dos organizadores (${CHECKED}); ingressos em 2º lote`, sourceUrl: 'https://buzios.rj.gov.br/calendario-eventos',
    startTime: '21:00', endTime: '02:00', locationName: 'Porto da Barra, Búzios', priceText: 'Ingressos à venda (2º lote)', detailsTentative: false }],
  // São Pedro da Aldeia (conferido em 14/12/2026)
  ['sao-pedro-da-aldeia', '2026-12-10', '2027-01-06', 'Casa do Papai Noel de São Pedro da Aldeia', 'festa', { ...SPN, locationName: 'Casa da Cultura Gabriel Joaquim dos Santos, Centro', startTime: '16:00', endTime: '22:00', isFree: true, detailsTentative: false,
    scheduleNote: 'Das 16h às 22h; fechada em 24, 25 e 31/12 e em 01/01',
    description: 'Visitação gratuita na Av. Francisco Coelho Pereira, 255. Papai Noel de terça a domingo, das 19h às 22h; às terças, das 16h às 19h, horário reservado a crianças com TEA. Até 22/12 há apresentações de dança, música e teatro, como o Trio de Bonecas (15 e 19/12), a gala de balé (16/12), Clara e o Quebra-Nozes (17/12) e o Projeto Dançar é Viver (20/12).' }],
  ['sao-pedro-da-aldeia', '2026-12-31', null, 'Réveillon de São Pedro da Aldeia: Grande Rio e Swing e Simpatia', 'festa', { ...SPR, locationName: 'Praia do Centro', startTime: '21:00', detailsTentative: false,
    description: 'DJ às 21h, bateria da Grande Rio às 21h30, queima de fogos à meia-noite e Swing e Simpatia logo depois.' }],
  ['sao-pedro-da-aldeia', '2027-01-01', null, 'Noite gospel no Réveillon de São Pedro da Aldeia', 'musica', { ...SPR, locationName: 'Praia do Centro', startTime: '19:00', detailsTentative: false,
    description: 'Rebom às 19h, Cristo Soul às 20h30 e Samuel Eleotério às 22h.' }],
  ['sao-pedro-da-aldeia', '2027-01-02', null, 'Réveillon de São Pedro da Aldeia: Juliara Ghiner e Matheusinho', 'musica', { ...SPR, locationName: 'Praia do Centro', startTime: '21:00', detailsTentative: false,
    description: 'Encerramento da festa: DJ às 21h, Juliara Ghiner às 21h30 e Matheusinho à meia-noite.' }],
  // Saquarema
  ['saquarema', '2026-11-21', null, 'Natal de Luz de Saquarema', 'festa', { sourceLabel: `Imprensa: Correio da Manhã (${CHECKED})`, sourceUrl: 'https://correiodamanha.com.br', scheduleNote: 'Programação iniciada em 21/11; datas finais não divulgadas', detailsTentative: true }],
];

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
export const extraEventId = (title: string, start: string) => `varredura-${slug(title)}-${start}`;

export const OFFICIAL_EVENTS_EXTRA: AppEvent[] = ROWS.map(([cityId, start, end, title, category, extra]) => {
  const e: AppEvent = {
    id: extraEventId(title, start), title, category, startDate: start, ...(end ? { endDate: end } : {}),
    cityId, source: 'official', status: 'published', ...extra,
  } as AppEvent;
  Object.keys(e).forEach(k => (e as any)[k] === undefined && delete (e as any)[k]);
  return e;
});
