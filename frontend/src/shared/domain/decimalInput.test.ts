import { describe, expect, it } from 'vitest'
import { parseDecimalInput, type DecimalInputOptions } from './decimalInput'

const PRICE: DecimalInputOptions = { maxFractionDigits: 2, dotThreeDigits: 'thousands' }
const COST: DecimalInputOptions = { maxFractionDigits: 6, dotThreeDigits: 'ambiguous' }

describe('parseDecimalInput com duas casas e ponto como milhar', () => {
  it.each([
    ['129,90', '129.90'],
    ['129', '129'],
    ['129,9', '129.9'],
    ['129.90', '129.90'],
    ['1.234,56', '1234.56'],
    ['1.234', '1234'],
    ['1.234.567', '1234567'],
    [' R$ 10,00 ', '10.00'],
    ['007,10', '7.10'],
    ['000', '0'],
    ['999999999999,99', '999999999999.99'],
  ])('aceita %j como %j', (text, amount) => {
    expect(parseDecimalInput(text, PRICE)).toEqual({ ok: true, amount })
  })

  it.each([
    ['', 'required'],
    ['R$', 'required'],
    ['-5', 'negative'],
    ['10,999', 'too_many_decimals'],
    ['1.5555', 'too_many_decimals'],
    ['abc', 'invalid'],
    ['1,2,3', 'invalid'],
    ['12,', 'invalid'],
    ['1234567890123', 'too_large'],
  ])('recusa %j com %s', (text, error) => {
    expect(parseDecimalInput(text, PRICE)).toEqual({ ok: false, error })
  })
})

describe('parseDecimalInput com seis casas e ponto ambíguo', () => {
  it.each([
    ['12,345678', '12.345678'],
    ['1.234,5', '1234.5'],
    ['0,000001', '0.000001'],
    ['12.5', '12.5'],
    ['12.3456', '12.3456'],
    ['R$ 3,10', '3.10'],
    ['0', '0'],
    ['1.234.567', '1234567'],
    ['1234.567', '1234.567'],
  ])('aceita %j como %j', (text, amount) => {
    expect(parseDecimalInput(text, COST)).toEqual({ ok: true, amount })
  })

  it.each([
    ['1.234', 'ambiguous_dot'],
    ['0.125', 'ambiguous_dot'],
    ['1,1234567', 'too_many_decimals'],
    ['1.1234567', 'too_many_decimals'],
    ['-1', 'negative'],
    ['abc', 'invalid'],
    ['1,2,3', 'invalid'],
    ['', 'required'],
    ['1234567890123', 'too_large'],
  ])('recusa %j com %s', (text, error) => {
    expect(parseDecimalInput(text, COST)).toEqual({ ok: false, error })
  })
})
