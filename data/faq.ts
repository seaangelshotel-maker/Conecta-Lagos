/**
 * Perguntas e respostas públicas do Lagos GO (para pessoas, Google e assistentes de IA).
 *
 * Regras desta base:
 * - Só informação estável (geografia, vocação de cada praia, como o Lagos GO funciona).
 * - Nada de preço, taxa, horário ou regra que mude: nesses casos a resposta manda conferir na fonte oficial.
 * - Texto original, em português do Brasil, sem copiar terceiros.
 * - Fatos que mudam (regras de ilhas, acesso de carro, taxas municipais, pedágio) ficam em "confira com o órgão".
 * Revisar a cada trimestre (FAQ_REVIEWED).
 */

export interface FaqItem { q: string; a: string }

export interface FaqTopic {
  slug: string;
  title: string;
  /** Texto curto para o resultado do Google (até ~160 caracteres). */
  description: string;
  intro: string;
  /** Páginas do app que complementam o assunto. */
  links: { label: string; path: string }[];
  items: FaqItem[];
}

export const FAQ_REVIEWED = '2026-11-28';

export const FAQ_TOPICS: FaqTopic[] = [
  {
    slug: 'lagos-go',
    title: 'O que é o Lagos GO e como usar',
    description: 'O que é o Lagos GO, para que serve, como usar os cupons, se é grátis e como reservar passeios na Região dos Lagos (RJ).',
    intro: 'Respostas diretas sobre o Lagos GO, o guia e aplicativo da Região dos Lagos.',
    links: [{ label: 'Descobrir lugares', path: '/descubra' }, { label: 'Passeios', path: '/passeios' }, { label: 'Eventos', path: '/eventos' }],
    items: [
      { q: 'O que é o Lagos GO?', a: 'O Lagos GO é um guia e aplicativo da Região dos Lagos, no Rio de Janeiro. Ele reúne em um só lugar lugares conferidos, passeios, restaurantes, hospedagens, agenda de eventos, programação de cinema e cupons de desconto em Arraial do Cabo, Cabo Frio e Búzios, além de outras cidades da região.' },
      { q: 'Para que serve o Lagos GO?', a: 'Para quem vai viajar ou mora na região e quer decidir rápido: onde ir, o que fazer, onde comer, onde ficar, o que está acontecendo no fim de semana e como economizar com cupons de empresas parceiras. A ideia é substituir a busca em vários sites e perfis por informação conferida num só lugar.' },
      { q: 'O Lagos GO é gratuito?', a: 'Sim. Usar o site e o aplicativo para pesquisar lugares, ver eventos e consultar cupons não tem custo para o visitante. Quem paga um valor fixo são as empresas que querem ter ficha completa e destaque.' },
      { q: 'O Lagos GO tem aplicativo para Android e iPhone?', a: 'Há aplicativo para Android na Google Play, com o nome Lagos GO. No iPhone, abra lagosgo.com.br no navegador: o site funciona como aplicativo e pode ser instalado na tela inicial pela página Instalar.' },
      { q: 'Como funcionam os cupons de desconto?', a: 'Empresas parceiras publicam cupons na própria ficha. Você abre o lugar, vê a oferta com a regra e a validade e apresenta o cupom no estabelecimento. Cada cupom tem condições próprias, então vale ler a regra antes de ir.' },
      { q: 'O Lagos GO cobra comissão das empresas?', a: 'Não. O modelo é de valor fixo por plano: a empresa paga o plano e fica com 100% do que vender ao cliente. Nenhuma porcentagem é cobrada sobre reservas ou pedidos.' },
      { q: 'As informações dos lugares são confiáveis?', a: 'O cadastro segue um padrão: nome, endereço, telefone, horário, canal oficial e comodidades precisam ter fonte conferida e data de conferência. Dado que não foi confirmado fica de fora, em vez de ser chutado.' },
      { q: 'Como reservar um passeio de barco ou mergulho?', a: 'Na página de passeios você vê as datas com vaga e envia o pedido de reserva. Os passeios são operados pela Guida Trips, agência ligada ao Lagos GO, e a confirmação segue as regras de cada saída.' },
      { q: 'Como colocar minha empresa no Lagos GO?', a: 'Pela página de planos para empresas, onde ficam os valores, o que cada plano inclui e como falar com a equipe. O cadastro passa por conferência antes de aparecer no guia.' },
      { q: 'O Lagos GO mostra a programação do cinema de Cabo Frio?', a: 'Sim. A página de cinema mostra os filmes em cartaz no Cine Araújo do Shopping Park Lagos, com pôster, resumo e link para o site oficial do cinema, que é onde se compram os ingressos.' },
      { q: 'Como saber o que acontece de evento na Região dos Lagos?', a: 'A agenda de eventos reúne shows, festivais, feiras, esportes e programação das cidades da região, com data, local e fonte. Ela é atualizada com frequência, mas sempre vale confirmar com o organizador antes de sair de casa.' },
    ],
  },
  {
    slug: 'arraial-do-cabo',
    title: 'Arraial do Cabo: perguntas e respostas para planejar a viagem',
    description: 'Dúvidas de quem vai a Arraial do Cabo: melhores praias, quantos dias ficar, passeios de barco, mergulho, sem carro, chuva e criança.',
    intro: 'O que mais se pergunta antes de ir a Arraial do Cabo, respondido sem enrolação.',
    links: [{ label: 'Arraial do Cabo no Lagos GO', path: '/arraial-do-cabo' }, { label: 'Passeios', path: '/passeios' }],
    items: [
      { q: 'O que fazer em Arraial do Cabo?', a: 'Os clássicos são os passeios de barco e escuna pelas praias e ilhas, o mergulho (inclusive o de batismo para quem nunca mergulhou), as caminhadas até mirantes e praias como a do Forno e as Prainhas do Pontal do Atalaia, e o pôr do sol. Também compensa passear pelo centro, comer peixe e frutos do mar e circular entre as praias urbanas.' },
      { q: 'Quais são as melhores praias de Arraial do Cabo?', a: 'Depende do que você procura. Praia Grande é grande e estruturada, a Praia dos Anjos é calma e boa para quem quer sossego, a Praia do Forno é famosa pela água clara e pela caminhada, e as Prainhas do Pontal do Atalaia têm a água mais procurada para foto e mergulho de superfície. Para quem tem criança, as praias mais protegidas costumam ser as da enseada.' },
      { q: 'Por que a água de Arraial do Cabo é tão azul e transparente?', a: 'Por causa do fenômeno da ressurgência: ventos empurram a água quente da superfície e trazem para cima uma água mais fria e rica em nutrientes. O resultado é água muito clara e mais fria que a de outros pontos do litoral, e uma região de mar muito piscoso.' },
      { q: 'Quantos dias ficar em Arraial do Cabo?', a: 'Dois a três dias bastam para um roteiro completo: um dia para um passeio de barco, um para praias a pé e um de folga ou mergulho. Dá para fazer bate e volta saindo do Rio ou de Cabo Frio, mas o dia fica corrido e você aproveita menos.' },
      { q: 'Dá para ir a Arraial do Cabo sem carro?', a: 'Dá. Há ônibus entre Rio de Janeiro, Cabo Frio e Arraial do Cabo, e dentro da cidade o centro, o porto e várias praias ficam perto uns dos outros. Para pontos mais distantes você usa táxi, aplicativo, transporte local ou entra em um passeio com saída organizada.' },
      { q: 'Preciso saber nadar para fazer mergulho em Arraial?', a: 'O mergulho de batismo é feito com acompanhamento de instrutor e equipamento, mas cada operadora tem seus critérios de saúde e segurança. Pergunte antes de reservar e informe qualquer problema de saúde: é regra básica de segurança.' },
      { q: 'O que fazer em Arraial do Cabo quando chove?', a: 'A região é conhecida por ter menos chuva que boa parte do Estado do Rio, mas ela acontece. Nos dias fechados vale ficar com restaurantes, o centro histórico, o Museu Oceanográfico e programas de Cabo Frio, como o cinema. Passeios de barco costumam ser remarcados ou cancelados por condição do mar, então confirme com o operador.' },
      { q: 'Qual a melhor época para ir a Arraial do Cabo?', a: 'Verão (dezembro a março) é a alta temporada: calor, mar movimentado, preços e lotação maiores. Fora dela, abril a junho e agosto a setembro costumam ter mais tranquilidade e menos fila, com bons dias de sol. Em qualquer época, verifique a previsão e o vento antes de fechar passeio de barco.' },
      { q: 'Arraial do Cabo é bom para ir com criança?', a: 'É. Há praias de enseada com mar mais calmo, passeios curtos e vários restaurantes com cardápio para família. Escolha saídas de barco com horário compatível com a rotina da criança e leve proteção solar, chapéu e água.' },
      { q: 'É seguro ir a Arraial do Cabo?', a: 'Como em qualquer destino turístico movimentado, vale cuidar dos pertences, não deixar objetos à vista no carro e preferir ruas e praias com movimento à noite. Contrate passeios de empresas com cadastro e embarcação regularizada.' },
      { q: 'Preciso pagar alguma taxa para entrar em Arraial do Cabo ou em suas praias?', a: 'A cidade pode cobrar taxas municipais e há áreas de proteção com regras próprias. Valores e regras mudam, então confira no site da Prefeitura de Arraial do Cabo antes de viajar. O Lagos GO não repete valores que mudam para não passar informação velha.' },
      { q: 'Como chegar a Arraial do Cabo saindo do Rio de Janeiro?', a: 'Por estrada, em mais ou menos duas horas e meia a três horas, dependendo do trânsito, passando por Niterói e pela Região dos Lagos. Também há ônibus rodoviário do Rio até Cabo Frio e Arraial. Em feriado e fim de semana de verão, o trânsito aumenta bastante: saia cedo.' },
      { q: 'Posso visitar a Ilha do Farol?', a: 'A Ilha do Farol tem regras de visitação da Marinha e do meio ambiente que já mudaram mais de uma vez. Para saber se pode ir e como, pergunte à operadora do passeio e consulte as fontes oficiais antes de contar com ela no roteiro.' },
    ],
  },
  {
    slug: 'cabo-frio',
    title: 'Cabo Frio: perguntas e respostas para planejar a viagem',
    description: 'O que fazer em Cabo Frio, melhores praias, passeio de barco, dias de chuva, centro histórico e como chegar do Rio de Janeiro.',
    intro: 'Dúvidas frequentes de quem vai a Cabo Frio, com respostas diretas.',
    links: [{ label: 'Cabo Frio no Lagos GO', path: '/cabo-frio' }, { label: 'Cinema e shopping', path: '/cinema' }],
    items: [
      { q: 'O que fazer em Cabo Frio?', a: 'Curtir a Praia do Forte, passear de barco pelo Canal Itajuru e pelas praias, conhecer o centro histórico e o Forte São Mateus, comer na orla e na área do canal, fazer compras na Passagem e aproveitar as praias de Peró, Conchas e Foguete. Para dia de chuva, o cinema e o shopping são alternativa.' },
      { q: 'Qual a melhor praia de Cabo Frio?', a: 'A Praia do Forte é a mais famosa: areia clara e extensa, boa estrutura e muito movimento. Peró agrada quem quer mais espaço e natureza, Conchas é popular entre mergulhadores e famílias, e Foguete tem fama de mar mais forte, procurada por quem gosta de ondas.' },
      { q: 'Cabo Frio ou Arraial do Cabo: qual escolher?', a: 'Cabo Frio é uma cidade maior, com mais opções de hospedagem, restaurantes, comércio e vida noturna, e boa base para a região. Arraial é menor, mais focada em mar, mergulho e passeios de barco. Muita gente se hospeda em uma e visita a outra, pois ficam a poucos minutos.' },
      { q: 'Dá para ir a Cabo Frio sem carro?', a: 'Dá. Cabo Frio é um dos principais destinos de ônibus rodoviário a partir do Rio de Janeiro e tem transporte urbano, táxis e aplicativos. Para praias mais afastadas, como Peró, o deslocamento é maior, então planeje o trajeto.' },
      { q: 'Cabo Frio é boa para ir com criança?', a: 'Sim. A cidade tem praias com estrutura, passeios curtos de barco, parques e shopping com cinema. A Praia do Forte costuma ser a mais usada por famílias.' },
      { q: 'O que fazer em Cabo Frio quando chove?', a: 'Cinema no Shopping Park Lagos, passeios pelo centro e museus, restaurantes e compras. A programação do cinema está na página de cinema do Lagos GO, com link para o site oficial.' },
      { q: 'Qual a melhor época para ir a Cabo Frio?', a: 'Verão é a alta temporada, com lotação e preços mais altos, principalmente em réveillon, carnaval e feriados. Em outras épocas há menos gente, mais disponibilidade de hospedagem e dias bons de praia. Sempre veja a previsão antes de contratar passeios de barco.' },
      { q: 'Como chegar a Cabo Frio saindo do Rio de Janeiro?', a: 'De carro, em torno de duas horas a duas horas e meia sem trânsito, pelas rodovias que atravessam a Região dos Lagos, com trechos de pedágio. De ônibus, há saídas frequentes da rodoviária Novo Rio. Em sexta-feira de feriado e domingo à tarde, espere filas.' },
      { q: 'Onde ficar em Cabo Frio?', a: 'Depende do perfil. Perto da Praia do Forte e do centro você anda a pé até restaurantes e orla. Em bairros mais afastados costuma haver mais silêncio e preço menor. No Lagos GO você filtra hospedagens por cidade e comodidades, como café da manhã, estacionamento e ar-condicionado.' },
      { q: 'Existe cinema em Cabo Frio?', a: 'Sim, o Cine Araújo, no Shopping Park Lagos. A programação muda toda semana e fica em lagosgo.com.br/cinema, com a chamada de cada filme e o link para o site oficial.' },
    ],
  },
  {
    slug: 'buzios',
    title: 'Búzios: perguntas e respostas para planejar a viagem',
    description: 'Dúvidas sobre Búzios: melhores praias, Rua das Pedras, passeio de escuna, quantos dias ficar, se é caro e como chegar do Rio de Janeiro.',
    intro: 'O que mais se pergunta antes de ir a Armação dos Búzios, respondido com objetividade.',
    links: [{ label: 'Búzios no Lagos GO', path: '/buzios' }, { label: 'Passeios', path: '/passeios' }],
    items: [
      { q: 'O que fazer em Búzios?', a: 'Passear pela Rua das Pedras e pela Orla Bardot, ver o pôr do sol, fazer passeio de escuna ou barco pelas praias e ilhas, conhecer praias como Ferradura, Geribá e João Fernandes, e comer bem na região central. Búzios tem muitas opções de bares, restaurantes e vida noturna.' },
      { q: 'Quais são as melhores praias de Búzios?', a: 'Ferradura é uma enseada tranquila e boa para família. Geribá é ampla e animada, procurada por quem gosta de movimento e surfe. João Fernandes e João Fernandinho são praias de águas claras e bastante frequentadas. Azeda e Azedinha têm fama de beleza e são mais fechadas. Brava atrai quem quer mar mais aberto.' },
      { q: 'Quantos dias ficar em Búzios?', a: 'Três dias dão tempo de um passeio de barco, de visitar três ou quatro praias e de passar uma noite na Rua das Pedras. Dois dias servem para um bate e volta esticado.' },
      { q: 'Búzios é cara?', a: 'Búzios tem fama de destino de preço mais alto, principalmente na alta temporada, no réveillon e no carnaval. Dá para reduzir custos viajando em baixa temporada, comparando hospedagem em bairros diferentes, comendo em restaurantes fora do circuito mais turístico e usando cupons de parceiros.' },
      { q: 'Dá para ir a Búzios sem carro?', a: 'Dá. Há ônibus do Rio e de Cabo Frio até Búzios, e dentro da cidade você usa táxi, aplicativo, vans e transporte local. Algumas praias ficam longe umas das outras, então um passeio de barco ajuda a ver várias de uma vez.' },
      { q: 'Como chegar a Búzios saindo do Rio de Janeiro?', a: 'De carro, em torno de duas horas e meia a três, dependendo do trânsito. De ônibus, há linhas diretas da rodoviária Novo Rio. Em feriados prolongados e domingo à tarde, o trânsito de volta costuma ser pesado.' },
      { q: 'Qual a melhor época para ir a Búzios?', a: 'Alta temporada é de dezembro a março, com praias cheias e preços maiores. Em meses fora do verão há menos gente e mais disponibilidade. A cidade tem programação o ano inteiro, mas bares e eventos são mais intensos nos fins de semana e feriados.' },
      { q: 'O que fazer em Búzios quando chove?', a: 'Restaurantes, cafés, lojas e galerias da região central, spas e hotéis com estrutura, além de programas em Cabo Frio, como o cinema. Passeios de barco são cancelados ou remarcados conforme o mar, então confirme com a operadora.' },
      { q: 'Búzios é boa para ir com criança?', a: 'É. Praias como Ferradura têm mar mais calmo e boa estrutura, e os passeios de barco curtos agradam as crianças. Em horários de pico a Rua das Pedras fica cheia, então vá com calma e cedo.' },
      { q: 'Há taxa para visitar Búzios?', a: 'Algumas cidades turísticas cobram taxas ou contribuições locais, e isso muda com o tempo. Verifique no site da Prefeitura de Armação dos Búzios antes de viajar. O Lagos GO não publica valores que mudam, para não informar errado.' },
    ],
  },
  {
    slug: 'regiao-dos-lagos',
    title: 'Região dos Lagos: perguntas e respostas para planejar a viagem',
    description: 'Região dos Lagos (RJ): quais cidades visitar, melhor época, como chegar do Rio, quantos dias ficar, o que fazer na chuva e como economizar.',
    intro: 'Respostas gerais sobre a Região dos Lagos, para quem ainda decide para onde ir.',
    links: [{ label: 'Descobrir lugares', path: '/descubra' }, { label: 'Mapa', path: '/map' }, { label: 'Eventos', path: '/eventos' }],
    items: [
      { q: 'O que é a Região dos Lagos?', a: 'É um conjunto de cidades do litoral leste do Estado do Rio de Janeiro, conhecido por praias, lagoas, sol e mar claro. As mais procuradas por turistas são Arraial do Cabo, Cabo Frio e Armação dos Búzios, e a região inclui também cidades como Araruama, Iguaba Grande, São Pedro da Aldeia e Saquarema.' },
      { q: 'Quais as melhores cidades da Região dos Lagos para visitar?', a: 'Arraial do Cabo é a escolha para mar claro e passeios de barco. Cabo Frio combina praias, centro histórico e estrutura de cidade. Búzios agrada quem quer charme, gastronomia e vida noturna. Saquarema é referência para quem gosta de surfe, e as cidades da lagoa, como Araruama e Iguaba, são tranquilas e mais baratas.' },
      { q: 'Qual a melhor época para ir à Região dos Lagos?', a: 'A região tem sol durante boa parte do ano e chove menos que muitas partes do Estado. Verão é alta temporada, com mais calor, lotação e preços. Outono e início do inverno costumam ser agradáveis, com praias mais vazias, embora o mar possa estar mais frio.' },
      { q: 'Como chegar à Região dos Lagos saindo do Rio de Janeiro?', a: 'De carro pela Ponte Rio–Niterói e rodovias que levam à região, com trechos de pedágio. De ônibus, a partir da rodoviária Novo Rio, até Cabo Frio, Arraial do Cabo, Búzios e outras cidades. Também existe aeroporto em Cabo Frio, com voos limitados. Em feriados e domingos, espere trânsito.' },
      { q: 'Quantos dias ficar na Região dos Lagos?', a: 'Para conhecer Arraial, Cabo Frio e Búzios com calma, planeje de quatro a sete dias. Com um fim de semana, escolha uma cidade principal e uma visita rápida a outra.' },
      { q: 'Dá para viajar pela Região dos Lagos sem carro?', a: 'Dá, principalmente entre Cabo Frio, Arraial do Cabo e Búzios, que têm ônibus e transporte local. Para praias distantes e cidades menores, carro ou aplicativo facilitam bastante.' },
      { q: 'O que fazer na Região dos Lagos quando chove?', a: 'Cinema em Cabo Frio, restaurantes e cafés, compras, museus, spas e eventos cobertos. A agenda do Lagos GO mostra o que acontece em cada dia.' },
      { q: 'Como economizar na Região dos Lagos?', a: 'Viaje fora de feriados e do verão, compare hospedagens em bairros diferentes, use cupons de empresas parceiras, feche passeios com antecedência quando houver vaga e coma em restaurantes fora do trecho mais turístico. O Lagos GO reúne cupons e fichas completas para facilitar essa comparação.' },
      { q: 'Qual cidade da Região dos Lagos é melhor para ir com criança?', a: 'Cabo Frio, Arraial do Cabo e Búzios têm opções para família, com praias de mar calmo, passeios curtos e restaurantes preparados para crianças. As cidades da lagoa também são tranquilas para crianças pequenas.' },
      { q: 'A Região dos Lagos tem agenda de eventos?', a: 'Sim, com shows, festivais, feiras, esportes e eventos culturais. A agenda do Lagos GO reúne as datas e os locais, e informa a fonte para você confirmar com o organizador.' },
      { q: 'Existe cupom de desconto para a Região dos Lagos?', a: 'Sim. O Lagos GO reúne cupons de restaurantes e hospedagens parceiras, que você encontra na ficha de cada lugar, com regra e validade.' },
    ],
  },
  {
    slug: 'passeios-e-roteiros',
    title: 'Passeios e roteiros na Região dos Lagos: dúvidas comuns',
    description: 'Passeio de barco, escuna, mergulho, trilhas e roteiros na Região dos Lagos: o que levar, o que muda com o clima e como escolher.',
    intro: 'Perguntas de quem está escolhendo passeio ou montando roteiro.',
    links: [{ label: 'Passeios', path: '/passeios' }, { label: 'Eventos', path: '/eventos' }],
    items: [
      { q: 'Qual o melhor passeio de barco em Arraial do Cabo?', a: 'O mais procurado é o passeio que passa por várias praias e pontos de parada para banho, como a Gruta Azul, quando as condições do mar permitem. A escolha depende de tempo, orçamento e se você prefere embarcação maior ou menor.' },
      { q: 'O que levar para um passeio de barco?', a: 'Protetor solar, chapéu, toalha, roupa de banho, água, uma troca de roupa seca e dinheiro ou cartão para extras. Quem enjoa deve consultar a operadora e se preparar antes. Leve capa para o celular se for fazer fotos perto da água.' },
      { q: 'O passeio de barco é cancelado se o mar estiver ruim?', a: 'Pode ser. O comandante decide por segurança, conforme vento, ondas e normas da Marinha. Em geral a operadora remarca ou devolve conforme suas regras, então confirme a política antes de reservar.' },
      { q: 'Como escolher uma operadora confiável de passeios?', a: 'Procure empresa com cadastro regular, embarcação com equipamentos de segurança, informação clara de saída e retorno, regras de cancelamento por escrito e avaliações de clientes. Desconfie de preço muito abaixo do mercado e de oferta de rua sem identificação.' },
      { q: 'Tem passeio para quem tem mobilidade reduzida?', a: 'Depende da embarcação e do tipo de passeio. Pergunte antes à operadora, informe a necessidade e confirme o embarque e o desembarque, que costumam ser o ponto mais crítico.' },
      { q: 'Posso fazer mergulho sem experiência?', a: 'Sim, no mergulho de batismo, com instrutor, equipamento e explicação antes de entrar na água. Há critérios de saúde e idade que variam por operadora.' },
      { q: 'Qual o melhor horário para passeios e fotos?', a: 'De manhã costuma haver menos vento e menos gente. No fim da tarde a luz é mais bonita, mas o mar pode estar mais agitado. Veja a previsão no dia.' },
      { q: 'Como montar um roteiro de três dias na região?', a: 'Um modelo simples: dia 1 em Cabo Frio, com praia e centro; dia 2 em Arraial do Cabo, com passeio de barco e uma praia a pé; dia 3 em Búzios, com Rua das Pedras e duas praias. Ajuste conforme a cidade em que você ficar hospedado e a previsão do tempo.' },
    ],
  },
];

export const faqTopicBySlug = (slug: string) => FAQ_TOPICS.find(t => t.slug === slug);
export const FAQ_SLUGS = FAQ_TOPICS.map(t => t.slug);
export const faqCount = () => FAQ_TOPICS.reduce((n, t) => n + t.items.length, 0);

/** Dados estruturados FAQPage (schema.org) de um assunto. */
export const faqJsonLd = (topic: FaqTopic) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  inLanguage: 'pt-BR',
  mainEntity: topic.items.map(i => ({ '@type': 'Question', name: i.q, acceptedAnswer: { '@type': 'Answer', text: i.a } })),
});
