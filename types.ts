import { AMENITY_CATALOG, AmenityGroup, BusinessKind, PlaceType } from './data/amenityCatalog';

export enum UserRole {
  CUSTOMER = 'CUSTOMER',
  COMPANY = 'COMPANY',
  SUPER_ADMIN = 'SUPER_ADMIN',
  CONTENT_CREATOR = 'CONTENT_CREATOR',
  JOURNALIST = 'JOURNALIST',
}

export interface PricingPlan {
  id: string;
  name: string;
  /** Valor POR MÊS, em reais. O cliente paga price × meses do período, de uma vez. */
  price: number;
  /** Prazo contratado: 6 meses ou 1 ano ('monthly' só existe em planos antigos). */
  period: 'semiannual' | 'yearly' | 'monthly';
  maxCoupons: number;
  /** Quantos eventos ativos (pendentes ou publicados, ainda não encerrados) o plano permite ao comerciante. Ausente = 0. */
  maxEvents?: number;
  maxBusinesses: number;
  isFeatured: boolean;
  showGallery: boolean;
  showMenu: boolean;
  /** Libera o botão "Fazer pedido" (cardápio/serviços enviados por WhatsApp). Ausente = planos pagos com cardápio. */
  showOrders?: boolean;
  /** Libera o chat cliente ↔ empresa nos pedidos (o dono ainda precisa ligar o canal). */
  showChat?: boolean;
  showSocialMedia: boolean;
  showReviews: boolean;
  hasFreeTrial?: boolean;
  trialDays?: number;
  /** Itens extras mostrados na página de planos, um por linha (ex.: pacote de redes sociais). */
  extra?: string;
  active: boolean;
}

export interface UserPermissions {
  canCreateCoupons: boolean;
  canManageBusiness: boolean;
  canManageBlog?: boolean;
  canCreateBusiness?: boolean;
}

export interface User {
  id: string;
  name: string;
  surname?: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  isPrime?: boolean;
  savedAmount?: number;
  history?: SavingsRecord[];
  companyName?: string;
  category?: string;
  phone?: string;
  maxCoupons?: number;
  /** Cota de eventos definida pelo administrador para este comerciante; sobrepõe a do plano. */
  maxEvents?: number;
  plan?: string;
  permissions?: UserPermissions;
  isBlocked?: boolean;
  /** @deprecated Senhas nunca devem ser gravadas no Firestore. Campo mantido só para leitura de dados legados. */
  manualPassword?: string;
  /** Como a pessoa se identifica na plataforma. Uma mesma conta pode ser moradora e turista. */
  profileTypes?: ParticipantType[];
  /** Cidade de referência (morador) ou de interesse (turista). */
  cityId?: string;
  profession?: string;
  bio?: string;
  instagram?: string;
  website?: string;
  location?: string;
  specialties?: string[];
  achievements?: string[];
  favorites?: {
      coupons: string[];
      businesses: string[];
  };
  paymentCustomerId?: string;
  paymentSubscriptionStatus?: string;
  paymentSubscriptionId?: string;
}

