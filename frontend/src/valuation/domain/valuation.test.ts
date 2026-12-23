import { describe, expect, it } from 'vitest'
import {
  itemValuation,
  movementEntry,
  openingEntry,
  automaticOpeningEntry,
  revaluationEntry,
  uncostedItem,
} from '../application/testing/fakeValuationGateway'
import { canOpeningValue, canRevalue, entryTypeLabel } from './valuation'

describe('entryTypeLabel', () => {
  it('movimento da variante usa o motivo do estoque da variante', () => {
    expect(entryTypeLabel(movementEntry({ movementReason: 'inventory_count' }), 'variant')).toBe(
      'Movimento — Contagem de inventário',
    )
  })

  it('movimento do material usa o motivo do estoque do material', () => {
    expect(entryTypeLabel(movementEntry({ movementReason: 'purchase_receipt' }), 'material')).toBe(
      'Movimento — Recebimento de compra',
    )
  })

  it('movimento sem motivo conhecido', () => {
    expect(entryTypeLabel(movementEntry({ movementReason: null }), 'material')).toBe('Movimento')
    expect(entryTypeLabel(movementEntry({ movementReason: 'zzz' }), 'material')).toBe(
      'Movimento — Outro motivo',
    )
  })

  it('valorização inicial manual e automática', () => {
    expect(entryTypeLabel(openingEntry(), 'material')).toBe('Valorização inicial manual')
    expect(entryTypeLabel(automaticOpeningEntry(), 'material')).toBe(
      'Valorização inicial automática',
    )
  })

  it('reavaliação', () => {
    expect(entryTypeLabel(revaluationEntry(), 'material')).toBe('Reavaliação')
  })
})

describe('canOpeningValue e canRevalue', () => {
  it('valorização inicial: sem custo e quantidade positiva', () => {
    expect(canOpeningValue(uncostedItem({ quantity: '4' }))).toBe(true)
    expect(canOpeningValue(uncostedItem({ quantity: '0.000001' }))).toBe(true)
    expect(canOpeningValue(uncostedItem({ quantity: '0' }))).toBe(false)
    expect(canOpeningValue(uncostedItem({ quantity: '0.000000' }))).toBe(false)
    expect(canOpeningValue(uncostedItem({ quantity: '-2' }))).toBe(false)
    expect(canOpeningValue(itemValuation())).toBe(false)
  })

  it('reavaliação: com custo e quantidade positiva', () => {
    expect(canRevalue(itemValuation({ quantity: '12.5' }))).toBe(true)
    expect(canRevalue(itemValuation({ quantity: '0' }))).toBe(false)
    expect(canRevalue(itemValuation({ quantity: '-1' }))).toBe(false)
    expect(canRevalue(uncostedItem())).toBe(false)
  })

  it('compara por texto, sem perder precisão em valores enormes', () => {
    expect(canRevalue(itemValuation({ quantity: '9999999999999999999999.000001' }))).toBe(true)
  })
})
