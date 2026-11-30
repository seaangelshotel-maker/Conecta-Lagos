/**
 * Revisão das matérias padrão do Feed (29/11/2026).
 * Os textos originais citavam lugares, regras e eventos que não existem ou estavam desatualizados.
 * Cada revisão só entra se a matéria ainda tem o texto antigo (marcador); se o Yuri já editou, nada é sobrescrito.
 * Fontes conferidas: docs/AUDITORIA_MATERIAS.md.
 */
import type { BlogPost } from '../types';

export type PostRevision = { id: string; marker: RegExp; patch: Partial<BlogPost> };

/** Matérias padrão removidas: eram eventos ou notícias inventados. Nunca voltam. */
export const REMOVED_SEED_IDS = ['festival-bossa-jazz', 'festas-luau-praia', 'nova-orla-prainha', 'surf-praia-forte-campeonato'];

export const POST_REVISIONS: PostRevision[] = [
  {
    id: 'cafes-charme-centro',
    marker: /Café do Canal|Santo Grão das Ondas|menos óbvia do roteiro/,
    patch: {
      excerpt: 'Cafeterias reais do Centro e da Praia dos Anjos para uma pausa com espresso, bolo caseiro e gelato depois de um dia inteiro de praia em Arraial do Cabo.',
      content: `Depois de um dia inteiro de praia, a pausa para o café é um dos melhores programas de Arraial. Estes são lugares que existem e estão em atividade, espalhados entre o Centro e a Praia dos Anjos. Horários mudam com a temporada, então vale conferir no Instagram do local antes de ir.

## Cafés no Centro

### Borogodó Gelato e Café
Fica na Rua Antônio Souza Teixeira, 19B, no Centro. A casa mistura gelato artesanal com café: espresso, cappuccino e coado, além de pão artesanal, sanduíches e opções de brunch.

### Cafeteria Vó Aurora Almenara
Na Avenida Getúlio Vargas, 19, Loja A. A cafeteria serve bolos caseiros, café coado e espresso.

### Doce Home Café
No Centro, na Avenida Governador Leonel de Moura Brizola, 7, loja 02. Café e acompanhamentos doces, com decoração que lembra casa de vó.

### Coffee Shop Tabacaria
Na Rua Fernando Mello, 51, no Centro.

## Cafés perto da Praia dos Anjos

### Café Bistro Arraial
Na Rua Ezer Teixeira de Mello, 2, na Praia dos Anjos.

### Arcanjos Blue Sunset
Na Rua Santa Cruz, 3 e 5, na Praia dos Anjos. Tem vista panorâmica do mar e serve café e espresso junto com o cardápio do restaurante.

### Be Happy Sorveteria e Cafeteria
Na Rua Vera Cruz, 2, perto da Praia dos Anjos. Sorveteria e cafeteria na mesma casa.`,
    },
  },
  {
    id: 'roteiro-3-dias-paraiso',
    marker: /Flávia Alessandra/,
    patch: {
      excerpt: 'Um roteiro de três dias com os passeios e praias que mais valem em Arraial do Cabo: barco, Prainhas do Pontal, Praia do Forno, Praia Grande e mirantes.',
      content: `Arraial do Cabo tem mar de cor caribenha, praias de acesso por barco ou trilha e fama de melhor lugar para mergulho do Brasil. Este roteiro organiza três dias sem correria. Confira horários e regras de acesso antes de ir, porque eles mudam.

## Dia 1: passeio de barco e Praia do Forno

### Passeio de barco pela Praia do Farol
Os barcos saem da Praia dos Anjos. Os roteiros costumam passar pela Praia do Farol, na Ilha do Cabo Frio, área de reserva da Marinha, pela Gruta Azul e pela Fenda de Nossa Senhora, e param nas Prainhas do Pontal do Atalaia e na Praia do Forno. A Gruta Azul e a Fenda são vistas do barco.

### Praia do Forno
Dá para chegar de barco ou por trilha curta a partir da Praia dos Anjos, com cerca de 600 metros. No caminho há um mirante com vista da praia.

## Dia 2: Prainhas do Pontal do Atalaia e mergulho

### Prainhas do Pontal do Atalaia
O acesso é pela escadaria de madeira, uma das imagens mais famosas da cidade. Hoje carros particulares não entram na área: a prefeitura orienta ir a pé, de táxi ou aplicativo, ou de barco-táxi saindo da Praia dos Anjos.

### Mergulho
Arraial é o Capital Nacional do Mergulho, título dado por lei federal em 2023. Para quem nunca mergulhou, as operadoras locais oferecem batismo.

## Dia 3: Praia Grande e trilhas

### Praia Grande
Uma das praias de mais fácil acesso da cidade, com quiosques e vista da Ilha do Cabo Frio. É também um dos pontos mais procurados para ver o pôr do sol.

### Mirante da Cabocla
A trilha entre a Prainha e a Praia do Forno passa pelo Morro da Cabocla, com mirante de vista ampla do mar. A dificuldade é média e fácil.`,
    },
  },
  {
    id: 'passeio-barco-secreto',
    marker: /Fenda do Nefilim/,
    patch: {
      title: 'Passeio de Barco em Arraial do Cabo: o que esperar de cada parada',
      excerpt: 'Saída pela Praia dos Anjos, Praia do Farol, Gruta Azul, Fenda de Nossa Senhora, Prainhas e Praia do Forno: o que se vê e o que muda de passeio para passeio.',
      content: `O passeio de barco é o programa mais procurado de Arraial do Cabo. Os barcos saem da Praia dos Anjos e o roteiro completo costuma levar cerca de quatro horas. Ordem das paradas, tempo em cada uma e preço variam de operadora para operadora, então pergunte antes de embarcar.

## As paradas mais comuns

### Praia do Farol
Fica na Ilha do Cabo Frio, dentro de área de reserva da Marinha, e só se chega de barco. O acesso é limitado a um número de visitantes por vez, e por isso o tempo na ilha é controlado.

### Gruta Azul
Faz parte do passeio, mas costuma ser apenas avistada do barco. Quem faz o passeio comum geralmente não vê o efeito de luz dentro da gruta.

### Fenda de Nossa Senhora
Uma fenda vertical na rocha, perto da Ilha do Farol, onde fica uma imagem da santa. O barco passa perto para a foto.

### Prainhas do Pontal do Atalaia
Parada para banho de mar. Desembarque de embarcações grandes nas Prainhas já foi suspenso temporariamente pelo ICMBio, então confirme com a operadora como será a parada no dia.

### Praia do Forno
Última parada em muitos roteiros, boa para snorkel. Em alguns passeios a parada dura cerca de 20 minutos.

## Barco-táxi
Do mesmo píer da Praia dos Anjos saem barcos-táxi para a Praia do Forno e para as Prainhas. O serviço depende do clima e das condições de navegação.`,
    },
  },
  {
    id: 'guia-sobrevivencia-temporada',
    marker: /Cadastre o Seu Carro/,
    patch: {
      excerpt: 'Dicas práticas para visitar Arraial do Cabo em feriados e alta temporada: chegar cedo, estacionar, circular e saber das regras do Pontal.',
      content: `Ano Novo, Carnaval e feriados enchem Arraial do Cabo. Um pouco de planejamento evita fila, estacionamento complicado e passeio perdido.

## Dicas para dias cheios

### Chegue cedo às praias mais procuradas
Prainhas do Pontal do Atalaia e Praia do Forno enchem ao longo do dia. Quem chega mais cedo pega a praia mais vazia e deixa a volta para o horário de almoço.

### Estacionamento
Arraial tem sistema de estacionamento rotativo digital, pago por aplicativo. Confira a sinalização da rua e guarde o comprovante.

### Nas Prainhas, carro não entra
Carros particulares não podem circular nem ficar no Pontal do Atalaia. Para as Prainhas, vá a pé, de táxi ou aplicativo (o carro de aplicativo só pode embarcar e desembarcar), ou de barco-táxi saindo da Praia dos Anjos.

### Circule de táxi ou aplicativo
Arraial é uma península pequena e o transporte público é limitado. Táxi e aplicativo ajudam a ir entre as praias, e as praias de acesso mais fácil são Praia dos Anjos, Praia Grande e Prainha.

### Barco-táxi para Forno e Prainhas
O barco-táxi sai da Praia dos Anjos e evita a caminhada, mas depende do clima.

### Reserve com antecedência
Em feriados, passeios de barco, mergulho e hospedagem esgotam. Reserve antes e confira o que está incluso.`,
    },
  },
  {
    id: 'mirantes-imperdiveis',
    marker: /Encostas da Cabocla/,
    patch: {
      title: 'Mirantes de Arraial do Cabo para ver (e fotografar) o mar',
      excerpt: 'Pontal do Atalaia, Morro da Cabocla e o mirante da trilha da Praia do Forno: onde ficam e como chegar.',
      content: `O relevo de Arraial do Cabo dá vistas amplas do mar azul-turquesa. Estes são mirantes que existem e podem ser visitados.

### Mirante do Pontal do Atalaia
Fica no alto do Pontal do Atalaia, com vista de 360 graus para o oceano e as Prainhas. É um dos pontos mais procurados para ver o pôr do sol. Carros particulares não podem mais subir ao Pontal, então confira como chegar antes de ir.

### Mirante da Cabocla
Fica no alto do Morro da Cabocla, na trilha entre a Prainha e a Praia do Forno. A trilha é de dificuldade média e fácil, e o mirante dá uma vista ampla do mar.

### Mirante da Praia do Forno
Na trilha curta que sai da Praia dos Anjos, com cerca de 600 metros e 15 minutos. A subida é íngreme, mas curta, e o mirante tem um banco para admirar a vista.`,
    },
  },
  {
    id: 'roteiro-leste-cabofrio',
    marker: /canhões de bronze originais/,
    patch: {
      excerpt: 'Forte São Mateus, Boulevard Canal, Passagem e Morro da Guia: um dia a pé pelos pontos históricos e gastronômicos de Cabo Frio.',
      content: `Cabo Frio mistura história colonial e praia. Este roteiro de um dia junta os pontos mais visitados do centro histórico. Horários de funcionamento mudam, então confira antes.

## Manhã

### Praia do Forte e Forte São Mateus
O Forte São Mateus tem mais de 400 anos, está aberto à visitação e permite ver a Praia do Forte do alto.

## Almoço

### Boulevard Canal
Deck à beira do Canal do Itajuru, com bares, restaurantes e lojas. Um dos restaurantes do Boulevard é o Picolino, conhecido pelo arroz de pato.

## Tarde

### Passagem
Bairro mais antigo de Cabo Frio, com casario colonial e o Largo de São Benedito, onde fica a capela de São Benedito. Também concentra bares e restaurantes.

## Fim de tarde

### Morro da Guia
A subida a pé leva cerca de 15 minutos até a Capela de Nossa Senhora da Guia, de 1740. Do topo, a vista de 360 graus cobre o canal, a cidade e o mar, e o pôr do sol é um dos programas mais procurados.`,
    },
  },
  {
    id: 'gastronomia-buzios-orlabardot',
    marker: /Estância Don Otávio/,
    patch: {
      title: 'Onde comer na Orla Bardot, em Búzios: 5 endereços para conhecer',
      excerpt: 'Cinco restaurantes da Orla Bardot, o calçadão à beira-mar de Búzios, e o que cada um serve.',
      content: `A Orla Bardot é um dos dois polos gastronômicos de Búzios, junto com a Rua das Pedras. Aqui estão cinco endereços da orla. Cardápio e horário mudam, então confira antes de ir.

### Bar do Zé
No começo da Orla Bardot, com cardápio variado e terraço de frente para a orla. Reserve com antecedência na temporada.

### Satyricon
Referência em peixes e frutos do mar, com dois grandes aquários na casa.

### Salt
Na Orla Bardot, número 468, na Casa da Sereia.

### Deck Restaurante
Na Orla Bardot, com cozinha italiana.

### 74 Restaurante
Fica no Alto do Humaitá, com acesso para pedestres pela Orla Bardot, por uma escadaria ao lado do Deck. O 74 Snack Bar, no andar de baixo, tem proposta mais informal.`,
    },
  },
  {
    id: 'pontal-atalaia-sem-estresse',
    marker: /Vá de Jardineira/,
    patch: {
      title: 'Pontal do Atalaia: como chegar hoje, sem carro',
      excerpt: 'Carros particulares não entram mais no Pontal do Atalaia. Veja como chegar a pé, de táxi, aplicativo ou barco-táxi.',
      content: `O Pontal do Atalaia, com o mirante e a escadaria que desce às Prainhas, é um dos cartões-postais de Arraial do Cabo. O acesso de veículos mudou: a prefeitura passou a proibir carros de passeio e outros veículos particulares na região, com exceções previstas no termo de compromisso ambiental. Também acabou o estacionamento rotativo ao longo da via. Regras mudam, então confirme antes de ir.

## Como chegar

### A pé
É possível ir caminhando. A trilha a partir da Praia dos Anjos leva cerca de uma hora.

### Táxi
Táxis estão permitidos para transportar visitantes.

### Aplicativo
Carros de aplicativo podem apenas embarcar e desembarcar passageiros.

### Barco-táxi
Sai da Praia dos Anjos e depende do clima e das condições de navegação.

## Antes de descer às Prainhas

### A escadaria
São 264 degraus de madeira até as Prainhas. Leve água e calçado fechado.`,
    },
  },
  {
    id: 'trilha-maravilhosa-lagoinha',
    marker: /500 milhões de anos/,
    patch: {
      title: 'Ponta da Lagoinha, em Búzios: o que saber antes de ir',
      excerpt: 'Mirante e formação rochosa na costa de Búzios, entre a Praia da Foca e a Ferradura, com piscinas naturais na maré baixa.',
      content: `A Ponta da Lagoinha fica em Búzios, entre a Praia da Foca e a Praia da Ferradura. É uma formação rochosa que geólogos costumam chamar de "Himalaia brasileiro", e visitantes recomendam ir com a maré baixa, porque parte das rochas fica coberta na maré alta.

### Como chegar
A trilha entre a Praia da Foca e a Ferradura passa pelo mirante do Forno, e a Ponta da Lagoinha fica poucos metros adiante, em direção à Ferradura.

### O que ver
O mar bate nas rochas e forma poças e piscinas naturais. Fotografar a formação costuma ser o programa principal.

### Segurança
Rochas molhadas escorregam: use calçado fechado e antiderrapante e evite a beirada em dias de mar agitado.`,
    },
  },
  {
    id: 'compras-ruabiquinis',
    marker: /climatizado/,
    patch: {
      excerpt: 'A Rua dos Biquínis, no bairro Gamboa, tem mais de cem lojas de moda praia. Veja como comprar e o que conferir.',
      content: `A Rua dos Biquínis fica no bairro Gamboa, em Cabo Frio, e se chama oficialmente Shopping Gamboa. É uma rua de pedestres a céu aberto com mais de cem lojas de moda praia, fitness e acessórios, vendendo no varejo e no atacado.

### O que encontrar
Biquínis, maiôs, saídas de praia e acessórios. Uma vantagem das lojas é poder comprar as peças separadas, combinando modelos e tamanhos.

### Dicas para comprar
Confira a qualidade das peças e da costura, e pergunte antes de comprar sobre troca, porque nem todas as lojas trocam. O preço costuma ser menor no atacado.

### Preço
Reviews de visitantes dizem que os preços já não são tão atrativos como foram, mas a rua virou ponto turístico da cidade.`,
    },
  },
  {
    id: 'festival-gastronomico-cabofrio',
    marker: /Espaço Degustação Integrado/,
    patch: {
      title: 'Festival Sabores de Cabo Frio: como funciona',
      excerpt: 'O maior festival gastronômico da cidade, com pratos inéditos em dezenas de restaurantes e uma Vila Gastronômica na Passagem.',
      content: `O Festival Sabores de Cabo Frio acontece todo ano, entre o fim de agosto e o início de outubro. É realizado pelo Cabo Frio Convention & Visitors Bureau, com Sebrae e outros parceiros.

## A edição de 2026

### Datas e tema
A 12ª edição foi de 27 de agosto a 4 de outubro de 2026, com o tema "Receitas de Família". Mais de 70 restaurantes, cafeterias, pizzarias, hamburguerias e docerias criaram pratos inéditos.

### Vila Gastronômica
Nos primeiros dias, de 27 a 30 de agosto, a Vila Gastronômica ficou no Terminal de Transatlânticos, na Passagem, com degustações, shows e aulas com chefs.

### Preços
Na Vila, as entradas custaram R$ 35, os pratos principais R$ 45 e as sobremesas R$ 30. Nos restaurantes, o preço é definido por cada casa.

## Como funciona
Cada estabelecimento participante cria um prato para o festival, servido em porção normal. As datas da próxima edição ainda não foram divulgadas.`,
    },
  },
  {
    id: 'praias-escondidas-arraial',
    marker: /Farol Velho/,
    patch: {
      title: 'Praias menos óbvias de Arraial do Cabo: Graçainha, Brava e Pontal',
      excerpt: 'Três praias de Arraial do Cabo que ficam fora do roteiro de barco: Graçainha, Brava e Pontal.',
      content: `As fotos mais famosas de Arraial mostram as Prainhas do Pontal e a Praia do Forno. A cidade tem outras praias que ficam fora do roteiro de barco e costumam ter menos gente.

### Praia da Graçainha
Uma praia minúscula, que só aparece com a maré baixa. Chega-se pela trilha que sai do lado direito da Prainha, em cerca de 10 minutos. É um dos melhores pontos de snorkel para ver tartarugas marinhas. Não há quiosques, então leve água e algo para comer. Em domingos e feriados pode encher.

### Praia Brava
Praia de trilha, a partir da Praia Grande, longe do movimento da cidade.

### Praia do Pontal
É a primeira praia de Arraial e fica escondida: quem chega pela estrada não a vê. Divide a faixa de areia com praias de Cabo Frio.`,
    },
  },
  {
    id: 'gastronomia-bairro-passagem',
    marker: /Bistrô do Poeta/,
    patch: {
      title: 'Onde comer na Passagem, em Cabo Frio',
      excerpt: 'O Bairro da Passagem, o mais antigo de Cabo Frio, concentra bares e restaurantes em volta do Largo de São Benedito.',
      content: `A Passagem é o bairro mais antigo de Cabo Frio e um dos dois polos de bares e restaurantes da cidade, junto com o Boulevard Canal. Os endereços abaixo ficam no bairro. Cardápio e horário mudam, então confira antes.

### Galápagos
No Largo de São Benedito, 11. Frutos do mar e charme.

### Tapera Bistrô
Mistura de bar e restaurante, com música ao vivo à noite e mesas na calçada.

### Armazém da Passagem
Participante do Festival Sabores de Cabo Frio.

### José Restaurante
Na Rua Constantino Menelau, 39, dentro do Hotel Boutique Recanto da Passagem e aberto a quem não é hóspede. Tem vista do canal e funciona todos os dias das 12h às 23h.

### Mané Paixão
No Largo de São Benedito, é referência em comida de botequim.`,
    },
  },
  {
    id: 'ressurgencia-aquario-natural',
    marker: /profundezas polares/,
    patch: {
      excerpt: 'Por que o mar de Arraial do Cabo é azul e frio: o que é a ressurgência e como ela acontece.',
      content: `O mar de Arraial do Cabo tem cor caribenha, mas a água é fria. A explicação é a ressurgência.

## O que é

### A água que sobe
A ressurgência de Cabo Frio é o movimento ascendente da Água Central do Atlântico Sul (ACAS), uma água fria e rica em nutrientes que corre pelas camadas de fundo da plataforma continental.

### Por que acontece aqui
O fenômeno resulta da combinação de ventos nordeste, da proximidade da quebra da plataforma continental e do formato da costa, que muda de direção na região de Cabo Frio. Quando passam frentes frias, o vento muda para sul e sudeste e o processo é interrompido.

### Temperatura
Nos eventos de ressurgência a temperatura da superfície do mar pode ficar abaixo de 18°C. Eles são comuns na primavera e no verão.

## Mergulho
Em 2023, uma lei federal deu a Arraial do Cabo o título de Capital Nacional do Mergulho. O Instituto de Estudos do Mar Almirante Paulo Moreira, da Marinha, fica na Praia dos Anjos e estuda a ressurgência.`,
    },
  },
  {
    id: 'selo-azul-preservacao',
    marker: /comissão técnica internacional/,
    patch: {
      title: 'Arraial do Cabo ganha Bandeira Azul na Praia do Pontal',
      excerpt: 'A Praia do Pontal entrou na lista da Bandeira Azul 2026/2027, certificação internacional de gestão ambiental de praias.',
      date: '2026-10-08',
      content: `A Praia do Pontal, em Arraial do Cabo, recebeu a certificação internacional Bandeira Azul para a temporada 2026/2027. O resultado foi divulgado em outubro de 2026, junto com as praias das Caravelas, em Búzios, e do Gravatá, em Saquarema.

### O que a certificação avalia
A Bandeira Azul vai além da qualidade da água: analisa gestão ambiental, educação e informação ambiental, segurança, serviços e práticas de sustentabilidade.

### Outras praias da região
Em Arraial do Cabo, a Praia Lagunar de Caiçara já tinha a certificação. Na região, também têm o selo Tucuns, em Búzios, e Peró, em Cabo Frio.`,
    },
  },
  // ---- 2ª revisão (29/11/2026): dicas completas, mínimo de 6 itens (H3) cada ----
  {
    id: 'mirantes-imperdiveis',
    marker: /dá vistas amplas do mar azul-turquesa/,
    patch: {
      excerpt: 'Seis pontos de vista em Arraial do Cabo: Pontal do Atalaia, escadaria das Prainhas, Praia do Forno, Morro da Cabocla, Boa Vista e Praia Grande.',
      content: `O relevo de Arraial do Cabo dá vistas amplas do mar azul-turquesa e das praias lá embaixo. Estes são pontos de vista que existem e podem ser visitados. Trilhas e acessos mudam, então confira as condições antes de ir.

## Mirantes para ver o mar de cima

### Mirante do Pontal do Atalaia
Fica no alto do Pontal do Atalaia, com vista de 360 graus do oceano, das praias e da Ilha do Farol. É um dos pontos mais procurados para ver o pôr do sol. Hoje o acesso de carros particulares é restrito: vá a pé, de táxi ou aplicativo, e confirme como chegar antes de sair.

### Escadaria das Prainhas do Pontal do Atalaia
A descida de madeira até as Prainhas tem mais de 250 degraus e funciona como mirante natural, com paradas que mostram o mar por ângulos diferentes. Há também pontos nas pedras ao longo do caminho que visitantes usam para fotografar.

### Mirante da Praia do Forno
Fica na trilha que sai da Praia dos Anjos, com cerca de 600 metros e 15 minutos. A subida é íngreme, mas curta, e o mirante tem um banco para parar e olhar a paisagem.

### Mirante da Cabocla
Fica no Morro da Cabocla, entre a Prainha e a Praia do Forno. De lá se vê a Praia dos Anjos, o Farol, o Forno e o Pontal do Atalaia. A travessia é mais longa que a do Forno: quem faz o circuito costuma contratar guia local por segurança.

### Mirante da Boa Vista
Dá vista da Praia Grande e de parte da cidade. É um bom ponto para quem está hospedado no entorno e quer um mirante perto.

## Para o pôr do sol

### Praia Grande
Não é mirante, mas é um dos lugares citados por guias para ver o sol se pôr sobre a água, com a faixa de areia ampla e a Ilha do Cabo Frio ao fundo. Fica mais longe do centro do que parece: confira o deslocamento antes de ir no fim da tarde.`,
    },
  },
  {
    id: 'pontal-atalaia-sem-estresse',
    marker: /Antes de descer às Prainhas/,
    patch: {
      excerpt: 'Carros particulares não entram mais no Pontal do Atalaia. Como chegar, como é a praia, quando ir e o que levar para as Prainhas.',
      content: `O Pontal do Atalaia, com o mirante e a escadaria que desce às Prainhas, é um dos cartões-postais de Arraial do Cabo. O acesso de veículos mudou: a prefeitura passou a proibir carros de passeio e outros veículos particulares na região, com exceções previstas no termo de compromisso ambiental. Também acabou o estacionamento rotativo ao longo da via. Regras mudam, então confirme antes de ir.

## Como chegar

### A pé
É possível ir caminhando. A trilha a partir da Praia dos Anjos leva cerca de uma hora.

### Táxi
Táxis estão permitidos para transportar visitantes.

### Aplicativo
Carros de aplicativo podem apenas embarcar e desembarcar passageiros.

### Barco-táxi
Sai da Praia dos Anjos e depende do clima e das condições de navegação. Combine com o barqueiro o horário de volta.

## Na praia

### A escadaria
São 264 degraus de madeira até as Prainhas. A descida é íngreme: leve água, use calçado fechado e pare nos mirantes do caminho.

### Duas praias que viram uma
As Prainhas são duas praias que se unem na maré baixa e formam uma só faixa de areia. Não confunda com a Prainha, perto da entrada da cidade, nem com a Praia do Pontal, que divide a areia com a Praia do Forte, em Cabo Frio.

### Estrutura
Não há banheiro nem chuveiro na praia. Em fins de semana costuma haver ambulantes vendendo comida, bebida, cadeiras e barracas; em dia de semana pode não haver ninguém. Leve água e o que for comer.

### Quando ir
Em dias de semana e de manhã o movimento tende a ser menor. O espaço de areia mais perto da descida é o que enche primeiro.

### Reserva marinha
As Prainhas ficam na Reserva Extrativista Marinha, administrada pelo ICMBio, e seguem regras de conservação. O desembarque de embarcações grandes já foi suspenso temporariamente: se for de barco, confirme a parada com a operadora.`,
    },
  },
  {
    id: 'compras-ruabiquinis',
    marker: /Reviews de visitantes dizem/,
    patch: {
      excerpt: 'A Rua dos Biquínis, no bairro Gamboa, tem mais de cem lojas de moda praia. Onde fica, o que levar em conta e como comprar bem.',
      content: `A Rua dos Biquínis fica no bairro Gamboa, em Cabo Frio, e se chama oficialmente Shopping Gamboa. É uma rua de pedestres a céu aberto com mais de cem lojas de moda praia, fitness e acessórios. Reportagem da Super Rádio Tupi diz que o Guinness a reconheceu como o maior shopping de moda praia do mundo. Horários e preços mudam por loja, então confirme no local.

## Antes de ir

### Onde fica
O endereço é Rua José Rodrigues Póvoas, 123, Gamboa, Cabo Frio, CEP 28924-180. Há pontos de ônibus próximos e a rodoviária de Cabo Frio atende a cidade.

### O que encontrar
Biquínis, maiôs, saídas de praia, moda fitness e acessórios. Nem tudo é só moda praia: algumas lojas vendem também camisetas e lembranças.

## Na hora de comprar

### Monte o biquíni como quiser
A grande vantagem das lojas é poder comprar parte de cima e de baixo separadas, combinando modelos e tamanhos.

### Compare antes de fechar
Muitas marcas se repetem em várias lojas, mas sempre há algo novo em cada uma. Dê uma volta antes de decidir.

### Qualidade e troca
Confira a qualidade das peças e da costura e pergunte sobre a política de troca antes de pagar, porque nem todas as lojas aceitam troca.

### Varejo e atacado
O preço costuma ser mais baixo no atacado. Quem compra em quantidade deve perguntar a condição antes.

### Preço
Avaliações de visitantes dizem que os preços já não são tão atrativos como foram, mas a rua virou ponto turístico da cidade. Vale comparar com o que você viu em outras lojas e na internet.`,
    },
  },
];

/** Aplica a revisão nas matérias que ainda têm o texto antigo. Devolve as que mudaram. */
export const applyPostRevisions = <T extends { id: string; content?: string }>(posts: T[]): { post: T; patch: Partial<BlogPost> }[] => {
  const changed: { post: T; patch: Partial<BlogPost> }[] = [];
  for (const rev of POST_REVISIONS) {
    const p = posts.find(x => x.id === rev.id);
    if (p && rev.marker.test(p.content || '')) { Object.assign(p, rev.patch); changed.push({ post: p, patch: rev.patch }); }
  }
  return changed;
};
