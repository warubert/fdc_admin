// Exibição da valorização por manipulação de texto (Princípio V): nada de `Number`, nada de
// recalcular. Custo ausente é "Sem custo" ou "—", nunca zero.
import { formatDecimalText } from '../../materials/domain/conversion'
import { isUnitCode, UNIT_SYMBOLS } from '../../materials/domain/unit'
import { formatSignedDecimalText } from '../../materialStock/domain/decimalText'
import { formatCost, formatMoney } from '../../shared/domain/decimalDisplay'
import type { ValuationItemKind } from './valuation'

export const NO_COST = 'Sem custo'
export const NO_VALUE = '—'

/** "un." para variante; símbolo da unidade-base para material (ou nada se desconhecida). */
function unitSymbol(kind: ValuationItemKind, unit: string | undefined): string {
  if (kind === 'variant') return 'un.'
  return unit !== undefined && isUnitCode(unit) ? UNIT_SYMBOLS[unit] : ''
}

const withUnit = (text: string, symbol: string) => (symbol === '' ? text : `${text} ${symbol}`)

/** "12,5 m" / "8 un.". */
export function formatItemQuantity(
  kind: ValuationItemKind,
  quantity: string,
  unit?: string,
): string {
  return withUnit(formatDecimalText(quantity), unitSymbol(kind, unit))
}

/** Variação da quantidade com sinal: "+10 un.", "−2,5 m". */
export function formatEntryQuantity(
  kind: ValuationItemKind,
  quantityDelta: string,
  unit?: string,
): string {
  return withUnit(formatSignedDecimalText(quantityDelta), unitSymbol(kind, unit))
}

/** Valor com sinal: "+R$ 25,00" e "−R$ 6,25"; zero sem sinal. */
export function formatSignedMoney(text: string): string {
  const formatted = formatMoney(text)
  if (formatted.startsWith('−')) return formatted
  return formatSignedDecimalText(text) === '0' ? formatted : `+${formatted}`
}

/** "R$ 2,500000 por m" / "R$ 15,000000 por unidade". */
export function formatAverageCost(
  kind: ValuationItemKind,
  averageUnitCost: string,
  unit?: string,
): string {
  const per = kind === 'variant' ? 'unidade' : unitSymbol(kind, unit)
  return withUnit(`R$ ${formatCost(averageUnitCost)}`, per === '' ? '' : `por ${per}`)
}

/** "R$ 2,500000" (custo unitário, seis casas). */
export const formatUnitCostMoney = (text: string) => `R$ ${formatCost(text)}`
