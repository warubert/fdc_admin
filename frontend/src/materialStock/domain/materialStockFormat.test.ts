import { describe, expect, it } from 'vitest'
import { materialMovement } from '../application/testing/fakeMaterialStockGateway'
import {
  baseEquivalent,
  formatMaterialQuantity,
  formatMovementQuantity,
  materialReasonLabel,
  reservationOriginLabel,
  reservationRemaining,
} from './materialStockFormat'

describe('formatMaterialQuantity', () => {
  it('quantidade com o símbolo da unidade', () => {
    expect(formatMaterialQuantity('12.5', 'm')).toBe('12,5 m')
    expect(formatMaterialQuantity('0', 'm')).toBe('0 m')
    expect(formatMaterialQuantity('1234.5', 'kg')).toBe('1.234,5 kg')
    expect(formatMaterialQuantity('3', 'unit')).toBe('3 un')
  })

  it('valor negativo com o sinal de menos U+2212', () => {
    expect(formatMaterialQuantity('-2.5', 'm')).toBe('−2,5 m')
    expect(formatMaterialQuantity('-123456', 'g')).toBe('−123.456 g')
  })
})

describe('formatMovementQuantity', () => {
  it('quantidade do movimento com sinal explícito', () => {
    expect(formatMovementQuantity('150', 'cm')).toBe('+150 cm')
    expect(formatMovementQuantity('-2.5', 'm')).toBe('−2,5 m')
  })
})

describe('baseEquivalent', () => {
  it('só quando a unidade informada difere da base', () => {
    expect(baseEquivalent(materialMovement())).toBeNull()
    expect(
      baseEquivalent(
        materialMovement({ inputQuantity: '150', inputUnit: 'cm', quantityDelta: '1.5' }),
      ),
    ).toBe('= +1,5 m')
    expect(
      baseEquivalent(
        materialMovement({ inputQuantity: '-250', inputUnit: 'cm', quantityDelta: '-2.5' }),
      ),
    ).toBe('= −2,5 m')
  })
})

describe('materialReasonLabel', () => {
  it('motivos manuais, de compra, da produção e desconhecido', () => {
    expect(materialReasonLabel('opening_stock')).toBe('Estoque inicial')
    expect(materialReasonLabel('inventory_count')).toBe('Contagem de inventário')
    expect(materialReasonLabel('damage')).toBe('Avaria')
    expect(materialReasonLabel('loss')).toBe('Perda')
    expect(materialReasonLabel('internal_use')).toBe('Uso interno')
    expect(materialReasonLabel('return')).toBe('Devolução')
    expect(materialReasonLabel('other')).toBe('Outro')
    expect(materialReasonLabel('purchase_receipt')).toBe('Recebimento de compra')
    expect(materialReasonLabel('production_consumption')).toBe('Consumo da produção')
    expect(materialReasonLabel('production_loss')).toBe('Perda da produção')
    expect(materialReasonLabel('production_return')).toBe('Devolução da produção')
    expect(materialReasonLabel('algo_novo')).toBe('Outro motivo')
  })
})

describe('reservationRemaining', () => {
  it('quantidade menos consumida, exata', () => {
    expect(reservationRemaining({ quantity: '15', consumedQuantity: '5' })).toBe('10')
    expect(reservationRemaining({ quantity: '1', consumedQuantity: '0.000001' })).toBe('0.999999')
    expect(reservationRemaining({ quantity: '1.5', consumedQuantity: '1.5' })).toBe('0')
    expect(reservationRemaining({ quantity: '1', consumedQuantity: '2.5' })).toBe('-1.5')
  })
})

describe('reservationOriginLabel', () => {
  it('ordem de produção e outra origem', () => {
    expect(reservationOriginLabel('production_order')).toBe('Ordem de produção')
    expect(reservationOriginLabel('algo')).toBe('Outra origem')
  })
})
