import { describe, expect, it } from 'vitest'
import { formatBrl, isAmount, isZeroAmount, parsePriceInput, toPriceInputValue } from './money'

describe('parsePriceInput', () => {
  it.each([
    ['129,90', '129.90'],
    ['129', '129'],
    ['129,9', '129.9'],
    ['129.90', '129.90'],
    ['0,5', '0.5'],
    ['1.234,56', '1234.56'],
    ['1.234', '1234'],
    ['1.234.567', '1234567'],
    [' R$ 10,00 ', '10.00'],
    ['r$5', '5'],
    ['R$ 5', '5'],
    ['007,10', '7.10'],
    ['000', '0'],
    ['0', '0'],
    ['999999999999,99', '999999999999.99'],
    ['12.5', '12.5'],
  ])('aceita %j como %j', (text, amount) => {
    expect(parsePriceInput(text)).toEqual({ ok: true, amount })
  })

  it.each([
    ['', 'required'],
    ['   ', 'required'],
    ['R$', 'required'],
    ['R$  ', 'required'],
    ['-5', 'negative'],
    ['-0,50', 'negative'],
    ['10,999', 'too_many_decimals'],
    ['1.5555', 'too_many_decimals'],
    ['abc', 'invalid'],
    ['1,2,3', 'invalid'],
    ['12,', 'invalid'],
    ['1.23,45', 'invalid'],
    ['12.34.5', 'invalid'],
    [',', 'invalid'],
    ['.', 'invalid'],
    [',50', 'invalid'],
    ['1234567890123', 'too_large'],
    ['1.234.567.890.123,00', 'too_large'],
  ])('recusa %j com %s', (text, error) => {
    expect(parsePriceInput(text)).toEqual({ ok: false, error })
  })
})

describe('isAmount', () => {
  it.each(['0', '129.90', '1234.5', '999999999999.99'])('aceita %j', (value) => {
    expect(isAmount(value)).toBe(true)
  })

  it.each([129.9, 0, null, undefined, '1.234', '-1', '', '1.', '.5', '1,5', {}])(
    'recusa %j',
    (value) => {
      expect(isAmount(value)).toBe(false)
    },
  )
})

describe('isZeroAmount', () => {
  it.each(['0', '0.0', '0.00'])('%j é zero', (value) => expect(isZeroAmount(value)).toBe(true))
  it.each(['0.01', '1', '10.00'])('%j não é zero', (value) =>
    expect(isZeroAmount(value)).toBe(false),
  )
})

describe('formatBrl', () => {
  it.each([
    ['129.90', 'R$ 129,90'],
    ['1234567.5', 'R$ 1.234.567,50'],
    ['0', 'R$ 0,00'],
    ['0.05', 'R$ 0,05'],
    ['7', 'R$ 7,00'],
    ['999.9', 'R$ 999,90'],
    ['1000', 'R$ 1.000,00'],
    ['999999999999.99', 'R$ 999.999.999.999,99'],
  ])('%j vira %j', (amount, text) => expect(formatBrl(amount)).toBe(text))
})

describe('toPriceInputValue', () => {
  it.each([
    ['129.90', '129,90'],
    ['1234.5', '1234,5'],
    ['7', '7'],
  ])('%j vira %j', (amount, text) => expect(toPriceInputValue(amount)).toBe(text))
})
