import { describe, expect, it } from 'vitest'
import { isBelowHundred, isPositiveDecimalText } from './decimalRange'

describe('isPositiveDecimalText', () => {
  it('só texto com algum dígito diferente de zero', () => {
    expect(isPositiveDecimalText('0')).toBe(false)
    expect(isPositiveDecimalText('0.000')).toBe(false)
    expect(isPositiveDecimalText('0.0001')).toBe(true)
    expect(isPositiveDecimalText('12')).toBe(true)
    expect(isPositiveDecimalText('10.000000')).toBe(true)
  })
})

describe('isBelowHundred', () => {
  it('parte inteira abaixo de 100', () => {
    expect(isBelowHundred('99.9999')).toBe(true)
    expect(isBelowHundred('100')).toBe(false)
    expect(isBelowHundred('100.0')).toBe(false)
    expect(isBelowHundred('0')).toBe(true)
    expect(isBelowHundred('005')).toBe(true)
    expect(isBelowHundred('0100')).toBe(false)
    expect(isBelowHundred('5.5')).toBe(true)
    expect(isBelowHundred('1000')).toBe(false)
  })
})
