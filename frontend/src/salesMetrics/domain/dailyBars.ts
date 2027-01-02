// Largura das barras da evolução diária (research R6): só para o desenho, em centavos inteiros,
// sem ponto flutuante sobre o dinheiro. O percentual não é exibido como número.
import { toCents } from './moneyCents'
import type { DailyMetrics } from './salesMetrics'

/** Um inteiro de 0 a 100 por dia, na mesma ordem; o maior total vale 100. */
export function dailyBarWidths(daily: readonly Pick<DailyMetrics, 'total'>[]): number[] {
  const values = daily.map((day) => toCents(day.total))
  const max = values.reduce((highest, value) => (value > highest ? value : highest), BigInt(0))
  if (max === BigInt(0)) return values.map(() => 0)
  return values.map((value) => Number((value * BigInt(100)) / max))
}
