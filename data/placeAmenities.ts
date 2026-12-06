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
};
