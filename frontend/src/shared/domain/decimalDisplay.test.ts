import { describe, expect, it } from 'vitest'
import { formatCost, formatFixedDecimal, formatMoney, formatPercent } from './decimalDisplay'

describe('formatFixedDecimal', () => {
  it('completa a fração com zeros até as casas pedidas', () => {
    expect(formatFixedDecimal('33.333333', 6)).toBe('33,333333')
    expect(formatFixedDecimal('33.33', 6)).toBe('33,330000')
    expect(formatFixedDecimal('0', 6)).toBe('0,000000')
    expect(formatFixedDecimal('5', 2)).toBe('5,00')
  })

  it('agrupa o milhar com ponto', () => {
    expect(formatFixedDecimal('1234567.5', 2)).toBe('1.234.567,50')
    expect(formatFixedDecimal('999', 2)).toBe('999,00')
    expect(formatFixedDecimal('1000', 2)).toBe('1.000,00')
  })

  it('preserva o sinal negativo com "−"', () => {
    expect(formatFixedDecimal('-12.5', 2)).toBe('−12,50')
    expect(formatFixedDecimal('-0.000001', 6)).toBe('−0,000001')
  })

  it('nunca corta nem arredonda texto com mais casas', () => {
    expect(formatFixedDecimal('1.23456789', 6)).toBe('1,23456789')
    expect(formatFixedDecimal('2.999', 2)).toBe('2,999')
  })

  it('devolve o texto como veio quando não é decimal', () => {
    expect(formatFixedDecimal('abc', 2)).toBe('abc')
  })
})

describe('formatCost, formatMoney e formatPercent', () => {
  it('formatCost usa seis casas', () => {
    expect(formatCost('12.5')).toBe('12,500000')
  })

  it('formatMoney usa R$ e duas casas, com sinal antes do símbolo', () => {
    expect(formatMoney('1234.5')).toBe('R$ 1.234,50')
    expect(formatMoney('-1')).toBe('−R$ 1,00')
  })

  it('formatPercent usa duas casas e " %"', () => {
    expect(formatPercent('33.3')).toBe('33,30 %')
    expect(formatPercent('-5')).toBe('−5,00 %')
  })
})
