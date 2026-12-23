import { describe, expect, it } from 'vitest'
import { validateOverheadRate } from './overheadRateDraft'

const valid = { hourlyRate: '12,5', effectiveFrom: '2027-01-01' }

describe('validateOverheadRate (R4)', () => {
  it('normaliza para o corpo do contrato, sem arredondar', () => {
    expect(
      validateOverheadRate({ hourlyRate: '1.234,567891', effectiveFrom: '2027-01-01' }),
    ).toEqual({
      ok: true,
      request: { hourly_rate: '1234.567891', effective_from: '2027-01-01' },
    })
    expect(validateOverheadRate(valid)).toEqual({
      ok: true,
      request: { hourly_rate: '12.5', effective_from: '2027-01-01' },
    })
  })

  it('aceita zero e o máximo', () => {
    expect(validateOverheadRate({ ...valid, hourlyRate: '0' }).ok).toBe(true)
    expect(validateOverheadRate({ ...valid, hourlyRate: '999.999.999,999999' })).toMatchObject({
      ok: true,
      request: { hourly_rate: '999999999.999999' },
    })
  })

  it('valor vazio, inválido, negativo e ambíguo', () => {
    expect(validateOverheadRate({ ...valid, hourlyRate: ' ' })).toEqual({
      ok: false,
      errors: { hourlyRate: 'required' },
    })
    for (const text of ['abc', '-1', '1.234', '1,2,3']) {
      expect(validateOverheadRate({ ...valid, hourlyRate: text })).toEqual({
        ok: false,
        errors: { hourlyRate: 'invalid' },
      })
    }
  })

  it('recusa sete casas e valor acima do máximo', () => {
    expect(validateOverheadRate({ ...valid, hourlyRate: '1,1234567' })).toEqual({
      ok: false,
      errors: { hourlyRate: 'too_many_decimals' },
    })
    expect(validateOverheadRate({ ...valid, hourlyRate: '1.000.000.000' })).toEqual({
      ok: false,
      errors: { hourlyRate: 'too_large' },
    })
  })

  it('data vazia, fora de 2000–9999 ou inexistente', () => {
    expect(validateOverheadRate({ ...valid, effectiveFrom: '' })).toEqual({
      ok: false,
      errors: { effectiveFrom: 'required' },
    })
    for (const date of ['1999-12-31', '+010000-01-01', '12345-01-01', '2026-02-30', 'ontem']) {
      expect(validateOverheadRate({ ...valid, effectiveFrom: date })).toEqual({
        ok: false,
        errors: { effectiveFrom: 'out_of_range' },
      })
    }
    expect(validateOverheadRate({ ...valid, effectiveFrom: '2000-01-01' }).ok).toBe(true)
    expect(validateOverheadRate({ ...valid, effectiveFrom: '9999-12-31' }).ok).toBe(true)
  })

  it('devolve os dois erros juntos', () => {
    expect(validateOverheadRate({ hourlyRate: '', effectiveFrom: '' })).toEqual({
      ok: false,
      errors: { hourlyRate: 'required', effectiveFrom: 'required' },
    })
  })
})
