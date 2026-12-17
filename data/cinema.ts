/**
 * Cinema e shopping de Cabo Frio (Shopping Park Lagos).
 * Fonte da programação: site oficial do Cine Araújo (página do Multiplex Park Lagos).
 * É um retrato de UM dia: a página só mostra horários quando `day` é hoje (ver services/cinemaRules.ts).
 * Para atualizar: trocar `day`, `checkedAt` e `films` conforme o site oficial.
 */
export interface CinemaSession { room: string; kind: 'DUB' | 'LEG' | 'NAC'; format: string; times: string[]; inclusive?: boolean }
export interface CinemaFilm { title: string; rating: string; genre: string; duration: string; sessions: CinemaSession[]; /** Caminho da página do filme no site oficial, ex.: '16672/os-farofeiros-3' */ path?: string; /** Chamada editorial (nossa, a partir da sinopse oficial) */ hook?: string; /** Para quem é o filme */ forWho?: string }

const FILM_BASE = 'https://cinearaujo.com.br/multiplex-park-lagos/filme/';
/** Página do filme no site oficial; sem `path`, cai na programação geral. */
/** Pôster do filme, o mesmo que o site oficial do cinema exibe (CDN moviehub, id = número do `path`). */
export const posterUrl = (f: { path?: string }) => { const id = f.path?.split('/')[0]; return id ? `https://static3.moviehub.com.br/fotos/filmes/poster/${id}_medio.jpg` : null; };
export const filmUrl = (f: { path?: string }) => (f.path ? FILM_BASE + f.path : CINEMA.officialUrl);

export const SHOPPING = {
  name: 'Shopping Park Lagos',
  city: 'Cabo Frio',
  address: 'Rua Henrique Terra, 1700, Palmeiras, Cabo Frio',
  instagram: 'https://www.instagram.com/parklagos/',
  site: 'https://www.shoppingparklagos.com.br',
  hours: ['Segunda a sábado: 10h às 22h', 'Domingos e feriados: lojas das 13h às 21h'],
  hoursSource: 'Instagram oficial @parklagos',
};

export const CINEMA = {
  name: 'Cine Araújo Multiplex Park Lagos',
  officialUrl: 'https://cinearaujo.com.br/multiplex-park-lagos/programacao',
  notice: 'A programação de filmes, eventos especiais e shows está sujeita a alterações sem aviso prévio.',
};

