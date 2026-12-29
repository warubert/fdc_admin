import { describe, expect, it } from 'vitest'
import { formatPostalCode, normalizePostalCode } from './postalCode'

describe('normalizePostalCode', () => {
  it.each(['01000000', '01000-000', '  01000-000  '])('aceita %j', (text) => {
    expect(normalizePostalCode(text)).toBe('01000000')
  })

  it.each(['', '0100000', '010000000', '0100a000', '0100-0000', '01000--000', '01000 000'])(
    'recusa %j',
    (text) => {
      expect(normalizePostalCode(text)).toBeNull()
    },
  )
})

describe('formatPostalCode', () => {
  it('mostra 00000-000', () => {
    expect(formatPostalCode('01999999')).toBe('01999-999')
  })
})
