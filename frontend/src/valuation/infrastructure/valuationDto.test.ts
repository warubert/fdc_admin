import { describe, expect, it } from 'vitest'
import { toEntryList, toItemValuation, toValuationEntry, toValuationList } from './valuationDto'

const ITEM_ID = '11111111-1111-4111-8111-111111111111'
const ENTRY_ID = '22222222-2222-4222-8222-222222222222'

const PRODUCT_ID = '44444444-4444-4444-8444-444444444444'

const rawItem = (overrides: Record<string, unknown> = {}) => ({
  item_kind: 'material',
  item_id: ITEM_ID,
  sku: null,
  product_id: null,
  product_name: null,
  material_name: 'Tecido algodão',
  base_unit: 'm',
  quantity: '12.5',
  unit: 'm',
  has_cost: true,
  stock_value: '31.25',
  average_unit_cost: '2.500000',
  ...overrides,
})

const rawVariantItem = (overrides: Record<string, unknown> = {}) =>
  rawItem({
    item_kind: 'variant',
    sku: 'CAM-P-AZUL',
    product_id: PRODUCT_ID,
    product_name: 'Camiseta básica',
    material_name: null,
    base_unit: null,
    quantity: '14',
    unit: 'unit',
    stock_value: '27412.98',
    ...overrides,
  })

const rawEntry = (overrides: Record<string, unknown> = {}) => ({
  id: ENTRY_ID,
  entry_type: 'movement',
  movement_reason: 'purchase',
  item_kind: 'material',
  item_id: ITEM_ID,
  quantity_delta: '10',
  value_delta: '25.00',
  unit_cost: '2.500000',
  stock_value_after: '25.00',
  average_unit_cost_after: '2.500000',
  actor_user_id: '33333333-3333-4333-8333-333333333333',
  occurred_at: '2026-12-19T10:00:00Z',
  ...overrides,
})

describe('toItemValuation', () => {
  it('traduz snake_case para camelCase', () => {
    expect(toItemValuation(rawItem())).toEqual({
      itemKind: 'material',
      itemId: ITEM_ID,
      variant: null,
      material: { name: 'Tecido algodão', baseUnit: 'm' },
      quantity: '12.5',
      unit: 'm',
      hasCost: true,
      stockValue: '31.25',
      averageUnitCost: '2.500000',
    })
  })

  it('traduz a identificação da variante (ADR-025)', () => {
    expect(toItemValuation(rawVariantItem())).toMatchObject({
      itemKind: 'variant',
      variant: { sku: 'CAM-P-AZUL', productId: PRODUCT_ID, productName: 'Camiseta básica' },
      material: null,
    })
  })

  it.each([
    ['variante sem sku', rawVariantItem({ sku: null })],
    ['variante sem produto', rawVariantItem({ product_id: null })],
    ['variante sem nome do produto', rawVariantItem({ product_name: '' })],
    ['variante com nome de material', rawVariantItem({ material_name: 'Tecido' })],
    ['variante sem os campos de material', rawVariantItem({ material_name: undefined })],
    ['material sem nome', rawItem({ material_name: null })],
    ['material sem unidade-base', rawItem({ base_unit: null })],
    ['material com sku', rawItem({ sku: 'X' })],
    ['material sem os campos de variante', rawItem({ product_id: undefined })],
  ])('identificação fora do contrato (%s) → null', (_, value) => {
    expect(toItemValuation(value)).toBeNull()
  })

  it('preserva nulos de item sem custo', () => {
    expect(
      toItemValuation(rawItem({ has_cost: false, stock_value: null, average_unit_cost: null })),
    ).toMatchObject({ hasCost: false, stockValue: null, averageUnitCost: null })
  })

  it('item_id ou item_kind divergentes do pedido → null', () => {
    expect(toItemValuation(rawItem(), { kind: 'material', id: ITEM_ID })).not.toBeNull()
    expect(toItemValuation(rawItem(), { kind: 'material', id: 'outro' })).toBeNull()
    expect(toItemValuation(rawItem(), { kind: 'variant', id: ITEM_ID })).toBeNull()
  })

  it.each([
    ['não é objeto', 'texto'],
    ['item_kind desconhecido', rawItem({ item_kind: 'produto' })],
    ['quantity inválida', rawItem({ quantity: 'dez' })],
    ['unit vazio', rawItem({ unit: '' })],
    ['has_cost não booleano', rawItem({ has_cost: 'sim' })],
    ['stock_value com três casas', rawItem({ stock_value: '1.234' })],
    ['stock_value ausente', rawItem({ stock_value: undefined })],
    ['custo médio com sete casas', rawItem({ average_unit_cost: '1.1234567' })],
    ['custo médio negativo', rawItem({ average_unit_cost: '-1.00' })],
    ['stock_value em notação científica', rawItem({ stock_value: '1e3' })],
  ])('%s → null', (_, value) => {
    expect(toItemValuation(value)).toBeNull()
  })

  it('aceita valor negativo (Money) e quantidade negativa', () => {
    expect(toItemValuation(rawItem({ stock_value: '-3.50', quantity: '-1' }))).not.toBeNull()
  })
})

