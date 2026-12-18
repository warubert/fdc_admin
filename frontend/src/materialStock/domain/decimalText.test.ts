import { describe, expect, it } from 'vitest'
import {
  addDecimalText,
  formatSignedDecimalText,
  isDecimalText,
  isNegativeDecimalText,
} from './decimalText'

describe('isDecimalText', () => {
  it('"unsigned": até seis casas, sem sinal', () => {
    for (const ok of ['0', '12', '12.5', '0.000001', '1234.123456'])
      expect(isDecimalText(ok, 'unsigned')).toBe(true)
    for (const bad of ['-1', '01', '1.', '.5', '1,5', '1e3', '1.1234567', '', ' 1', '+1'])
      expect(isDecimalText(bad, 'unsigned')).toBe(false)
  })

  it('"signed": até seis casas, com sinal opcional', () => {
    for (const ok of ['0', '-1', '-0.5', '12.123456'])
      expect(isDecimalText(ok, 'signed')).toBe(true)
    for (const bad of ['--1', '01', '-01', '1.', '.5', '1,5', '1e3', '-1.1234567', '+1'])
      expect(isDecimalText(bad, 'signed')).toBe(false)
  })

  it('"free": casas livres com sinal opcional (disponibilidade)', () => {
    for (const ok of ['0', '-2.5', '10.1234567890', '007'])
      expect(isDecimalText(ok, 'free')).toBe(true)
    for (const bad of ['1.', '.5', '1,5', '1e3', 'abc', '', 5, null, undefined])
      expect(isDecimalText(bad, 'free')).toBe(false)
  })
})

describe('addDecimalText', () => {
  it('soma exata com sinais', () => {
    expect(addDecimalText('1.5', '-0.25')).toBe('1.25')
    expect(addDecimalText('0', '-2.5')).toBe('-2.5')
    expect(addDecimalText('0.000001', '0.999999')).toBe('1')
    expect(addDecimalText('-1', '1')).toBe('0')
    expect(addDecimalText('-0', '0')).toBe('0')
    expect(addDecimalText('12', '3.5')).toBe('15.5')
  })

  it('casas diferentes e valores grandes sem perda', () => {
    expect(addDecimalText('1', '0.5')).toBe('1.5')
    expect(addDecimalText('1.100000', '2.2')).toBe('3.3')
    expect(addDecimalText('99999999999999999999.000001', '1')).toBe('100000000000000000000.000001')
    expect(addDecimalText('-99999999999999999999', '-1')).toBe('-100000000000000000000')
  })
})

describe('isNegativeDecimalText', () => {
  it('reconhece só valores estritamente negativos', () => {
    expect(isNegativeDecimalText('-0.5')).toBe(true)
    expect(isNegativeDecimalText('0')).toBe(false)
    expect(isNegativeDecimalText('-0')).toBe(false)
    expect(isNegativeDecimalText('-0.000000')).toBe(false)
    expect(isNegativeDecimalText('3')).toBe(false)
  })
})

describe('formatSignedDecimalText', () => {
  it('formata com sinal explícito', () => {
    expect(formatSignedDecimalText('1.5')).toBe('+1,5')
    expect(formatSignedDecimalText('-2.5')).toBe('−2,5')
    expect(formatSignedDecimalText('0')).toBe('0')
    expect(formatSignedDecimalText('-0.000000')).toBe('0')
    expect(formatSignedDecimalText('1234.5')).toBe('+1.234,5')
    expect(formatSignedDecimalText('-1234.5')).toBe('−1.234,5')
  })
})
