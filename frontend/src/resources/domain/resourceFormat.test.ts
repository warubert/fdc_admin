import { describe, expect, it } from 'vitest'
import { formatRateBrl, formatRateEnd, rateSituationLabel, statusLabel } from './resourceFormat'

describe('formatRateBrl', () => {
  it.each([
    ['25.5', 'R$ 25,50'],
    ['25', 'R$ 25,00'],
    ['25.50', 'R$ 25,50'],
    ['1.234567', 'R$ 1,234567'],
    ['0', 'R$ 0,00'],
    ['0.000001', 'R$ 0,000001'],
    ['1234567.5', 'R$ 1.234.567,50'],
    ['999999999.999999', 'R$ 999.999.999,999999'],
  ])('%s → %s', (value, text) => expect(formatRateBrl(value)).toBe(text))
})

describe('rótulos', () => {
  it('situação da taxa', () => {
    expect(rateSituationLabel('current')).toBe('Vigente')
    expect(rateSituationLabel('future')).toBe('Futura')
    expect(rateSituationLabel('ended')).toBe('Encerrada')
    expect(rateSituationLabel('cancelled')).toBe('Cancelada')
  })

  it('fim da vigência', () => {
    expect(formatRateEnd('2026-12-31')).toBe('até 31/12/2026')
    expect(formatRateEnd(null)).toBe('sem fim')
  })

  it('estado do recurso', () => {
    expect(statusLabel('active')).toBe('Ativo')
    expect(statusLabel('inactive')).toBe('Inativo')
  })
})
