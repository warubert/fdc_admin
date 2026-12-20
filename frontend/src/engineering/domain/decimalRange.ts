// Faixas de texto decimal sem converter para número (research R3).

/** Algum dígito diferente de zero (o texto já é decimal sem sinal). */
export const isPositiveDecimalText = (text: string): boolean =>
  /[1-9]/.test(text.split('.')[0] + (text.split('.')[1] ?? ''))

/** Parte inteira, sem zeros à esquerda, com até dois dígitos (< 100). */
export function isBelowHundred(text: string): boolean {
  const integer = text.split('.')[0].replace(/^0+(?=\d)/, '')
  return integer.length <= 2
}
