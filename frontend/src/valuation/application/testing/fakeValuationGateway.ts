// Apenas para testes: gateway de valorização configurável por resposta, com registro de chamadas,
// e fixtures (itens com e sem custo, lançamentos dos três tipos, lista com totais, ids).
import type { CatalogErrorKind } from '../../../catalog/domain/category'
import {
  createFake,
  type FakeGateway,
  type Responders,
} from '../../../resources/application/testing/fakeResourceGateways'
import type {
  ItemValuation,
  ValuationEntry,
  ValuationList,
  ValuationTotals,
} from '../../domain/valuation'
import type { PageRequest, Result, ValuationGateway } from '../ports'

export const okResult = <T>(value: T): Result<T> => ({ ok: true, value })
export const failResult = (kind: CatalogErrorKind, code?: string): Result<never> => ({
  ok: false,
  error: code === undefined ? { kind } : { kind, code },
})

export const MATERIAL_ID = '11111111-1111-4111-8111-111111111111'
export const PRODUCT_ID = '55555555-5555-4555-8555-555555555555'
export const VARIANT_ID = '8d0e7c4a-1b2f-4c3d-9e8f-0a1b2c3d4e5f'
export const OTHER_MATERIAL_ID = '66666666-6666-4666-8666-666666666666'
export const ENTRY_ID = '77777777-7777-4777-8777-777777777777'
export const NEW_ENTRY_ID = '99999999-9999-4999-8999-999999999999'

const uuid = (prefix: string, index: number) =>
  `${prefix}0000000-0000-4000-8000-${String(index).padStart(12, '0')}`

/** Material com custo: 12,5 m a R$ 2,500000 o metro, valendo R$ 31,25. */
export function itemValuation(overrides: Partial<ItemValuation> = {}): ItemValuation {
  return {
    itemKind: 'material',
    itemId: MATERIAL_ID,
    variant: null,
    material: { name: 'Tecido algodão', baseUnit: 'm' },
    quantity: '12.5',
    unit: 'm',
    hasCost: true,
    stockValue: '31.25',
    averageUnitCost: '2.500000',
    ...overrides,
  }
}

/** Item com estoque e sem custo: valor e custo médio nulos. */
export function uncostedItem(overrides: Partial<ItemValuation> = {}): ItemValuation {
  return itemValuation({ hasCost: false, stockValue: null, averageUnitCost: null, ...overrides })
}

export function variantValuation(overrides: Partial<ItemValuation> = {}): ItemValuation {
  return itemValuation({
    itemKind: 'variant',
    itemId: VARIANT_ID,
    variant: { sku: 'CAM-P-AZUL', productId: PRODUCT_ID, productName: 'Camiseta básica' },
    material: null,
    quantity: '8',
    unit: 'unit',
    stockValue: '120.00',
    averageUnitCost: '15.000000',
    ...overrides,
  })
}

/** Movimento de entrada (compra) do material. */
export function movementEntry(overrides: Partial<ValuationEntry> = {}): ValuationEntry {
  return {
    id: ENTRY_ID,
    entryType: 'movement',
    source: null,
    originMovementId: null,
    movementReason: 'purchase_receipt',
    reason: null,
    itemKind: 'material',
    itemId: MATERIAL_ID,
    quantityDelta: '10',
    valueDelta: '25.00',
    unitCost: '2.500000',
    stockValueAfter: '25.00',
    averageUnitCostAfter: '2.500000',
    occurredAt: '2026-12-18T17:05:00Z',
    ...overrides,
  }
}

/** Valorização inicial manual. */
export function openingEntry(overrides: Partial<ValuationEntry> = {}): ValuationEntry {
  return movementEntry({
    entryType: 'opening_valuation',
    source: 'manual',
    movementReason: null,
    quantityDelta: '0',
    valueDelta: '31.25',
    stockValueAfter: '31.25',
    ...overrides,
  })
}

/** Valorização inicial automática, originada por um movimento. */
export function automaticOpeningEntry(overrides: Partial<ValuationEntry> = {}): ValuationEntry {
  return openingEntry({
    source: 'automatic',
    originMovementId: '88888888-8888-4888-8888-888888888888',
    ...overrides,
  })
}

export function revaluationEntry(overrides: Partial<ValuationEntry> = {}): ValuationEntry {
  return movementEntry({
    entryType: 'revaluation',
    movementReason: null,
    reason: 'Inventário de dezembro',
    quantityDelta: '0',
    valueDelta: '8.75',
    unitCost: '3.200000',
    stockValueAfter: '40.00',
    averageUnitCostAfter: '3.200000',
    occurredAt: '2026-12-19T09:00:00Z',
    ...overrides,
  })
}

export const TOTALS: ValuationTotals = { stockValue: '1234.50', valuedItems: 3, uncostedItems: 2 }

/** Lista da loja: um material com custo e um sem custo, com totais gerais. */
export function valuationList(overrides: Partial<ValuationList> = {}): ValuationList {
  return {
    items: [itemValuation(), uncostedItem({ itemId: OTHER_MATERIAL_ID, quantity: '4' })],
    totals: TOTALS,
    ...overrides,
  }
}

/** `count` materiais com custo, em ordem de id (para paginação). */
export const valuedMaterials = (count: number): ItemValuation[] =>
  Array.from({ length: count }, (_, index) => itemValuation({ itemId: uuid('b', index + 1) }))

/** `count` lançamentos, do mais recente ao mais antigo. */
export const entries = (count: number): ValuationEntry[] =>
  Array.from({ length: count }, (_, index) =>
    movementEntry({
      id: uuid('c', index + 1),
      occurredAt: `2026-12-${String(19 - (index % 18)).padStart(2, '0')}T10:00:00Z`,
    }),
  )

/** Responde `listValuationEntries` fatiando `all` por `limit`/`offset`, como a API. */
export function paginateEntries<T>(all: T[]) {
  return (_kind: unknown, _id: string, { limit, offset }: PageRequest) =>
    okResult(all.slice(offset, offset + limit))
}

export type FakeValuationGateway = FakeGateway<ValuationGateway>

/**
 * Padrão: lista com um item de cada tipo, item com custo, sem histórico; escritas devolvem o
 * lançamento correspondente ao item pedido.
 */
export function createFakeValuationGateway(
  responses: Partial<Responders<ValuationGateway>> = {},
): FakeValuationGateway {
  return createFake<ValuationGateway>(
    {
      listValuation: okResult(valuationList()),
      getItemValuation: (kind, itemId) =>
        okResult(
          kind === 'variant'
            ? variantValuation({ itemId })
            : itemValuation({ itemKind: kind, itemId }),
        ),
      listValuationEntries: okResult([]),
      openingValuation: (kind, itemId, _key, request) =>
        okResult(
          openingEntry({
            id: NEW_ENTRY_ID,
            itemKind: kind,
            itemId,
            unitCost: request.unit_cost,
          }),
        ),
      revalue: (kind, itemId, _key, request) =>
        okResult(
          revaluationEntry({
            id: NEW_ENTRY_ID,
            itemKind: kind,
            itemId,
            reason: request.reason,
            stockValueAfter: request.stock_value,
          }),
        ),
    },
    responses,
  )
}