describe('toValuationEntry', () => {
  it('traduz e descarta o autor', () => {
    const entry = toValuationEntry(rawEntry())
    expect(entry).toEqual({
      id: ENTRY_ID,
      entryType: 'movement',
      source: null,
      originMovementId: null,
      movementReason: 'purchase',
      reason: null,
      itemKind: 'material',
      itemId: ITEM_ID,
      quantityDelta: '10',
      valueDelta: '25.00',
      unitCost: '2.500000',
      stockValueAfter: '25.00',
      averageUnitCostAfter: '2.500000',
      occurredAt: '2026-12-19T10:00:00Z',
    })
    expect(entry).not.toHaveProperty('actorUserId')
    expect(entry).not.toHaveProperty('actor_user_id')
  })

  it('valorização inicial automática, com movimento de origem', () => {
    expect(
      toValuationEntry(
        rawEntry({
          entry_type: 'opening_valuation',
          source: 'automatic',
          origin_movement_id: 'mov-9',
          movement_reason: null,
          quantity_delta: '0',
        }),
      ),
    ).toMatchObject({
      entryType: 'opening_valuation',
      source: 'automatic',
      originMovementId: 'mov-9',
    })
  })

  it('reavaliação com motivo e replayed', () => {
    expect(
      toValuationEntry(
        rawEntry({ entry_type: 'revaluation', reason: 'Inventário', replayed: true }),
      ),
    ).toMatchObject({ entryType: 'revaluation', reason: 'Inventário', replayed: true })
  })

  it('nulos de valor preservados', () => {
    expect(
      toValuationEntry(
        rawEntry({
          value_delta: null,
          unit_cost: null,
          stock_value_after: null,
          average_unit_cost_after: null,
        }),
      ),
    ).toMatchObject({ valueDelta: null, unitCost: null, stockValueAfter: null })
  })

  it('item_id ou item_kind divergentes → null', () => {
    expect(toValuationEntry(rawEntry(), { kind: 'material', id: 'outro' })).toBeNull()
    expect(toValuationEntry(rawEntry(), { kind: 'variant', id: ITEM_ID })).toBeNull()
    expect(toValuationEntry(rawEntry(), { kind: 'material', id: ITEM_ID })).not.toBeNull()
  })

  it.each([
    ['entry_type desconhecido', rawEntry({ entry_type: 'outro' })],
    ['source desconhecido', rawEntry({ source: 'robo' })],
    ['quantity_delta inválido', rawEntry({ quantity_delta: '1,5' })],
    ['value_delta com três casas', rawEntry({ value_delta: '1.001' })],
    ['unit_cost negativo', rawEntry({ unit_cost: '-1.000000' })],
    ['unit_cost com sete casas', rawEntry({ unit_cost: '1.0000001' })],
    ['stock_value_after inválido', rawEntry({ stock_value_after: 'x' })],
    ['actor_user_id ausente', rawEntry({ actor_user_id: undefined })],
    ['occurred_at inválido', rawEntry({ occurred_at: 'ontem' })],
    ['id vazio', rawEntry({ id: '' })],
    ['replayed não booleano', rawEntry({ replayed: 'sim' })],
    ['reason não texto', rawEntry({ reason: 3 })],
  ])('%s → null', (_, value) => {
    expect(toValuationEntry(value)).toBeNull()
  })
})

describe('toValuationList e toEntryList', () => {
  const totals = { stock_value: '1234.50', valued_items: 3, uncosted_items: 2 }

  it('lista com totais', () => {
    expect(toValuationList({ items: [rawItem()], totals })).toEqual({
      items: [toItemValuation(rawItem())],
      totals: { stockValue: '1234.50', valuedItems: 3, uncostedItems: 2 },
    })
  })

  it.each([
    ['sem totais', { items: [] }],
    ['item inválido', { items: [rawItem({ quantity: 'x' })], totals }],
    ['stock_value dos totais inválido', { items: [], totals: { ...totals, stock_value: '1.234' } }],
    ['contador não inteiro', { items: [], totals: { ...totals, valued_items: 1.5 } }],
    ['contador negativo', { items: [], totals: { ...totals, uncosted_items: -1 } }],
    ['items não é lista', { items: 'x', totals }],
  ])('%s → null', (_, value) => {
    expect(toValuationList(value)).toBeNull()
  })

  it('lista de lançamentos do item pedido', () => {
    expect(toEntryList([rawEntry()], { kind: 'material', id: ITEM_ID })).toHaveLength(1)
    expect(toEntryList([rawEntry()], { kind: 'material', id: 'outro' })).toBeNull()
    expect(toEntryList({}, { kind: 'material', id: ITEM_ID })).toBeNull()
  })
})