export interface BusinessProfile {
  /** Traduções prontas (en/es/fr) dos textos, gravadas ao salvar. */
  i18n?: { src: string[]; en: string[]; es: string[]; fr: string[] };
  /** Crédito da foto de capa quando é de terceiros (ex.: Wikimedia Commons). */
  imageCredit?: ImageCredit;
  id: string;
  ownerId?: string;
  name: string;
  email?: string;
  category: string;
  subcategory?: string;
  description: string;
  coverImage: string;
  gallery: string[];
  address: string;
  locationId?: string;
  phone: string;
  whatsapp?: string;
  instagram?: string;
  website?: string;
  deliveryUrl?: string;
  bookingUrl?: string;
  amenities: string[];
  openingHours: { [key: string]: string };
  menu?: MenuSection[];
  /** O que o empresário cadastrou: cardápio (itens) ou serviços. Define o formulário do pedido. */
  orderMode?: 'menu' | 'services';
  /** Recebe pedidos pelo WhatsApp (precisa do plano liberado). */
  ordersEnabled?: boolean;
  /** WhatsApp que recebe os pedidos; se vazio usa o WhatsApp/telefone do perfil. */
  orderWhatsapp?: string;
  /** Por onde o cliente envia o pedido: WhatsApp (padrão), chat do Lagos GO ou os dois (chat exige plano com showChat). */
  orderChannels?: 'whatsapp' | 'chat' | 'both';
  /** Só o admin define: 'plan' (padrão, segue o plano), 'allow' (libera o chat mesmo sem o plano) ou 'deny' (bloqueia). */
  chatAccess?: 'plan' | 'allow' | 'deny';
  reviews?: Review[];
  rating: number;
  reviewCount?: number;
  /** Resumo das avaliações verificadas (gravado só pelo servidor). A nota só é exibida com 3 ou mais. */
  ratingStats?: { avg: number; count: number };
  isOpenNow?: boolean;
  isFeatured?: boolean;
  lat?: number;
  lng?: number;
  /** Como o local foi marcado: GPS do dono no estabelecimento, busca por endereço ou pino no mapa. */
  locationSource?: 'gps' | 'address' | 'map' | 'link';
  locationSetAt?: string;
  /** true = pino calculado só pela rua/endereço: aproximado, falta conferir no mapa. */
  locationApprox?: boolean;
  views?: number;
  shares?: number;
  actionCounts?: { [key: string]: number };
  isClaimed?: boolean;
  isBlocked?: boolean;
  canBeClaimed?: boolean;
  plan?: string;
  subscriptionEndsAt?: string;
  cityId?: string;
  neighborhoodId?: string;
  paymentCustomerId?: string;
  paymentSubscriptionStatus?: string;
  paymentSubscriptionId?: string;
  status?: string;
  active?: boolean;
  /** Curadoria do administrador: familias, casais, criancas, aventura, chuva, gratuito, imperdivel */
  experienceTags?: string[];
  sources?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CompanyRequest {
  id: string;
  userId?: string;
  companyId?: string; // For claims
  companyName: string;
  ownerName: string;
  email: string;
  phone: string;
  whatsapp?: string;
  instagram?: string;
  website?: string;
  document: string;
  category: string;
  description: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  type: 'NEW_REGISTRATION' | 'CLAIM';
  /** Reivindicação: relação de quem pede com a empresa e o telefone público da empresa (para a equipe confirmar). */
  claimerRole?: string;
  companyPhone?: string;
  requestDate: string;
}

export interface SavingsRecord {
  date: string;
  amount: number;
  couponTitle: string;
  couponId?: string;
  companyName?: string;
  expiryDate?: string;
  code?: string;
  verificationId?: string;
  /** Código de 6 dígitos gerado no resgate, conferido pela empresa. */
  verificationCode?: string;
}

export interface Coupon {
  /** Traduções prontas (en/es/fr) dos textos, gravadas ao salvar. */
  i18n?: { src: string[]; en: string[]; es: string[]; fr: string[] };
  id: string;
  companyId: string;
  companyName: string;
  companyLogo?: string;
  title: string;
  description: string;
  rules?: string[];
  address?: string;
  lat?: number;
  lng?: number;
  originalPrice: number;
  discountedPrice: number;
  discountPercentage: number;
  imageUrl: string;
  gallery?: string[];
  category: string;
  subcategory?: string;
  expiryDate: string;
  status?: 'pending' | 'approved' | 'rejected';
  code: string;
  active: boolean;
  rating?: number;
  reviews?: number;
  maxRedemptions?: number;
  currentRedemptions?: number;
  limitPerUser?: number;
}

export interface CouponRedemption {
  id: string;
  userId: string;
  userName: string;
  couponId: string;
  companyId: string;
  couponTitle: string;
  amountSaved: number;
  redeemedAt: string;
  status: 'PENDING' | 'USED' | 'EXPIRED' | 'REFUSED';
  verificationCode: string;
  /** Quando o cliente marcou "já usei" (inicia a contagem de 72h para a empresa confirmar). */
  usedClaimedAt?: string;
  /** Quem confirmou: a empresa (código ou link) ou o sistema, após 72h sem resposta. */
  confirmedBy?: 'company' | 'auto';
  autoConfirmedAt?: string;
  refusedAt?: string;
  refusedReason?: string;
  /** Nome do estabelecimento no momento do resgate (para o comprovante). */
  companyName?: string;
  /** Validade do cupom (AAAA-MM-DD): o resgate reservado vale até o fim desse dia. */
  expiryDate?: string;
  /** Quando o estabelecimento confirmou o código. */
  validatedAt?: string;
}

export interface Subcategory {
  id: string;
  name: string;
}

export interface AppCategory {
  id: string;
  name: string;
  subcategories: Subcategory[];
}

export interface AppLocation {
  id: string;
  name: string;
  active: boolean;
  lat?: number;
  lng?: number;
}

export interface AppAmenity {
  id: string;
  label: string;
  icon?: string;
  /** Seção em que aparece no cadastro. */
  group?: AmenityGroup;
  /** Tipos de negócio a que se aplica; ausente = vale para todos (ex.: comodidade criada pelo admin). */
  kinds?: BusinessKind[];
  /** Subtipos de lugar aberto ao público a que se aplica (praia, trilha, praça...). */
  types?: PlaceType[];
}

export interface AppConfig {
    appName: string;
    appNameHighlight: string;
    logoUrl?: string;
    loginLogoUrl?: string;
    faviconUrl?: string;
    defaultCityId?: string;
}

export interface City {
  id: string;
  name: string;
  active: boolean;
}

export interface Neighborhood {
  id: string;
  cityId: string;
  name: string;
  active: boolean;
  lat?: number;
  lng?: number;
}

export interface MenuItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  imageUrl?: string;
  /** false = esgotado/indisponível (aparece, mas não dá para pedir). */
  available?: boolean;
}

