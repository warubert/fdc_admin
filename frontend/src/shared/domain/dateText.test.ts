import { describe, expect, it } from 'vitest'
import { formatDateText } from './dateText'

describe('formatDateText', () => {
  it('converte AAAA-MM-DD em DD/MM/AAAA sem usar Date', () => {
    expect(formatDateText('2026-12-21')).toBe('21/12/2026')
    expect(formatDateText('2000-01-01')).toBe('01/01/2000')
  })

  it('devolve o texto como veio quando não é uma data', () => {
    expect(formatDateText('ontem')).toBe('ontem')
  })
})
