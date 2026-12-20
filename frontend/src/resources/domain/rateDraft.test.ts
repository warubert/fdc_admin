import { describe, expect, it } from 'vitest'
import { machineRatePreview, validateLaborRateDraft, validateMachineRateDraft } from './rateDraft'

describe('validateLaborRateDraft', () => {
  it('normaliza valor e data', () => {
    expect(
      validateLaborRateDraft({ hourlyRateText: '25,5', effectiveFromText: '2026-12-01' }),
    ).toEqual({ ok: true, request: { hourlyRate: '25.5', effectiveFrom: '2026-12-01' } })
  })

  it('zero é taxa válida', () => {
    const result = validateLaborRateDraft({ hourlyRateText: '0', effectiveFromText: '2026-12-01' })
    expect(result).toEqual({ ok: true, request: { hourlyRate: '0', effectiveFrom: '2026-12-01' } })
  })

  it('erros por campo de valor e data', () => {
    expect(validateLaborRateDraft({ hourlyRateText: '', effectiveFromText: '' })).toEqual({
      ok: false,
      errors: { hourlyRate: 'required', effectiveFrom: 'required' },
    })
    expect(
      validateLaborRateDraft({ hourlyRateText: '1.234', effectiveFromText: '2026-02-30' }),
    ).toEqual({ ok: false, errors: { hourlyRate: 'ambiguous_dot', effectiveFrom: 'invalid' } })
    expect(
      validateLaborRateDraft({ hourlyRateText: '-1', effectiveFromText: '1999-12-31' }),
    ).toEqual({ ok: false, errors: { hourlyRate: 'negative', effectiveFrom: 'out_of_range' } })
  })

  it('data com ano de seis dígitos fica fora do intervalo', () => {
    const result = validateLaborRateDraft({
      hourlyRateText: '1',
      effectiveFromText: '275760-09-13',
    })
    expect(result).toEqual({ ok: false, errors: { effectiveFrom: 'out_of_range' } })
  })

  it('texto fora do formato de data é inválido', () => {
    const result = validateLaborRateDraft({ hourlyRateText: '1', effectiveFromText: '01/12/2026' })
    expect(result).toEqual({ ok: false, errors: { effectiveFrom: 'invalid' } })
  })
})

describe('validateMachineRateDraft', () => {
  const base = {
    depreciationText: '1,2',
    energyText: '0,35',
    maintenanceText: '0,45',
    effectiveFromText: '2026-12-01',
  }

  it('normaliza os três componentes e a data, sem total', () => {
    const result = validateMachineRateDraft(base)
    expect(result).toEqual({
      ok: true,
      request: {
        depreciationPerHour: '1.2',
        energyPerHour: '0.35',
        maintenancePerHour: '0.45',
        effectiveFrom: '2026-12-01',
      },
    })
    expect(JSON.stringify(result)).not.toContain('hourlyRate')
  })

  it('zero é válido em qualquer componente', () => {
    const result = validateMachineRateDraft({ ...base, energyText: '0' })
    expect(result.ok && result.request.energyPerHour).toBe('0')
  })

  it('erro por componente e por data', () => {
    expect(
      validateMachineRateDraft({
        depreciationText: '',
        energyText: '-1',
        maintenanceText: '1.234',
        effectiveFromText: '',
      }),
    ).toEqual({
      ok: false,
      errors: {
        depreciation: 'required',
        energy: 'negative',
        maintenance: 'ambiguous_dot',
        effectiveFrom: 'required',
      },
    })
  })
})

describe('machineRatePreview', () => {
  it('soma exata dos três componentes', () => {
    expect(
      machineRatePreview({ depreciationText: '0,1', energyText: '0,2', maintenanceText: '1,7' }),
    ).toBe('2')
    expect(
      machineRatePreview({
        depreciationText: '0,000001',
        energyText: '0',
        maintenanceText: '999999999',
      }),
    ).toBe('999999999.000001')
  })

  it('é null se algum componente é vazio ou inválido', () => {
    expect(
      machineRatePreview({ depreciationText: '', energyText: '1', maintenanceText: '1' }),
    ).toBeNull()
    expect(
      machineRatePreview({ depreciationText: '1', energyText: 'x', maintenanceText: '1' }),
    ).toBeNull()
  })
})