export interface MenuSection {
  title: string;
  items: MenuItem[];
}

export interface Review {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  rating: number;
  comment: string;
  date: string;
  status?: 'pending' | 'approved' | 'rejected' | 'archived';
  businessId?: string;
  businessName?: string;
  /** Como a visita foi comprovada: cupom usado ou check-in por GPS. */
  proof?: 'coupon' | 'checkin';
  checkinDistanceM?: number;
  /** Motivos do alerta automático (link, telefone, ofensa...). */
  flags?: string[];
  /** Resposta da empresa. */
  reply?: string;
  replyAt?: string;
}

/**
 * Crédito de uma foto de terceiros (ex.: Wikimedia Commons, licença aberta, ou foto cedida por um dono).
 * Aparece como legenda discreta sob a foto da dica: "Foto: <autor> · <licença>".
 */
export interface ImageCredit {
  /** Quem fez a foto (nome como na fonte) */
  author: string;
  /** Licença, ex.: "CC BY-SA 4.0". Para foto cedida: "Uso autorizado". */
  license: string;
  /** Página da foto na fonte (para o leitor conferir) */
  sourceUrl?: string;
}

export interface BlogPost {
  /** Matéria patrocinada (beta: bonificação). Sempre exibida com o rótulo "Patrocinado"; nunca entra nos avisos de notícia. */
  sponsored?: { businessId: string; businessName: string; bonus: boolean };
  /** Publicação agendada (AAAA-MM-DD): continua rascunho até a data e a rotina diária publica. Vem do Execute Studio. */
  scheduledFor?: string;
  /** Crédito da foto de capa quando ela é de terceiros. */
  imageCredit?: ImageCredit;
  /** Traduções prontas (en/es/fr) dos textos, gravadas ao salvar. */
  i18n?: { src: string[]; en: string[]; es: string[]; fr: string[] };
  id: string;
  title: string;
  excerpt: string;
  content: string;
  imageUrl: string;
  category: string;
  subcategory?: string;
  date: string;
  author: string;
  authorId?: string;
  tags?: string[];
  metaTitle?: string;
  metaDescription?: string;
  metaKeywords?: string;
  status?: 'draft' | 'published';
  eventDate?: string;
  eventLocation?: string;
  connectedUsers?: string[];
  // ── Matérias do Guia (kind: 'guia'): ficam em blog_posts mas não aparecem no Feed ──
  kind?: 'guia';
  slug?: string;
  subtitle?: string;
  readingMinutes?: number;
  /** Coleções temáticas em que a matéria aparece (ex.: "Roteiros para aproveitar melhor a cidade") */
  collections?: string[];
  /** Como achar, no banco, os estabelecimentos relacionados (resolvido em tempo real; nada é inventado) */
  related?: GuideRelated;
  relatedSlugs?: string[];
  featured?: boolean;
  popular?: boolean;
  order?: number;
  /** Fontes conferidas (links) da matéria, vindas do Execute Studio. */
  sources?: string[];
  /** SEO vindo do Execute Studio. */
  imageAlt?: string;
  updatedAt?: string;
  faq?: { q: string; a: string }[];
  blogType?: string;
  schemaType?: string;
}

