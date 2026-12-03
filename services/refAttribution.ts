/**
 * Origem da visita (?ref= / utm_source) com validade.
 * Antes o ref ficava guardado para sempre e inflava a atribuição; agora vale 7 dias
 * a partir da última visita que trouxe um ref novo.
 */
export const REF_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export const packRef = (ref: string, now = Date.now()) => JSON.stringify({ v: ref.slice(0, 64), at: now });

/** Lê o valor guardado. Valor antigo (texto puro, sem data) não tem como provar a idade e é descartado. */
export const readRef = (raw: string | null | undefined, now = Date.now()): string | undefined => {
  if (!raw) return undefined;
  try {
    const p = JSON.parse(raw) as { v?: unknown; at?: unknown };
    if (typeof p?.v !== 'string' || !p.v || typeof p.at !== 'number') return undefined;
    if (now - p.at > REF_WINDOW_MS || p.at > now + 60_000) return undefined;
    return p.v;
  } catch { return undefined; }
};
