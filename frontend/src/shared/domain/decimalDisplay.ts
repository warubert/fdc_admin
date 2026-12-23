// Exibição de valores decimais em texto: milhar com ".", vírgula decimal e fração completada com
// zeros até as casas pedidas. Nunca corta nem arredonda e não usa ponto flutuante (Princípio V,
// research R3). Valores nulos são tratados por quem chama ("Indisponível", "Sem custo", "—").

const DECIMAL = /^(-?)(\d+)(?:\.(\d+))?$/
const MINUS = '−'

function groupThousands(integer: string): string {
  let grouped = ''
  for (let end = integer.length; end > 0; end -= 3) {
    const part = integer.slice(Math.max(0, end - 3), end)
    grouped = grouped === '' ? part : `${part}.${grouped}`
  }
  return grouped
}

interface Parts {
  readonly negative: boolean
  readonly body: string
}

function split(text: string, places: number): Parts | null {
  const match = DECIMAL.exec(text)
  if (!match) return null
  const [, sign, integer, fraction = ''] = match
  const digits = fraction.padEnd(places, '0')
  const body = digits === '' ? groupThousands(integer) : `${groupThousands(integer)},${digits}`
  return { negative: sign === '-', body }
}

/** `text` com ao menos `places` casas; mais casas são preservadas. Não decimal: devolve `text`. */
export function formatFixedDecimal(text: string, places: number): string {
  const parts = split(text, places)
  if (!parts) return text
  return parts.negative ? `${MINUS}${parts.body}` : parts.body
}

/** Custo unitário ou total: seis casas. */
export const formatCost = (text: string): string => formatFixedDecimal(text, 6)

/** Valor em BRL: `R$ ` e duas casas; negativo como "−R$ 1,00". */
export function formatMoney(text: string): string {
  const parts = split(text, 2)
  if (!parts) return text
  return `${parts.negative ? MINUS : ''}R$ ${parts.body}`
}

/** Percentual: duas casas e " %". */
export const formatPercent = (text: string): string => `${formatFixedDecimal(text, 2)} %`
