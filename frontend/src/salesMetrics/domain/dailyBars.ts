// Largura das barras da evolução diária (research R6): só para o desenho, em centavos inteiros,
// sem ponto flutuante sobre o dinheiro. O percentual não é exibido como número.
import type { DailyMetrics } from './salesMetrics'

/** `"123.45"` → `12345n`; o texto já foi validado como `Money` no gateway. */
const cents = (money: string) => BigInt(money.replace('.', ''))

/** Um inteiro de 0 a 100 por dia, na mesma ordem; o maior total vale 100. */
export function dailyBarWidths(daily: readonly DailyMetrics[]): number[] {
  const values = daily.map((day) => cents(day.total))
  const max = values.reduce((highest, value) => (value > highest ? value : highest), BigInt(0))
  if (max === BigInt(0)) return values.map(() => 0)
  return values.map((value) => Number((value * BigInt(100)) / max))
}
