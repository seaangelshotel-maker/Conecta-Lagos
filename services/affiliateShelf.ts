/** Prateleira "Leve na mala": produtos do Mercado Livre com link de afiliado do Lagos GO. Dados puros. */
export interface AffiliateItem { id: string; label: string; emoji: string; url: string }

export const LEVE_NA_MALA: AffiliateItem[] = [
  { id: 'protetor-solar', label: 'Protetor solar', emoji: '🧴', url: 'https://meli.la/1unyRnk' },
  { id: 'snorkel', label: 'Kit de snorkel e máscara', emoji: '🤿', url: 'https://meli.la/17qYcaQ' },
  { id: 'canga', label: 'Canga de praia', emoji: '🏖️', url: 'https://meli.la/2FEY29G' },
  { id: 'guarda-sol', label: 'Guarda-sol', emoji: '⛱️', url: 'https://meli.la/2MSqkMP' },
  { id: 'cadeira', label: 'Cadeira de praia', emoji: '🪑', url: 'https://meli.la/1n1FN8K' },
  { id: 'chapeu', label: 'Chapéu de praia', emoji: '👒', url: 'https://meli.la/33f8JNv' },
  { id: 'mochila', label: 'Mochila impermeável', emoji: '🎒', url: 'https://meli.la/1QhqPZD' },
  { id: 'repelente', label: 'Repelente', emoji: '🦟', url: 'https://meli.la/1H7RFQp' },
];

export const LEVE_NA_MALA_SOURCE = 'Mercado Livre';

/** Loja do Influenciador Magalu: qualquer compra feita depois do clique gera comissão. */
export const MAGALU_STORE = { name: 'Magazine Luiza', url: 'https://www.magazinevoce.com.br/magazinelagosgo' };

/** Banner de parceiro cujo botão ainda não tem destino real (vazio ou "#parceiro"): usa o link de afiliado do parceiro pelo título. */
export const affiliateLinkForBanner = (title: string, buttonLink?: string): string | null => {
  const link = (buttonLink || '').trim();
  const placeholder = !link || link === '#' || /^https?:\/\/(www\.)?lagosgo\.com\.br\/?(#.*)?$/i.test(link);
  if (!placeholder) return null;
  const t = (title || '').toLowerCase();
  if (t.includes('mercado livre')) return LEVE_NA_MALA[0].url;
  if (t.includes('magazine') || t.includes('magalu')) return MAGALU_STORE.url;
  return null;
};
