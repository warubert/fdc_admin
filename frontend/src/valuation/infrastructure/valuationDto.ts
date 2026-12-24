// Validação e tradução das respostas de valorização (contracts/valuation-gateway.md). Qualquer
// violação do contrato devolve `null`: a resposta inteira vira `unexpected`, nunca uma exibição
// parcial. O autor (`actor_user_id`) é validado e descartado; nenhum valor é recalculado.
import { isRecord } from '../../catalog/infrastructure/catalogHttp'
import { isDecimalText } from '../../materialStock/domain/decimalText'
import {
  ENTRY_SOURCES,
  ENTRY_TYPES,
  ITEM_KINDS,
  type ItemValuation,
  type ValuationEntry,
  type ValuationEntrySource,
  type ValuationEntryType,
  type ValuationItemKind,
  type ValuationList,
} from '../domain/valuation'

/** Item pedido: a resposta precisa tratar do mesmo item. */
export interface ExpectedItem {
  kind: ValuationItemKind
  id: string
}

const MONEY = /^-?\d+(\.\d{1,2})?$/
const UNIT_COST = /^\d+(\.\d{1,6})?$/

const isText = (value: unknown): value is string => typeof value === 'string' && value !== ''
const isMoney = (value: unknown): value is string => typeof value === 'string' && MONEY.test(value)
const isUnitCost = (value: unknown): value is string =>
  typeof value === 'string' && UNIT_COST.test(value)
const isNullableMoney = (value: unknown): value is string | null => value === null || isMoney(value)
const isNullableUnitCost = (value: unknown): value is string | null =>
  value === null || isUnitCost(value)
const isInstant = (value: unknown): value is string =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value))
const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0

const isKind = (value: unknown): value is ValuationItemKind =>
  (ITEM_KINDS as readonly unknown[]).includes(value)
const isEntryType = (value: unknown): value is ValuationEntryType =>
  (ENTRY_TYPES as readonly unknown[]).includes(value)
const isSource = (value: unknown): value is ValuationEntrySource =>
  (ENTRY_SOURCES as readonly unknown[]).includes(value)

/** Campo opcional de texto: ausente ou nulo viram `null`; outro tipo é inválido (`undefined`). */
function optionalText(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null
  return typeof value === 'string' ? value : undefined
}

/**
 * Identificação do item (ADR-025): os cinco campos estão sempre presentes; os do outro tipo de
 * item são nulos. Fora disso, `undefined` (resposta inválida).
 */
function itemLabels(
  value: Record<string, unknown>,
  kind: ValuationItemKind,
): Pick<ItemValuation, 'variant' | 'material'> | undefined {
  const { sku, product_id: productId, product_name: productName } = value
  const { material_name: materialName, base_unit: baseUnit } = value
  if (kind === 'variant') {
    if (!isText(sku) || !isText(productId) || !isText(productName)) return undefined
    if (materialName !== null || baseUnit !== null) return undefined
    return { variant: { sku, productId, productName }, material: null }
  }
  if (!isText(materialName) || !isText(baseUnit)) return undefined
  if (sku !== null || productId !== null || productName !== null) return undefined
  return { variant: null, material: { name: materialName, baseUnit } }
}

const matches = (kind: ValuationItemKind, id: string, expected?: ExpectedItem) =>
  expected === undefined || (kind === expected.kind && id === expected.id)

export function toItemValuation(value: unknown, expected?: ExpectedItem): ItemValuation | null {
  if (
    !isRecord(value) ||
    !isKind(value.item_kind) ||
    !isText(value.item_id) ||
    !matches(value.item_kind, value.item_id, expected) ||
    !isDecimalText(value.quantity, 'free') ||
    !isText(value.unit) ||
    typeof value.has_cost !== 'boolean' ||
    !isNullableMoney(value.stock_value) ||
    !isNullableUnitCost(value.average_unit_cost)
  ) {
    return null
  }
  const labels = itemLabels(value, value.item_kind)
  if (!labels) return null
  return {
    itemKind: value.item_kind,
    itemId: value.item_id,
    ...labels,
    quantity: value.quantity,
    unit: value.unit,
    hasCost: value.has_cost,
    stockValue: value.stock_value,
    averageUnitCost: value.average_unit_cost,
  }
}

export function toValuationEntry(value: unknown, expected?: ExpectedItem): ValuationEntry | null {
  if (!isRecord(value)) return null
  const reason = optionalText(value.reason)
  const movementReason = optionalText(value.movement_reason)
  const originMovementId = optionalText(value.origin_movement_id)
  const source = value.source === undefined ? null : value.source
  if (
    !isText(value.id) ||
    !isEntryType(value.entry_type) ||
    !(source === null || isSource(source)) ||
    reason === undefined ||
    movementReason === undefined ||
    originMovementId === undefined ||
    !isKind(value.item_kind) ||
    !isText(value.item_id) ||
    !matches(value.item_kind, value.item_id, expected) ||
    !isDecimalText(value.quantity_delta, 'free') ||
    !isNullableMoney(value.value_delta) ||
    !isNullableUnitCost(value.unit_cost) ||
    !isNullableMoney(value.stock_value_after) ||
    !isNullableUnitCost(value.average_unit_cost_after) ||
    !isText(value.actor_user_id) ||
    !isInstant(value.occurred_at) ||
    !(value.replayed === undefined || typeof value.replayed === 'boolean')
  ) {
    return null
  }
  return {
    id: value.id,
    entryType: value.entry_type,
    source,
    originMovementId,
    movementReason,
    reason,
    itemKind: value.item_kind,
    itemId: value.item_id,
    quantityDelta: value.quantity_delta,
    valueDelta: value.value_delta,
    unitCost: value.unit_cost,
    stockValueAfter: value.stock_value_after,
    averageUnitCostAfter: value.average_unit_cost_after,
    occurredAt: value.occurred_at,
    ...(value.replayed === undefined ? {} : { replayed: value.replayed }),
  }
}

export function toValuationList(value: unknown): ValuationList | null {
  if (
    !isRecord(value) ||
    !Array.isArray(value.items) ||
    !isRecord(value.totals) ||
    !isMoney(value.totals.stock_value) ||
    !isCount(value.totals.valued_items) ||
    !isCount(value.totals.uncosted_items)
  ) {
    return null
  }
  const items: ItemValuation[] = []
  for (const raw of value.items) {
    const item = toItemValuation(raw)
    if (!item) return null
    items.push(item)
  }
  return {
    items,
    totals: {
      stockValue: value.totals.stock_value,
      valuedItems: value.totals.valued_items,
      uncostedItems: value.totals.uncosted_items,
    },
  }
}

export function toEntryList(value: unknown, expected: ExpectedItem): ValuationEntry[] | null {
  if (!Array.isArray(value)) return null
  const entries: ValuationEntry[] = []
  for (const raw of value) {
    const entry = toValuationEntry(raw, expected)
    if (!entry) return null
    entries.push(entry)
  }
  return entries
}