export interface GuideRelated {
  /** Categoria ou subcategoria do Guia (comparação sem acento/maiúscula) */
  categories?: string[];
  /** Palavras que devem aparecer no nome do estabelecimento */
  nameKeywords?: string[];
  cityId?: string;
  /** IDs escolhidos à mão pelo administrador */
  businessIds?: string[];
  /** Texto do botão (ex.: "Ver praias cadastradas") */
  label?: string;
}

export interface Collection {
  id: string;
  title: string;
  description: string;
  coverImage: string;
  businessIds: string[];
  active: boolean;
  order: number;
  themeColor?: string; // hex color for gradient
  gradientOpacity?: number; // 0 to 1
}

export interface HomeHighlight {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  buttonText: string;
  buttonLink: string;
  order: number;
  active: boolean;
  /** Destaque de parceiro com link de afiliado: mostra a etiqueta "Parceiro" e o aviso de comissão. */
  partner?: boolean;
  /** Cidades (ids de município, ex.: 'arraial-do-cabo') em que o banner aparece. Vazio ou ausente = todas. */
  cities?: string[];
}

export interface FeaturedConfig {
  title: string;
  subtitle: string;
  imageUrl: string;
  buttonText: string;
}

export interface AppGlobalSettings {
  salesWhatsapp: string;
  supportWhatsapp?: string;
  emailContact?: string;
  /** Limites de quem ainda não tem plano (o admin define). Vazio = cupons sem limite / eventos 0. */
  defaultMaxCoupons?: number | null;
  defaultMaxEvents?: number | null;
  /** Atendimento especializado (Guida Trips ou outra operação configurada). */
  specialistReferral?: SpecialistReferralSettings;
  /** Banners de parceiros com link de afiliado (aparecem na Home com a etiqueta "Parceiro"). */
  partnerBanners?: import('./services/partnerBanners').PartnerBanner[];
}

export interface PaymentSettings {
  isPaymentActive: boolean;
  isTestMode: boolean; // Asaas sandbox
  /** @deprecated O bypass de pagamento foi removido; o servidor ignora este campo. */
  isDirectPaymentTest?: boolean;
  /** @deprecated Credenciais ficam só nas variáveis de ambiente do servidor, nunca no banco. */
  pagbankToken?: string;
  /** @deprecated idem */
  pagbankWebhookSecret?: string;
  salesWhatsapp?: string; // Adicionado aqui também por conveniência se preferir usar PaymentSettings
}

