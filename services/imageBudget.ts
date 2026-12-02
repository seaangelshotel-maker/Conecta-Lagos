// Limite do Firestore: um documento não pode passar de 1 MiB. Fotos guardadas como base64 dentro da empresa estouram isso.
// Aqui: (1) acha quais imagens pesam, com nome legível; (2) recomprime sozinho; (3) se ainda não couber, avisa exatamente qual foto trocar.
const LIMITE = 900_000;
export class ImagemPesadaError extends Error { userMessage: string; constructor(m: string) { super(m); this.userMessage = m; this.name = 'ImagemPesadaError'; } }

export const tamanho = (o: any): number => { try { return new TextEncoder().encode(JSON.stringify(o)).length; } catch { return JSON.stringify(o).length; } };

export const rotuloImagem = (path: (string | number)[]): string => {
  const [a, b, c, d, e] = path;
  const n = (x: any) => (typeof x === 'number' ? x + 1 : x);
  if (a === 'coverImage') return 'Foto de capa';
  if (a === 'logo' || a === 'logoUrl') return 'Logo';
  if (a === 'gallery') return `Galeria, foto ${n(b)}`;
  if (a === 'menu') return `Cardápio, seção ${n(b)}${c === 'items' ? `, item ${n(d)}` : ''}${e ? ` (${e})` : ''}`;
  if (a === 'imageUrl' || a === 'image') return 'Foto principal';
  return 'Campo "' + path.join(' › ') + '"';
};

type Achado = { path: (string | number)[]; kb: number; rotulo: string };
const achar = (o: any, path: (string | number)[] = [], out: Achado[] = []): Achado[] => {
  if (typeof o === 'string') { if (o.startsWith('data:image')) out.push({ path, kb: Math.round(o.length / 1024), rotulo: rotuloImagem(path) }); }
  else if (Array.isArray(o)) o.forEach((v, i) => achar(v, [...path, i], out));
  else if (o && typeof o === 'object') Object.keys(o).forEach(k => achar(o[k], [...path, k], out));
  return out;
};
const setPath = (o: any, path: (string | number)[], v: string) => { let c = o; for (let i = 0; i < path.length - 1; i++) c = c[path[i]]; c[path[path.length - 1]] = v; };
const getPath = (o: any, path: (string | number)[]) => path.reduce((c, k) => c[k], o);

const recomprimir = (dataUrl: string, maxW: number, q: number): Promise<string> => new Promise(res => {
  if (typeof document === 'undefined') return res(dataUrl);
  const img = new Image();
  img.onload = () => { const k = Math.min(1, maxW / img.width); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); const r = c.toDataURL('image/jpeg', q); res(r.length < dataUrl.length ? r : dataUrl); };
  img.onerror = () => res(dataUrl); img.src = dataUrl;
});

/** Garante que a empresa cabe no Firestore. Devolve cópia ajustada; lança ImagemPesadaError dizendo qual imagem é o problema. */
export const caberNoFirestore = async <T,>(b: T): Promise<{ doc: T; ajustadas: string[] }> => {
  let doc: any = JSON.parse(JSON.stringify(b));
  const ajustadas: string[] = [];
  if (tamanho(doc) <= LIMITE) return { doc, ajustadas };
  for (const [maxW, q, minKb] of [[720, 0.55, 90], [520, 0.45, 40]] as [number, number, number][]) {
    for (const a of achar(doc).filter(x => x.kb >= minKb).sort((x, y) => y.kb - x.kb)) {
      const novo = await recomprimir(getPath(doc, a.path), maxW, q);
      if (novo.length / 1024 < a.kb) { setPath(doc, a.path, novo); if (!ajustadas.includes(a.rotulo)) ajustadas.push(a.rotulo); }
      if (tamanho(doc) <= LIMITE) return { doc, ajustadas };
    }
  }
  const resto = achar(doc).sort((x, y) => y.kb - x.kb).slice(0, 4);
  const tot = Math.round(tamanho(doc) / 1024);
  throw new ImagemPesadaError(`Não salvou: esta empresa tem ${tot} KB e o limite é 1024 KB. As fotos mais pesadas são: ${resto.map(r => `${r.rotulo} (${r.kb} KB)`).join('; ')}. Remova ou troque algumas dessas fotos e salve de novo.`);
};
