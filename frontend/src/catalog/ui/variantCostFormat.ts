// Textos de exibição da ficha de custos (só manipulação de texto). Sem React.
import { UNIT_SYMBOLS } from '../../materials/domain/unit'
import { isUnitCode } from '../../materials/domain/unit'
import { formatUnitCost } from '../../materials/domain/unitCost'
import { formatBrl } from '../domain/money'
import type { VariantCostLine } from '../domain/variantCosts'
import { COSTS_NOT_CALCULATED, MATERIAL_UNNAMED } from './costMessages'
import { UNIT_COST_EMPTY } from '../../materials/ui/materialMessages'

/** Símbolo da unidade-base (`"m"`, `"un"`); código desconhecido aparece como veio. */
export const unitSymbol = (code: string | null): string =>
  code === null ? '' : isUnitCode(code) ? UNIT_SYMBOLS[code] : code

export const lineName = (line: Pick<VariantCostLine, 'materialName'>): string =>
  line.materialName ?? MATERIAL_UNNAMED

/** `"1.5"`, `"m"` → `"1,5 m"`. */
export function formatLineQuantity(line: Pick<VariantCostLine, 'quantity' | 'baseUnit'>): string {
  const symbol = unitSymbol(line.baseUnit)
  return `${line.quantity.replace('.', ',')}${symbol ? ` ${symbol}` : ''}`
}

export function formatLineUnitCost(line: Pick<VariantCostLine, 'unitCost' | 'baseUnit'>): string {
  if (line.unitCost === null) return UNIT_COST_EMPTY
  const symbol = unitSymbol(line.baseUnit)
  return `${formatUnitCost(line.unitCost)}${symbol ? ` por ${symbol}` : ''}`
}

/** Valor calculado pelo servidor; `null` nunca vira zero. */
export const formatCalculated = (
  value: string | null,
  format: (text: string) => string = formatBrl,
) => (value === null ? COSTS_NOT_CALCULATED : format(value))