const DAY_2026_11_28: CinemaFilm[] = [
    { title: 'Jogos Vorazes: Amanhecer na Colheita', path: '16097/jogos-vorazes-amanhecer-na-colheita', hook: 'Antes de Katniss, houve Haymitch. O filme volta à arena pelos olhos do jovem do Distrito 12 e mostra que os Jogos escondiam bem mais do que uma disputa entre jovens. Com Ralph Fiennes, Jesse Plemons, Maya Hawke e Glenn Close.', forWho: 'Fã de saga e de aventura', rating: '16', genre: 'Aventura', duration: '2h38', sessions: [
      { room: 'Sala 3', kind: 'DUB', format: 'Max Screen Laser', times: ['14:10', '17:20', '20:30'] },
      { room: 'Sala 5', kind: 'DUB', format: 'Premium', times: ['18:00'] },
      { room: 'Sala 5', kind: 'LEG', format: 'Premium', times: ['21:10'] },
      { room: 'Sala 4', kind: 'DUB', format: 'Max Screen Laser', times: ['21:30'] },
    ] },
    { title: 'Enfeitiçadas: Bem-vindos a Hexe', path: '16921/enfeiticadas-bem-vindos-a-hexe', hook: 'Uma adolescente desajeitada e a mãe perfeccionista descobrem que as manias das duas são, na verdade, poderes mágicos, e que existe um reino escondido esperando por elas.', forWho: 'Família com criança', rating: '10', genre: 'Animação', duration: '1h43', sessions: [
      { room: 'Sala 4', kind: 'DUB', format: 'Max Screen Laser', times: ['13:00'], inclusive: true },
      { room: 'Sala 6', kind: 'DUB', format: 'Premium', times: ['15:00'] },
      { room: 'Sala 4', kind: 'DUB', format: 'Max Screen Laser', times: ['16:50', '19:10'] },
    ] },
    { title: 'Os Farofeiros 3', path: '16672/os-farofeiros-3', hook: 'A turma embarca para o Caribe, na ilha de San Sábados, para o casamento de Anita. Tem confusão com a língua, com a moeda e com a imigração, e um segredo financeiro que ninguém quer contar à noiva.', forWho: 'Grupo de amigos, noite de risada', rating: '12', genre: 'Comédia', duration: '1h43', sessions: [
      { room: 'Sala 5', kind: 'NAC', format: 'Premium', times: ['13:00'] },
      { room: 'Sala 6', kind: 'NAC', format: 'Premium', times: ['17:20', '19:40'] },
      { room: 'Sala 1', kind: 'NAC', format: 'Laser', times: ['19:15'] },
    ] },
    { title: 'Entrando Numa Grande Fria', path: '16872/entrando-numa-grande-fria', hook: 'Ben Stiller e Robert De Niro estão de volta no quarto filme da franquia, desta vez com Ariana Grande no elenco. Comédia para quem quer sair rindo.', forWho: 'Casal ou turma que quer rir', rating: '12', genre: 'Comédia', duration: '1h45', sessions: [
      { room: 'Sala 1', kind: 'DUB', format: 'Laser', times: ['17:00', '21:30'] },
      { room: 'Sala 6', kind: 'DUB', format: 'Premium', times: ['22:00'] },
    ] },
    { title: 'Galinha Pintadinha: O Filme', path: '16929/galinha-pintadinha-o-filme', hook: 'Na Vila de Galinhas, uma cegonha atrapalhada troca o ovo do casal Galinha Pintadinha e Galo Carijó, e o susto vira aventura. Programa livre para os pequenos.', forWho: 'Criançada pequena', rating: 'Livre', genre: 'Animação', duration: '1h23', sessions: [
      { room: 'Sala 6', kind: 'NAC', format: 'Premium', times: ['13:10'] },
    ] },
    { title: 'Camisas Negras', path: '17769/camisas-negras', hook: 'Documentário que mistura ficção e liga mais de um século de história para olhar o racismo no futebol e na sociedade de hoje. Foi filmado em seis países.', forWho: 'Quem gosta de futebol e de documentário', rating: '12', genre: 'Documentário', duration: '1h36', sessions: [
      { room: 'Sala 1', kind: 'NAC', format: 'Laser', times: ['14:45'] },
    ] },
    { title: 'Eu Sou o Rocky', path: '17326/eu-sou-o-rocky', hook: 'Um ator fracassado escreve a história definitiva de um perdedor e luta pela chance de viver o papel da vida dele: Rocky Balboa.', forWho: 'Fã de cinema e de boxe', rating: '12', genre: 'Biografia', duration: '2h08', sessions: [
      { room: 'Sala 5', kind: 'DUB', format: 'Premium', times: ['15:20'] },
    ] },
];

