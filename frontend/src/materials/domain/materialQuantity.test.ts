import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MATERIAL_QUANTITY_PATTERN, parseMaterialQuantityInput } from './materialQuantity'

const positive = (text: string) => parseMaterialQuantityInput(text, { sign: 'positive' })
const signed = (text: string) => parseMaterialQuantityInput(text, { sign: 'signed' })
const ok = (quantity: string) => ({ ok: true, quantity })
const err = (error: string) => ({ ok: false, error })

describe('parseMaterialQuantityInput positive', () => {
  it.each([
    ['1,5', '1.5'],
    ['0,000001', '0.000001'],
    ['1.234,567891', '1234.567891'],
    ['10', '10'],
    ['  2,5 ', '2.5'],
  ])('%s → %s', (input, expected) => {
    expect(positive(input)).toEqual(ok(expected))
  })

  it.each([
    ['-2', 'negative'],
    ['0', 'zero'],
    ['0,000', 'zero'],
    ['1,1234567', 'too_many_decimals'],
    ['abc', 'invalid'],
    ['', 'required'],
    ['   ', 'required'],
    ['1.234', 'ambiguous_dot'],
    ['1234567890123', 'too_large'],
    ['+', 'invalid'],
  ])('%s → erro %s', (input, error) => {
    expect(positive(input)).toEqual(err(error))
  })
})

describe('parseMaterialQuantityInput signed', () => {
  it.each([
    ['-2,25', '-2.25'],
    ['−2,25', '-2.25'],
    ['+5', '5'],
    ['5', '5'],
  ])('%s → %s', (input, expected) => {
    expect(signed(input)).toEqual(ok(expected))
  })

  it.each([
    ['-0', 'zero'],
    ['-', 'invalid'],
    ['--2', 'invalid'],
    ['-1,1234567', 'too_many_decimals'],
  ])('%s → erro %s', (input, error) => {
    expect(signed(input)).toEqual(err(error))
  })
})

describe('contrato', () => {
  it('todo resultado casa com o padrão', () => {
    for (const input of ['1,5', '0,000001', '1.234,567891', '10', '7,10']) {
      const result = positive(input)
      expect(result.ok && MATERIAL_QUANTITY_PATTERN.test(result.quantity)).toBe(true)
    }
    const negative = signed('-2,25')
    expect(negative.ok && MATERIAL_QUANTITY_PATTERN.test(negative.quantity)).toBe(true)
  })

  it('o módulo não usa conversão numérica', () => {
    const source = readFileSync(new URL('./materialQuantity.ts', import.meta.url), 'utf8')
    for (const forbidden of ['Number(', 'parseFloat', 'parseInt', 'toFixed', 'Intl.NumberFormat']) {
      expect(source.includes(forbidden)).toBe(false)
    }
  })
})
