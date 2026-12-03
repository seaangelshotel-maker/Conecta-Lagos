/** Link sempre interno ("/guia/x"), para a notificação nunca abrir site de terceiros. */
export const safeLink = (link: unknown) => {
  const s = String(link || '/').trim();
  return s === '/' || /^\/[^/\\]/.test(s) ? s : '/';
};

/** Acrescenta ?ref= ao link interno (mantém parâmetros e #âncora) para medir quem abriu a partir do aviso. */
export const withRef = (link: string, ref: string) => {
  const u = new URL(safeLink(link), 'https://x.invalid');
  u.searchParams.set('ref', ref.slice(0, 64));
  return u.pathname + u.search + u.hash;
};
