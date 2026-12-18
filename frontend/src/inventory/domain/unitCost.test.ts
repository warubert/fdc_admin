import { describe, expect, it } from 'vitest'
import { isUnitCost, parseUnitCostInput } from './unitCost'

describe('parseUnitCostInput', () => {
  it.each([
    ['12,345678', '12.345678'],
    ['1.234,5', '1234.5'],
    ['0,000001', '0.000001'],
    ['12.5', '12.5'],
    ['12.3456', '12.3456'],
    ['R$ 3,10', '3.10'],
    ['0', '0'],
  ])('aceita %j como %j', (text, unitCost) => {
    expect(parseUnitCostInput(text)).toEqual({ ok: true, unitCost })
  })

  it.each([
    ['', 'required'],
    ['-1', 'negative'],
    ['abc', 'invalid'],
    ['1,2,3', 'invalid'],
    ['1,1234567', 'too_many_decimals'],
    ['1234567890123', 'too_large'],
    ['1.234', 'ambiguous_dot'],
    ['0.125', 'ambiguous_dot'],
  ])('recusa %j com %s', (text, error) => {
    expect(parseUnitCostInput(text)).toEqual({ ok: false, error })
  })
})

describe('isUnitCost', () => {
  it.each(['0', '12.5', '0.000001', '999999999999.123456'])('aceita %j', (value) => {
    expect(isUnitCost(value)).toBe(true)
  })
  it.each(['', '1.', '.5', '1,5', '-1', '1.1234567', 12, null, undefined])('recusa %j', (value) => {
    expect(isUnitCost(value)).toBe(false)
  })
})