// ===============================================================
// Identidade única e participação
// ===============================================================

/** Formas de participação que uma mesma conta pode acumular. */
export type ParticipantType = 'morador' | 'turista';

export const PARTICIPANT_LABELS: Record<ParticipantType, string> = {
  morador: 'Moro na região',
  turista: 'Estou visitando',
};

/** Perfil público mínimo (sem e-mail ou telefone). Usado por blog e páginas de autores. */
export interface PublicProfile {
  id: string;
  name: string;
  avatarUrl?: string;
  bio?: string;
  profession?: string;
  instagram?: string;
  website?: string;
  location?: string;
  specialties?: string[];
  achievements?: string[];
  role?: UserRole;
  updatedAt?: string;
}

// ===============================================================
// Ajuda Colaborativa
// ===============================================================

export type OpportunityType =
  | 'vaga'            // vaga de trabalho
  | 'temporario'      // trabalho temporário / diária
  | 'servico_pontual' // serviço pontual
  | 'prestacao'       // prestação de serviços (alguém oferece)
  | 'colaboracao';    // colaboração / troca

export const OPPORTUNITY_TYPE_LABELS: Record<OpportunityType, string> = {
  vaga: 'Vaga de trabalho',
  temporario: 'Temporário / diária',
  servico_pontual: 'Serviço pontual',
  prestacao: 'Ofereço meus serviços',
  colaboracao: 'Colaboração',
};

export type OpportunityStatus =
  | 'draft'       // Rascunho
  | 'published'   // Publicada
  | 'in_progress' // Em andamento (seleção acontecendo)
  | 'filled'      // Preenchida
  | 'closed'      // Encerrada
  | 'cancelled';  // Cancelada

export const OPPORTUNITY_STATUS_LABELS: Record<OpportunityStatus, string> = {
  draft: 'Rascunho',
  published: 'Publicada',
  in_progress: 'Em andamento',
  filled: 'Preenchida',
  closed: 'Encerrada',
  cancelled: 'Cancelada',
};

export type OpportunityRecurrence = 'pontual' | 'temporaria' | 'recorrente';

export const OPPORTUNITY_RECURRENCE_LABELS: Record<OpportunityRecurrence, string> = {
  pontual: 'Pontual (um dia/turno)',
  temporaria: 'Temporária (um período)',
  recorrente: 'Recorrente',
};

export type CompensationType = 'fixed' | 'range' | 'to_agree' | 'none';

export const COMPENSATION_LABELS: Record<CompensationType, string> = {
  fixed: 'Valor definido',
  range: 'Faixa de valor',
  to_agree: 'A combinar',
  none: 'Sem remuneração (colaboração/troca)',
};

export type ContactMethod = 'in_app' | 'whatsapp' | 'email' | 'phone';

export interface Opportunity {
  id: string;
  title: string;
  description: string;
  category: string;
  type: OpportunityType;
  recurrence: OpportunityRecurrence;
  /** Quem publicou (sempre o usuário autenticado que criou). */
  ownerId: string;
  /** Nome exibido do anunciante (pessoa ou empresa). */
  posterName: string;
  /** Empresa vinculada, quando a publicação é feita em nome de uma empresa. */
  businessId?: string;
  cityId?: string;
  cityName?: string;
  neighborhoodId?: string;
  neighborhoodName?: string;
  locationDetail?: string;
  /** Data de início (YYYY-MM-DD). Opcional para oportunidades recorrentes ou sem data. */
  startDate?: string;
  endDate?: string;
  schedule?: string;
  compensationType: CompensationType;
  compensationMin?: number;
  compensationMax?: number;
  compensationUnit?: string; // ex.: 'por dia', 'por hora', 'total'
  requirements?: string[];
  peopleNeeded: number;
  additionalInfo?: string;
  contactMethod: ContactMethod;
  /** Contato público apenas quando o anunciante escolheu WhatsApp/telefone/e-mail. */
  contactValue?: string;
  status: OpportunityStatus;
  applicationsCount?: number;
  /** Moderação administrativa: oculta da listagem pública sem apagar. */
  isHidden?: boolean;
  hiddenReason?: string;
  reportsCount?: number;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
}