const DAY_2026_12_12: CinemaFilm[] = [
    { title: 'Jogos Vorazes: Amanhecer na Colheita', path: '16097/jogos-vorazes-amanhecer-na-colheita', hook: 'Antes de Katniss, houve Haymitch. O filme volta à arena pelos olhos do jovem do Distrito 12 e mostra que os Jogos escondiam bem mais do que uma disputa entre jovens. Com Ralph Fiennes, Jesse Plemons, Maya Hawke e Glenn Close.', forWho: 'Fã de saga e de aventura', rating: '16', genre: 'Aventura', duration: '2h38', sessions: [
      { room: 'Sala 5', kind: 'DUB', format: 'Premium', times: ['15:20', '18:30', '21:40'] },
      { room: 'Sala 2', kind: 'DUB', format: 'Laser', times: ['16:50', '20:00'] },
      { room: 'Sala 4', kind: 'DUB', format: 'Max Screen Laser', times: ['21:00'] },
    ] },
    { title: 'Os Farofeiros 3', path: '16672/os-farofeiros-3', hook: 'A turma embarca para o Caribe, na ilha de San Sábados, para o casamento de Anita. Tem confusão com a língua, com a moeda e com a imigração, e um segredo financeiro que ninguém quer contar à noiva.', forWho: 'Grupo de amigos, noite de risada', rating: '12', genre: 'Comédia', duration: '1h43', sessions: [
      { room: 'Sala 5', kind: 'NAC', format: 'Premium', times: ['13:00'] },
      { room: 'Sala 1', kind: 'NAC', format: 'Laser', times: ['19:00', '21:15'] },
    ] },
    { title: 'Noite Ainda Mais Infeliz', path: '16903/noite-ainda-mais-infeliz', hook: 'David Harbour volta como o Papai Noel durão: sem os poderes mágicos, ele encara um chefão do crime que aterroriza os lojistas de um shopping.', forWho: 'Quem quer Natal com pancadaria', rating: '16', genre: 'Comédia', duration: '1h41', sessions: [
      { room: 'Sala 2', kind: 'DUB', format: 'Laser', times: ['14:20'] },
      { room: 'Sala 6', kind: 'DUB', format: 'Premium', times: ['22:00'] },
    ] },
    { title: 'Shrek (25º Aniversário)', path: '247/shrek-25o-aniversario', hook: 'O ogro que só queria sossego no pântano volta à tela grande para comemorar os 25 anos, ao lado do Burro e da princesa Fiona.', forWho: 'Família e quem cresceu com o filme', rating: 'Livre', genre: 'Fantasia', duration: '1h29', sessions: [
      { room: 'Sala 4', kind: 'DUB', format: 'Max Screen Laser', times: ['17:00', '19:00'] },
    ] },
    { title: 'One Piece: Aventura em Dobro', path: '17563/one-piece-aventura-em-dobro', hook: 'Sessão especial com dois longas do anime, Aventura na Ilha Espiral e O Reino de Chopper na Ilha dos Animais Estranhos, dublados.', forWho: 'Fã de One Piece', rating: '14', genre: 'Animação', duration: 'Duração não informada', sessions: [
      { room: 'Sala 6', kind: 'DUB', format: 'Premium', times: ['16:40'] },
    ] },
    { title: 'Homem-Aranha: Um (Novo) Novo Dia (Versão Estendida)', path: '16312/homem-aranha-um-novo-novo-dia-versao-estendida', hook: 'O relançamento traz cenas inéditas: Peter Parker mantém Nova York segura até que uma série de crimes incomuns o arrasta para um mistério maior.', forWho: 'Fã de super-herói', rating: '12', genre: 'Ação', duration: '2h25', sessions: [
      { room: 'Sala 1', kind: 'DUB', format: 'Laser', times: ['13:30'] },
    ] },
    { title: 'Entrando Numa Grande Fria', path: '16872/entrando-numa-grande-fria', hook: 'Ben Stiller e Robert De Niro estão de volta no quarto filme da franquia, desta vez com Ariana Grande no elenco. Comédia para quem quer sair rindo.', forWho: 'Casal ou turma que quer rir', rating: '12', genre: 'Comédia', duration: '1h45', sessions: [
      { room: 'Sala 6', kind: 'DUB', format: 'Premium', times: ['14:15'] },
    ] },
    { title: 'Enfeitiçadas: Bem-vindos a Hexe', path: '16921/enfeiticadas-bem-vindos-a-hexe', hook: 'Uma adolescente desajeitada e a mãe perfeccionista descobrem que as manias das duas são, na verdade, poderes mágicos, e que existe um reino escondido esperando por elas.', forWho: 'Família com criança', rating: '10', genre: 'Animação', duration: '1h43', sessions: [
      { room: 'Sala 4', kind: 'DUB', format: 'Max Screen Laser', times: ['14:40'] },
    ] },
    { title: 'Galinha Pintadinha: O Filme', path: '16929/galinha-pintadinha-o-filme', hook: 'Na Vila de Galinhas, uma cegonha atrapalhada troca o ovo do casal Galinha Pintadinha e Galo Carijó, e o susto vira aventura. Programa livre para os pequenos.', forWho: 'Criançada pequena', rating: 'Livre', genre: 'Animação', duration: '1h23', sessions: [
      { room: 'Sala 4', kind: 'NAC', format: 'Max Screen Laser', times: ['12:50'] },
    ] },
    { title: 'O Nascimento de Cristo: Zero D.C.', path: '17239/o-nascimento-de-cristo-zero-d-c', hook: 'O nascimento de Jesus contado como perseguição: o rei Herodes, vivido por Jim Caviezel, manda matar a criança e Maria luta para proteger o filho.', forWho: 'Quem gosta de histórias bíblicas', rating: '12', genre: 'Drama', duration: '1h45', sessions: [
      { room: 'Sala 1', kind: 'DUB', format: 'Laser', times: ['16:40'] },
    ] },
    { title: 'A Paixão de Cristo (Relançamento)', path: '17626/a-paixao-de-cristo-relancamento', hook: 'O filme de Mel Gibson sobre as últimas horas de Jesus, com Jim Caviezel, volta às salas. Tem cenas de violência intensa.', forWho: 'Quem quer rever um filme religioso marcante', rating: '18', genre: 'Drama', duration: '2h07', sessions: [
      { room: 'Sala 6', kind: 'DUB', format: 'Premium', times: ['19:20'] },
    ] },
];

