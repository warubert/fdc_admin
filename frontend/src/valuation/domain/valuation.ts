// Tipos do domínio de valorização (data-model.md). Todo decimal é texto no formato do contrato;
// o cliente nunca soma nem recalcula valores. Sem React, Next, Redux ou HTTP.

import { addDecimalText, isNegativeDecimalText } from '../../materialStock/domain/decimalText'
import { materialReasonLabel } from '../../materialStock/domain/materialStockFormat'
import { reasonLabel } from '../../inventory/domain/stockFormat'
import type { VariantLabel } from '../../shared/domain/variantLabel'

export const ITEM_KINDS = ['variant', 'material'] as const
export type ValuationItemKind = (typeof ITEM_KINDS)[number]

export const ENTRY_TYPES = ['movement', 'opening_valuation', 'revaluation'] as const
export type ValuationEntryType = (typeof ENTRY_TYPES)[number]

export const ENTRY_SOURCES = ['manual', 'automatic'] as const
export type ValuationEntrySource = (typeof ENTRY_SOURCES)[number]

/** Nome atual do material e sua unidade-base (ADR-025). */
export interface MaterialLabel {
  readonly name: string
  readonly baseUnit: string
}

/** Valorização atual de uma variante ou de um material (por unidade-base). */
export interface ItemValuation {
  itemKind: ValuationItemKind
  itemId: string
  /** Produto e SKU atuais; presente só quando `itemKind` é `variant`. */
  variant: VariantLabel | null
  /** Nome e unidade-base atuais; presente só quando `itemKind` é `material`. */
  material: MaterialLabel | null
  /** Inteiro (variante) ou decimal na unidade-base (material). */
  quantity: string
  /** `unit` ou o código da unidade-base. */
  unit: string
  hasCost: boolean
  /** Nulo junto com `averageUnitCost` quando `hasCost` é falso. */
  stockValue: string | null
  averageUnitCost: string | null
}

/** Lançamento do histórico valorizado (o autor `actor_user_id` não é exposto). */
export interface ValuationEntry {
  id: string
  entryType: ValuationEntryType
  /** Presente só na valorização inicial. */
  source: ValuationEntrySource | null
  originMovementId: string | null
  movementReason: string | null
  reason: string | null
  itemKind: ValuationItemKind
  itemId: string
  quantityDelta: string
  valueDelta: string | null
  unitCost: string | null
  stockValueAfter: string | null
  averageUnitCostAfter: string | null
  occurredAt: string
  replayed?: boolean
}

export interface ValuationTotals {
  stockValue: string
  valuedItems: number
  uncostedItems: number
}

export interface ValuationList {
  items: ItemValuation[]
  totals: ValuationTotals
}

export interface ValuationListQuery {
  itemKind?: ValuationItemKind
  hasCost?: boolean
  limit: number
  offset: number
}

/** Corpo de `opening-valuation`; `unit_code` só para material e só quando informado. */
export interface OpeningValuationRequest {
  unit_cost: string
  unit_code?: string
}

/** Corpo de `revaluations`. */
export interface RevaluationRequest {
  stock_value: string
  reason: string
}

/** Quantidade estritamente positiva, por texto exato (sem `Number`). */
function isPositive(quantity: string): boolean {
  return !isNegativeDecimalText(quantity) && addDecimalText(quantity, '0') !== '0'
}

/** Valorização inicial: o item tem saldo, mas ainda não tem custo (data-model.md). */
export const canOpeningValue = (item: Pick<ItemValuation, 'hasCost' | 'quantity'>): boolean =>
  !item.hasCost && isPositive(item.quantity)

/** Reavaliação: o item tem custo e saldo positivo. */
export const canRevalue = (item: Pick<ItemValuation, 'hasCost' | 'quantity'>): boolean =>
  item.hasCost && isPositive(item.quantity)

/** "Movimento — Compra", "Valorização inicial manual", "Reavaliação"… */
export function entryTypeLabel(
  entry: Pick<ValuationEntry, 'entryType' | 'source' | 'movementReason'>,
  itemKind: ValuationItemKind,
): string {
  switch (entry.entryType) {
    case 'movement': {
      if (entry.movementReason === null) return 'Movimento'
      const reason =
        itemKind === 'variant'
          ? reasonLabel(entry.movementReason)
          : materialReasonLabel(entry.movementReason)
      return `Movimento — ${reason}`
    }
    case 'opening_valuation':
      return entry.source === 'automatic'
        ? 'Valorização inicial automática'
        : 'Valorização inicial manual'
    case 'revaluation':
      return 'Reavaliação'
  }
}