export type ApplicationStatus = 'interested' | 'contacted' | 'selected' | 'declined' | 'withdrawn';

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  interested: 'Interesse enviado',
  contacted: 'Em contato',
  selected: 'Selecionado(a)',
  declined: 'Não selecionado(a)',
  withdrawn: 'Desistiu',
};

/** Candidatura/manifestação de interesse. Documento com id = uid do candidato (evita duplicidade). */
export interface OpportunityApplication {
  id: string;
  opportunityId: string;
  opportunityTitle: string;
  opportunityOwnerId: string;
  applicantId: string;
  applicantName: string;
  /** Contato do candidato: visível somente para o anunciante, o próprio candidato e admins. */
  applicantContact?: string;
  message?: string;
  status: ApplicationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface OpportunityHistoryEntry {
  id: string;
  actorId: string;
  action: 'created' | 'updated' | 'status_changed' | 'hidden' | 'unhidden';
  fromStatus?: OpportunityStatus;
  toStatus?: OpportunityStatus;
  note?: string;
  at: string;
}

export type ReportTargetType = 'opportunity' | 'business' | 'review';

export interface ContentReport {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  targetTitle?: string;
  reporterId: string;
  reason: string;
  details?: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

// ===============================================================
// Registro de conexões (eventos de interação)
// ===============================================================

export type InteractionType =
  | 'business_view'
  | 'whatsapp_click'
  | 'phone_click'
  | 'website_click'
  | 'map_click'
  | 'social_click'
  | 'menu_open'
  | 'order_sent'
  | 'delivery_click'
  | 'booking_click'
  | 'share'
  | 'collection_view'
  | 'coupon_redeem'
  | 'opportunity_view'
  | 'opportunity_interest'
  | 'specialist_referral';

export const INTERACTION_LABELS: Record<InteractionType, string> = {
  business_view: 'Visualizações do perfil',
  whatsapp_click: 'Cliques no WhatsApp',
  phone_click: 'Cliques no telefone',
  website_click: 'Acessos ao site',
  map_click: 'Pedidos de rota',
  social_click: 'Cliques no Instagram',
  menu_open: 'Cardápio aberto',
  order_sent: 'Pedidos enviados',
  delivery_click: 'Cliques no delivery',
  booking_click: 'Cliques em agendamento',
  share: 'Compartilhamentos',
  collection_view: 'Visualizações de coleção',
  coupon_redeem: 'Cupons resgatados',
  opportunity_view: 'Visualizações de oportunidade',
  opportunity_interest: 'Interesses em oportunidade',
  specialist_referral: 'Encaminhamentos para atendimento especializado',
};

/**
 * Evento de interação. Não guarda dados pessoais: usa um identificador de sessão
 * aleatório (sessionId) e, quando a pessoa está logada, apenas indica isso (isAuthenticated).
 */
export interface InteractionEvent {
  id?: string;
  type: InteractionType;
  entityType: 'business' | 'collection' | 'coupon' | 'opportunity' | 'specialist';
  entityId: string;
  /** Dono da entidade, quando houver (permite à empresa consultar seus próprios eventos). */
  ownerId?: string;
  /** Origem do acesso: busca, guia, home, coleção, link externo, etc. */
  source?: string;
  /** Parâmetro de campanha/parceiro (ex.: ?ref=parceiro). */
  ref?: string;
  sessionId: string;
  isAuthenticated: boolean;
  createdAt: string; // ISO
  day: string; // YYYY-MM-DD, para agregações
}

/** Configuração do encaminhamento para atendimento especializado (ex.: Guida Trips). */
export interface SpecialistReferralSettings {
  enabled: boolean;
  /** Nome exibido. Identificado como operação do ecossistema, sem prioridade oculta. */
  partnerName: string;
  description?: string;
  whatsapp?: string;
  url?: string;
}

export const PROTECTED_CATEGORIES =['Gastronomia', 'Hospedagem', 'Comércio', 'Serviços'];
export const DEFAULT_CATEGORIES = [...PROTECTED_CATEGORIES, 'Passeios', 'Entretenimento'];

export const AMENITIES_LABELS: { [key: string]: string } = Object.fromEntries(AMENITY_CATALOG.map(a => [a.id, a.label]));

export const DEFAULT_AMENITIES: AppAmenity[] = AMENITY_CATALOG.map(a => ({ id: a.id, label: a.label, group: a.group, kinds: a.kinds, types: a.types }));

export interface BlogAd {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  tag: string;
  actionLabel?: string;
  badgeColor?: string;
  targetCategory?: string; // category inside guide (e.g. Passeios)
  active: boolean;
  order: number;
}



// ---------------------------------------------------------------------------
// Agenda de eventos
// ---------------------------------------------------------------------------

export type EventCategory = 'musica' | 'gastronomia' | 'esporte' | 'cultura' | 'feira' | 'festa' | 'religioso' | 'turismo' | 'outros';
/** pending = aguardando aprovação do admin · published = público · rejected/cancelled = fora do ar */
export type EventStatus = 'pending' | 'published' | 'rejected' | 'cancelled';
/** official = calendário oficial da prefeitura (importado pelo admin) · admin = criado pelo admin · merchant = comerciante */
export type EventSource = 'official' | 'admin' | 'merchant';

export interface AppEvent {
  /** Aprovação agendada (AAAA-MM-DD) vinda do Execute Studio; a rotina diária publica na data. */
  scheduledFor?: string;
  id: string;
  /** Crédito da foto quando a capa é uma foto ilustrativa de terceiros (ver data/eventPhotos.ts). */
  imageCredit?: ImageCredit;
  title: string;
  description?: string;
  category: EventCategory;
  /** Datas no formato AAAA-MM-DD (sem fuso: é o dia no calendário local). */
  startDate: string;
  endDate?: string;
  /** HH:MM, opcional. */
  startTime?: string;
  endTime?: string;
  /** Texto livre quando o evento tem recorrência, ex.: "sextas e sábados". */
  scheduleNote?: string;
  /** id do município em REGION_MUNICIPALITIES (ex.: 'arraial-do-cabo'). */
  cityId: string;
  locationName?: string;
  address?: string;
  coverImage?: string;
  isFree?: boolean;
  /** Texto livre de preço/ingresso, ex.: "Pratos a R$ 40". */
  priceText?: string;
  infoUrl?: string;
  ticketUrl?: string;
  /** Local e/ou horário ainda não divulgados pela organização. */
  detailsTentative?: boolean;
  source: EventSource;
  /** De onde veio a informação (exibido ao público). */
  sourceLabel?: string;
  sourceUrl?: string;
  ownerId?: string;
  businessId?: string;
  businessName?: string;
  status: EventStatus;
  isFeatured?: boolean;
  rejectionReason?: string;
  createdAt?: string;
  updatedAt?: string;
  approvedAt?: string;
  approvedBy?: string;
}

// ===== Passeios (agendamento) =====
export type TourStatus = 'draft' | 'published' | 'archived';
export type TourBookingStatus = 'pending' | 'confirmed' | 'cancelled';

export interface TourSchedule {
  /** Dias da semana em que sai (0 = domingo ... 6 = sábado). */
  weekdays: number[];
  /** Horários de saída, "HH:MM". */
  times: string[];
  /** Temporada: primeira e última data (YYYY-MM-DD). Vazio = sem limite. */
  startDate?: string;
  endDate?: string;
  /** Datas em que não sai. */
  blockedDates: string[];
  /** Saídas extras em datas específicas (além dos dias da semana). */
  extraDates: { date: string; times: string[] }[];
}

/** Pacote de um passeio (ex.: Básico, Completo): mesmo barco e vagas, preço e inclusões próprios. */
export interface TourPackage {
  id: string;
  name: string;
  /** Preço por pessoa em reais. */
  price: number;
  includes: string[];
}

export type TourCategory = 'barco' | 'mergulho' | 'aventura' | 'outros';

/** Avaliação de um passeio. Só quem teve reserva confirmada avalia; uma por pessoa e passeio. */
export interface TourReview {
  id: string;
  tourId: string;
  userId: string;
  bookingId: string;
  authorName: string;
  rating: number;
  comment?: string;
  createdAt: string;
  updatedAt?: string;
}

/** Produto extra opcional dentro de um passeio (fotografia, drone, etc.). */
export interface TourExtra {
  id: string;
  name: string;
  description?: string;
  /** Preço em reais. */
  price: number;
  /** true = cobrado por pessoa; false = valor único por reserva. */
  perPerson: boolean;
}

export interface Tour {
  id: string;
  title: string;
  shortDescription: string;
  description: string;
  coverImage: string;
  gallery: string[];
  /** Categoria do passeio. Sem ela, é deduzida do título. */
  category?: TourCategory;
  cityId: string;
  meetingPoint: string;
  durationText: string;
  includes: string[];
  notIncluded: string[];
  requirements?: string;
  /** Preço por pessoa em reais (opcional). Sem preço, aparece "Consulte". */
  price?: number;
  priceNote?: string;
  /** Cobrança por veículo (ex.: quadriciclo para até 2 pessoas). Sem isso, o preço é por pessoa. */
  pricingUnit?: 'vehicle';
  unitName?: string;
  /** Pessoas por veículo quando pricingUnit = 'vehicle'. */
  unitSize?: number;
  /** Preço por tamanho do grupo quando pricingUnit = 'vehicle' (ex.: 2 pessoas R$ 250, 3 R$ 280, 4 R$ 300). */
  groupPrices?: { people: number; price: number }[];
  /** Pacotes com preços diferentes (opcional). Com pacotes, o cliente escolhe um na reserva e o preço vem do pacote. */
  packages?: TourPackage[];
  /** Extras opcionais que o cliente pode adicionar na reserva (fotografia, drone, etc.). */
  extras?: TourExtra[];
  /** Vagas por saída. */
  capacityPerSlot: number;
  minPeople: number;
  maxPeoplePerBooking: number;
  /** Antecedência mínima para reservar, em horas. */
  minNoticeHours: number;
  schedule: TourSchedule;
  /** Quem opera o passeio (ex.: Guida Trips) e o WhatsApp que recebe as reservas. */
  operatorName: string;
  operatorBusinessId?: string;
  operatorWhatsapp: string;
  status: TourStatus;
  featured?: boolean;
  order?: number;
  createdAt?: string;
  updatedAt?: string;
}

/** Ocupação de uma saída. Público lê (para mostrar vagas); só reservas e o admin alteram. */
export interface TourSlot {
  id: string;
  tourId: string;
  date: string;
  time: string;
  booked: number;
  closed?: boolean;
  lastBookingId?: string;
}

export interface TourBooking {
  id: string;
  tourId: string;
  tourTitle: string;
  operatorName: string;
  date: string;
  time: string;
  people: number;
  /** Pacote escolhido (quando o passeio tem pacotes). */
  packageId?: string;
  packageName?: string;
  packagePrice?: number;
  /** Extras escolhidos (preço copiado do passeio no momento da reserva) e o total deles. */
  extras?: { id: string; name: string; price: number; perPerson: boolean }[];
  extrasTotal?: number;
  customerName: string;
  customerPhone: string;
  notes?: string;
  userId: string;
  status: TourBookingStatus;
  createdAt: string;
  updatedAt?: string;
  cancelledBy?: 'customer' | 'admin';
}