/** 17/12: primeiro bloco ("Hoje") do site oficial do Cine Araújo. As datas seguintes ficaram de fora:
 *  a leitura da página não separa com segurança onde começa e termina cada dia. */
const s = (room: string, kind: CinemaSession['kind'], format: string, ...times: string[]): CinemaSession => ({ room, kind, format, times });
const on = (title: string, ...sessions: CinemaSession[]): CinemaFilm => ({ ...[...DAY_2026_12_12, ...DAY_2026_11_28].find(f => f.title === title)!, sessions });
const DAY_2026_12_17: CinemaFilm[] = [
    { title: 'Vingadores: Doutor Destino', path: '15049/vingadores-doutor-destino', hook: 'Heróis de três universos diferentes são jogados num confronto mortal contra uma ameaça diferente de tudo o que já viveram. Com Robert Downey Jr., Chris Hemsworth, Pedro Pascal e Anthony Mackie.', forWho: 'Fã de super-herói e de ação', rating: '14', genre: 'Aventura', duration: '2h45', sessions: [
      s('Sala 3', 'DUB', 'Max Screen Laser', '10:45', '17:15', '20:30', '23:40'),
      s('Sala 3', 'DUB', 'Max Screen Laser 3D', '14:00'),
      s('Sala 2', 'DUB', 'Laser', '11:30', '15:00', '18:15', '21:30'),
      s('Sala 6', 'DUB', 'Premium', '12:00', '15:20', '18:40'),
      s('Sala 6', 'LEG', 'Premium', '22:00'),
      s('Sala 4', 'DUB', 'Max Screen Laser', '12:30', '15:45', '19:00', '22:15'),
      s('Sala 5', 'DUB', 'Premium', '13:10', '16:20', '19:30', '22:40'),
      s('Sala 1', 'DUB', 'Laser', '17:00', '23:25'),
    ] },
    { title: 'Duna: Parte Três', path: '16894/duna-parte-tres', hook: 'Quase duas décadas depois de tomar o Império, Paul Atreides encara o preço do próprio poder, entre visões de colapso, traições e uma grande conspiração. Com Timothée Chalamet e Zendaya.', forWho: 'Fã de ficção científica e da saga', rating: '14', genre: 'Ficção-científica', duration: '2h20', sessions: [
      s('Sala 1', 'DUB', 'Laser', '13:40', '20:20'),
    ] },
    on('Os Farofeiros 3', s('Sala 1', 'NAC', 'Laser', '11:20')),
];

/**
 * Retrato da programação. `days` guarda os horários por dia (AAAA-MM-DD), só dos dias conferidos no site oficial.
 * `week` é a lista de filmes em cartaz na semana (sem horários), usada quando o dia de hoje não foi conferido.
 * A página nunca mostra horário de um dia que não está em `days`.
 */
export const CINEMA_SNAPSHOT: { checkedAt: string; days: Record<string, CinemaFilm[]>; week: Pick<CinemaFilm, 'title' | 'rating' | 'genre' | 'duration' | 'path' | 'hook' | 'forWho'>[] } = {
  checkedAt: '2026-12-17T09:25:00-03:00',
  days: { '2026-11-28': DAY_2026_11_28, '2026-12-17': DAY_2026_12_17 },
  // Galinha Pintadinha não tem sessão hoje, mas segue em cartaz nas próximas datas da página oficial.
  week: [...DAY_2026_12_17, ...DAY_2026_11_28.filter(f => f.title === 'Galinha Pintadinha: O Filme')].map(({ title, rating, genre, duration, path, hook, forWho }) => ({ title, rating, genre, duration, path, hook, forWho })),
};

/** Eventos do shopping: só entra o que foi conferido numa fonte oficial. */
export interface ShoppingEvent { id: string; title: string; text: string; source: string; sourceLabel: string; checkedAt: string }
export const SHOPPING_EVENTS: ShoppingEvent[] = [
  {
    id: 'natal-papai-noel',
    title: 'Natal no Park Lagos: foto com o Papai Noel',
    text: 'O shopping publicou um guia com os detalhes para tirar a foto com o Papai Noel. Dias, horários e regras estão no post oficial.',
    source: 'https://www.instagram.com/p/DgP2Cm0M5KQ/',
    sourceLabel: 'Instagram @parklagos, 27/11/2026',
    checkedAt: '2026-11-28',
  },
];
