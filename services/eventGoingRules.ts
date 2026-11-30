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
