import { describe, expect, it } from 'vitest'
import { parseRateInput } from './rateValue'

const RATE_PATTERN = /^[0-9]{1,9}(\.[0-9]{1,6})?$/

describe('parseRateInput', () => {
  it.each([
    ['0', '0'],
    ['25,5', '25.5'],
    ['25,50', '25.50'],
    ['R$ 25,50', '25.50'],
    ['1.234,567891', '1234.567891'],
    ['0,000001', '0.000001'],
    ['999.999.999,999999', '999999999.999999'],
    ['007', '7'],
  ])('aceita %s', (text, value) => {
    const result = parseRateInput(text)
    expect(result).toEqual({ ok: true, value })
    expect(value).toMatch(RATE_PATTERN)
  })

  it.each([
    ['', 'required'],
    ['   ', 'required'],
    ['-1', 'negative'],
    ['abc', 'invalid'],
    ['1,2,3', 'invalid'],
    ['1.234', 'ambiguous_dot'],
    ['1,1234567', 'too_many_decimals'],
    ['1000000000', 'too_large'],
    ['1234567890,5', 'too_large'],
  ])('recusa "%s" com %s', (text, error) => {
    expect(parseRateInput(text)).toEqual({ ok: false, error })
  })

  it('aceita nove dígitos inteiros e recusa dez', () => {
    expect(parseRateInput('999999999')).toEqual({ ok: true, value: '999999999' })
    expect(parseRateInput('1000000000')).toEqual({ ok: false, error: 'too_large' })
  })
})
