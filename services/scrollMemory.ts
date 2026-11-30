/**
 * Rolagem entre páginas:
 * - página nova (clicar numa matéria, empresa, evento...) abre sempre no topo;
 * - botão voltar devolve a página exatamente onde estava, esperando o conteúdo carregar.
 * Cada entrada do histórico ganha uma chave (state.k) e guardamos a rolagem de cada uma.
 */
const MAP_KEY = 'lagos_scroll_map';
let installed = false;
let seq = 0;

const readMap = (): Record<string, number> => { try { return JSON.parse(sessionStorage.getItem(MAP_KEY) || '{}'); } catch { return {}; } };
const writeMap = (m: Record<string, number>) => { try { sessionStorage.setItem(MAP_KEY, JSON.stringify(m)); } catch { /* sem armazenamento */ } };
const keyOf = (state: any): string => (state && typeof state === 'object' && state.k) || '';
const newKey = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;
const jump = (top: number) => window.scrollTo({ top, left: 0, behavior: 'instant' as ScrollBehavior });

const saveCurrent = () => {
  const k = keyOf(window.history.state);
  if (!k) return;
  const m = readMap(); m[k] = Math.round(window.scrollY); writeMap(m);
};

/** Chamar uma vez ao abrir o app: marca as entradas do histórico e guarda a rolagem antes de sair de cada uma. */
export const installScrollMemory = () => {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  try { window.history.scrollRestoration = 'manual'; } catch { /* navegador antigo */ }
  const h = window.history;
  const push = h.pushState.bind(h), replace = h.replaceState.bind(h);
  if (!keyOf(h.state)) replace({ ...(h.state && typeof h.state === 'object' ? h.state : {}), k: newKey() }, '');
  h.pushState = (state: any, title: string, url?: string | URL | null) => {
    saveCurrent();
    return push({ ...(state && typeof state === 'object' ? state : {}), k: newKey() }, title, url);
  };
  h.replaceState = (state: any, title: string, url?: string | URL | null) =>
    replace({ ...(state && typeof state === 'object' ? state : {}), k: keyOf(h.state) || newKey() }, title, url);
  let t: any;
  window.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(saveCurrent, 120); }, { passive: true });
  window.addEventListener('pagehide', saveCurrent);
};

/** Abre no topo e repete por um instante, porque o conteúdo carrega depois e pode empurrar a tela. */
export const scrollToTopAfterRender = () => {
  jump(0);
  [30, 120, 350, 800].forEach(ms => setTimeout(() => { if (window.scrollY !== 0) jump(0); }, ms));
};

/** Voltar: recoloca a rolagem guardada, esperando a página ficar alta o bastante. */
export const restoreScrollAfterRender = () => {
  const saved = readMap()[keyOf(window.history.state)];
  if (!saved) { scrollToTopAfterRender(); return; }
  const start = Date.now();
  const tryRestore = () => {
    const tall = document.documentElement.scrollHeight >= saved + window.innerHeight - 4;
    if (tall || Date.now() - start > 2500) { jump(saved); return; }
    jump(Math.min(saved, document.documentElement.scrollHeight));
    requestAnimationFrame(tryRestore);
  };
  requestAnimationFrame(tryRestore);
};
