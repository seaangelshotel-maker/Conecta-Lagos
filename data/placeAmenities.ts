/**
 * Comodidades PESQUISADAS lugar por lugar (lugares públicos), com fonte.
 * Só entra o que pelo menos uma fonte confere; o que não foi achado fica de fora (nunca chutado).
 * Aplicado pelo card "Completar comodidades" do admin; só ADICIONA, nunca remove.
 * Chave = id do documento (pub_<cidade>_<slug>).
 */
export interface PlaceAmenityEntry {
  add: string[];
  /** Fontes que sustentam os ids acima (consultadas em 06/12/2026). */
  sources: string[];
  /** O que foi procurado e NÃO foi achado (vai para a observação do admin). */
  notFound?: string;
}

export const PLACE_AMENITIES: Record<string, PlaceAmenityEntry> = {
  // Trilha Praia dos Anjos → Praia do Forno
  'pub_arraial_do_cabo_trilha-do-forno': {
    add: ['hike_easy', 'trail_marked', 'free_entry', 'free_access'],
    sources: [
      'https://www.essemundoenosso.com.br/?p=70241',
      'https://blog.blablacar.com.br/?p=23999',
    ],
    notFound: 'Banheiro/quiosque: fonte diz que não há na trilha (não marcado). Guia: só recomendado a inexperientes, não obrigatório. Civitatis a descreve como média-fácil: dificuldade com divergência leve.',
  },
  // ── Búzios (fonte principal: Viciada em Viajar, autora fez as trilhas; Civitatis confere a dificuldade) ──
  'pub_buzios_serra-das-emerencias': {
    add: ['hike_moderate', 'free_entry', 'free_access', 'sunset'],
    sources: ['https://www.viciadaemviajar.com/trilhas-em-buzios/', 'https://www.civitatis.com/pt/buzios/trilha-serra-emerencias/'],
    notFound: 'Sem placas e sem banheiro na trilha (não marcados). Guia: recomendado pela autora, não obrigatório.',
  },
  'pub_buzios_trilha-da-ferradurinha': {
    add: ['hike_moderate', 'guide_required', 'free_entry', 'free_access'],
    sources: ['https://www.viciadaemviajar.com/trilha-da-ferradurinha-buzios/', 'https://www.civitatis.com/pt/buzios/trilha-praias-piscinas-naturais?aid=3886'],
    notFound: 'Guia: só uma fonte diz que precisa (sem placas e com bifurcações). Sem banheiro na trilha.',
  },
  'pub_buzios_trilha-caravelas-pontal-do-pero': {
    add: ['hike_easy'],
    sources: ['https://www.viciadaemviajar.com/trilhas-em-buzios/'],
    notFound: 'Fácil com um trecho íngreme (6 km, 3 a 4 h), uma fonte; depende da maré na Praia da Amendoeira. Ingresso, sinalização e banheiro: não informados.',
  },
  'pub_buzios_mirante-da-ponta-do-pai-vitorio': {
    add: ['hike_easy', 'free_entry', 'free_access'],
    sources: ['https://www.viciadaemviajar.com/trilhas-em-buzios/'],
    notFound: 'Trilha curta (cerca de 400 m). Civitatis chama o percurso longo de 5 km de médio: divergência por trajeto diferente. Sem banheiro.',
  },
  'pub_buzios_mangue-de-pedras': {
    add: ['free_entry', 'free_access'],
    sources: ['https://www.viciadaemviajar.com/trilhas-em-buzios/'],
    notFound: 'Dificuldade do trecho do Mangue de Pedras não informada. Sem banheiro.',
  },
  // ── Cabo Frio ──
  'pub_cabo_frio_morro-do-vigia': {
    add: ['hike_moderate', 'free_entry', 'free_access'],
    sources: ['https://www.viciadaemviajar.com/trilhas-em-cabo-frio/'],
    notFound: 'Guia opcional (viu grupos sem guia). Banheiro e estacionamento não informados.',
  },
  'pub_cabo_frio_duna-mae': {
    add: ['hike_moderate'],
    sources: ['https://www.viciadaemviajar.com/trilhas-em-cabo-frio/'],
    notFound: 'Só há placa do Parque Estadual da Costa do Sol no início (não prova trilha sinalizada, por isso não marcado). Ingresso e banheiro não informados.',
  },
};
