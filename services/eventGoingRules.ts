/** Regras puras do "Eu vou" (sem Firebase, para testar). */
/** "Bruno Guerra" -> "Bruno G." */
export const shortName = (name: string = '', surname: string = ''): string => {
  const first = (name || '').trim().split(/\s+/)[0] || 'Alguém';
  const last = (surname || (name || '').trim().split(/\s+/).slice(1).pop() || '').trim();
  return (last ? `${first} ${last[0].toUpperCase()}.` : first).slice(0, 40);
};

/** Texto curto da contagem: "Você e mais 11 vão", "12 pessoas vão". */
export const goingLabel = (total: number, me: boolean): string => {
  if (total <= 0) return 'Seja a primeira pessoa a confirmar';
  if (me) return total === 1 ? 'Você vai' : `Você e mais ${total - 1} ${total - 1 === 1 ? 'pessoa' : 'pessoas'} vão`;
  return total === 1 ? '1 pessoa vai' : `${total} pessoas vão`;
};

/** Foto só entra no registro público se for um endereço https curto (foto em base64 não vai: pesa e o registro é público). */
export const safeAvatar = (url: string = ''): string => {
  const u = (url || '').trim();
  return /^https:\/\//i.test(u) && u.length <= 500 ? u : '';
};

export interface GoingLike { uid: string; name: string; photo?: string; hidden?: boolean; createdAt: string }

/** Quem aparece na lista (nome e foto) e quantos ficaram ocultos. Ocultos contam no total, mas sem nome nem foto. */
export const splitGoing = <T extends GoingLike>(list: T[]): { visible: T[]; hiddenCount: number } => {
  const visible = list.filter(g => !g.hidden);
  return { visible, hiddenCount: list.length - visible.length };
};

/** Linha curta abaixo da contagem: "Bruno G., Ana S. e mais 9". */
export const goingNames = (visible: { name: string }[], total: number, max = 3): string => {
  if (total <= 0) return '';
  const shown = visible.slice(0, max).map(g => g.name);
  const rest = total - shown.length;
  if (shown.length === 0) return '';
  return rest > 0 ? `${shown.join(', ')} e mais ${rest}` : shown.join(', ');
};
