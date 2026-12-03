/** Regras puras da medição de abertura (sem Firebase): ler o ref do aviso e o código do aparelho. */

const REF_RE = /^n_[A-Za-z0-9_-]{1,60}$/;

/** Pega o ref de aviso de um link ("/eventos/x?ref=n_abc" ou "?ref=n_abc"). null se não for de aviso. */
export const refFromLink = (link: string | undefined | null): string | null => {
  try {
    const q = String(link || '');
    const search = q.includes('?') ? q.slice(q.indexOf('?')) : q.startsWith('?') ? q : '';
    const r = new URLSearchParams(search.split('#')[0]).get('ref');
    return r && REF_RE.test(r) ? r : null;
  } catch { return null; }
};

/** Código curto do aparelho: primeiros 16 hex do SHA-256 do token. Igual ao do servidor (server/notifHealth). */
export const deviceKeyOf = async (token: string): Promise<string> => {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
};

