import { describe, expect, it } from 'vitest'
import { REASON_MAX_LENGTH, validateOpeningValuation, validateRevaluation } from './valuationDraft'

describe('validateOpeningValuation', () => {
  it('variante: só o custo unitário, sem unit_code', () => {
    expect(validateOpeningValuation({ unitCost: '12,5' }, { baseUnit: 'unit' })).toEqual({
      ok: true,
      request: { unit_cost: '12.5' },
    })
  })

  it('material na unidade-base omite unit_code', () => {
    expect(validateOpeningValuation({ unitCost: '2,5', unitCode: 'm' }, { baseUnit: 'm' })).toEqual(
      { ok: true, request: { unit_cost: '2.5' } },
    )
    expect(validateOpeningValuation({ unitCost: '2,5' }, { baseUnit: 'm' })).toEqual({
      ok: true,
      request: { unit_cost: '2.5' },
    })
  })

  it('material em outra unidade envia unit_code', () => {
    expect(
      validateOpeningValuation(
        { unitCost: '0,0125', unitCode: 'cm' },
        { baseUnit: 'm', unitOptions: ['m', 'cm'] },
      ),
    ).toEqual({ ok: true, request: { unit_cost: '0.0125', unit_code: 'cm' } })
  })

  it('recusa unidade fora das habilitadas', () => {
    expect(
      validateOpeningValuation(
        { unitCost: '1', unitCode: 'kg' },
        { baseUnit: 'm', unitOptions: ['m', 'cm'] },
      ),
    ).toEqual({ ok: false, errors: { unitCode: 'not_allowed' } })
  })

  it('erros do custo unitário', () => {
    const base = { baseUnit: 'unit' }
    expect(validateOpeningValuation({ unitCost: '  ' }, base)).toEqual({
      ok: false,
      errors: { unitCost: 'required' },
    })
    expect(validateOpeningValuation({ unitCost: 'abc' }, base)).toEqual({
      ok: false,
      errors: { unitCost: 'invalid' },
    })
    expect(validateOpeningValuation({ unitCost: '-1' }, base)).toEqual({
      ok: false,
      errors: { unitCost: 'negative' },
    })
    expect(validateOpeningValuation({ unitCost: '1,1234567' }, base)).toEqual({
      ok: false,
      errors: { unitCost: 'too_many_decimals' },
    })
    expect(validateOpeningValuation({ unitCost: '1.234' }, base)).toEqual({
      ok: false,
      errors: { unitCost: 'ambiguous_dot' },
    })
  })
})

describe('validateRevaluation', () => {
  const current = '31.25'

  it('normaliza o valor e aplica trim ao motivo', () => {
    expect(validateRevaluation({ stockValue: '40,5', reason: '  Inventário  ' }, current)).toEqual({
      ok: true,
      request: { stock_value: '40.5', reason: 'Inventário' },
    })
  })

  it('aceita zero', () => {
    expect(validateRevaluation({ stockValue: '0', reason: 'Baixa' }, current)).toEqual({
      ok: true,
      request: { stock_value: '0', reason: 'Baixa' },
    })
  })

  it('recusa valor igual ao atual, comparando por texto exato', () => {
    for (const same of ['31,25', '31.25', 'R$ 31,25', '0031,25']) {
      expect(validateRevaluation({ stockValue: same, reason: 'x' }, current)).toEqual({
        ok: false,
        errors: { stockValue: 'unchanged' },
      })
    }
    expect(validateRevaluation({ stockValue: '31,26', reason: 'x' }, current).ok).toBe(true)
    expect(validateRevaluation({ stockValue: '31,2', reason: 'x' }, '31.20')).toEqual({
      ok: false,
      errors: { stockValue: 'unchanged' },
    })
  })

  it('erros do valor', () => {
    expect(validateRevaluation({ stockValue: '', reason: 'x' }, current)).toEqual({
      ok: false,
      errors: { stockValue: 'required' },
    })
    expect(validateRevaluation({ stockValue: '1,234', reason: 'x' }, current)).toEqual({
      ok: false,
      errors: { stockValue: 'too_many_decimals' },
    })
    expect(validateRevaluation({ stockValue: '-1', reason: 'x' }, current)).toEqual({
      ok: false,
      errors: { stockValue: 'negative' },
    })
  })

  it('motivo obrigatório (após trim) e até 500 caracteres', () => {
    expect(validateRevaluation({ stockValue: '40', reason: '   ' }, current)).toEqual({
      ok: false,
      errors: { reason: 'required' },
    })
    expect(REASON_MAX_LENGTH).toBe(500)
    expect(validateRevaluation({ stockValue: '40', reason: 'a'.repeat(500) }, current).ok).toBe(
      true,
    )
    expect(
      validateRevaluation(
        { stockValue: '40', reason: `${' '.repeat(5)}${'a'.repeat(500)}` },
        current,
      ).ok,
    ).toBe(true)
    expect(validateRevaluation({ stockValue: '40', reason: 'a'.repeat(501) }, current)).toEqual({
      ok: false,
      errors: { reason: 'too_long' },
    })
  })

  it('acumula erros dos dois campos', () => {
    expect(validateRevaluation({ stockValue: '', reason: '' }, current)).toEqual({
      ok: false,
      errors: { stockValue: 'required', reason: 'required' },
    })
  })
})
