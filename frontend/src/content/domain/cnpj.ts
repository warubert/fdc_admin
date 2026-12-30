// CNPJ numérico ou alfanumérico (ADR-037). O backend confere de novo e é a autoridade.

/** Módulo 11 com pesos de 2 a 9 da direita para a esquerda; cada posição vale o ASCII menos 48. */
function checkDigit(positions: string): string {
  const sum = [...positions]
    .reverse()
    .reduce((total, char, index) => total + (char.charCodeAt(0) - 48) * (2 + (index % 8)), 0)
  const rest = sum % 11
  return String(rest < 2 ? 0 : 11 - rest)
}

/** Sem pontuação nem espaços, em maiúsculas: a forma enviada à API. */
export const normalizeCnpj = (value: string) => value.replace(/[\s./-]/g, '').toUpperCase()

export function isValidCnpj(value: string): boolean {
  const code = normalizeCnpj(value)
  return (
    /^[0-9A-Z]{12}[0-9]{2}$/.test(code) &&
    !/^0+$/.test(code) &&
    checkDigit(code.slice(0, 12)) === code[12] &&
    checkDigit(code.slice(0, 13)) === code[13]
  )
}

/** `NN.NNN.NNN/NNNN-NN`; um valor de outro tamanho fica como veio. */
export const formatCnpj = (code: string) =>
  code.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5')
