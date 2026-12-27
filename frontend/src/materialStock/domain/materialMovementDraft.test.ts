import { describe, expect, it } from 'vitest'
import {
  initialMaterialMovementDraft,
  projectedBalance,
  signedQuantity,
  validateMaterialMovementDraft,
  type MaterialMovementDraft,
} from './materialMovementDraft'

const UNITS = ['m', 'cm'] as const
const options = { unitOptions: UNITS }

const draft = (overrides: Partial<MaterialMovementDraft> = {}): MaterialMovementDraft => ({
  ...initialMaterialMovementDraft('m'),
  quantityText: '1,5',
  reason: 'opening_stock',
  ...overrides,
})

describe('initialMaterialMovementDraft', () => {
  it('começa em Entrada, na unidade-base, sem dados', () => {
    expect(initialMaterialMovementDraft('m')).toEqual({
      type: 'inbound',
      unitCode: 'm',
      quantityText: '',
      reason: '',
      note: '',
    })
  })
})

describe('validateMaterialMovementDraft — quantidade', () => {
  it('entrada e saída: positiva, texto exato normalizado', () => {
    const inbound = validateMaterialMovementDraft(draft({ quantityText: '1.234,5' }), options)
    expect(inbound).toMatchObject({ ok: true, request: { type: 'inbound', quantity: '1234.5' } })
    const tiny = validateMaterialMovementDraft(
      draft({ type: 'outbound', quantityText: '0,000001' }),
      options,
    )
    expect(tiny).toMatchObject({ ok: true, request: { type: 'outbound', quantity: '0.000001' } })
  })

  it.each([
    ['', 'required'],
    ['abc', 'invalid'],
    ['0', 'zero'],
    ['1,1234567', 'too_many_decimals'],
    ['1.234', 'ambiguous_dot'],
    ['-1', 'negative'],
  ])('entrada com "%s" → %s', (quantityText, error) => {
    expect(validateMaterialMovementDraft(draft({ quantityText }), options)).toEqual({
      ok: false,
      errors: { quantity: error },
    })
  })

  it('ajuste: com sinal e não nulo', () => {
    const negative = validateMaterialMovementDraft(
      draft({ type: 'adjustment', quantityText: '-2,5' }),
      options,
    )
    expect(negative).toMatchObject({ ok: true, request: { quantity: '-2.5' } })
    const positive = validateMaterialMovementDraft(
      draft({ type: 'adjustment', quantityText: '+3' }),
      options,
    )
    expect(positive).toMatchObject({ ok: true, request: { quantity: '3' } })
    expect(
      validateMaterialMovementDraft(draft({ type: 'adjustment', quantityText: '0' }), options),
    ).toEqual({ ok: false, errors: { quantity: 'zero' } })
  })
})

describe('validateMaterialMovementDraft — demais campos', () => {
  it('unidade obrigatória e dentro das opções', () => {
    expect(validateMaterialMovementDraft(draft({ unitCode: 'kg' }), options)).toEqual({
      ok: false,
      errors: { unitCode: 'not_allowed' },
    })
    expect(validateMaterialMovementDraft(draft({ unitCode: 'cm' }), options)).toMatchObject({
      ok: true,
      request: { unitCode: 'cm' },
    })
  })

  it('motivo obrigatório entre os sete manuais', () => {
    expect(validateMaterialMovementDraft(draft({ reason: '' }), options)).toEqual({
      ok: false,
      errors: { reason: 'required' },
    })
  })

  it('observação obrigatória com "other", no máximo 500 e vazia vira null', () => {
    expect(validateMaterialMovementDraft(draft({ reason: 'other' }), options)).toEqual({
      ok: false,
      errors: { note: 'required_for_other' },
    })
    expect(validateMaterialMovementDraft(draft({ note: 'x'.repeat(501) }), options)).toEqual({
      ok: false,
      errors: { note: 'too_long' },
    })
    expect(validateMaterialMovementDraft(draft({ note: '   ' }), options)).toMatchObject({
      ok: true,
      request: { note: null },
    })
    expect(validateMaterialMovementDraft(draft({ note: ' Lote 7 ' }), options)).toMatchObject({
      ok: true,
      request: { note: 'Lote 7' },
    })
  })

  it('reúne vários erros de uma vez', () => {
    expect(validateMaterialMovementDraft(draft({ quantityText: '', reason: '' }), options)).toEqual(
      { ok: false, errors: { quantity: 'required', reason: 'required' } },
    )
  })
})

describe('custo unitário (removido, ADR-027)', () => {
  it('o pedido não tem custo: o backend recusa unit_cost nos movimentos', () => {
    const result = validateMaterialMovementDraft(draft(), options)
    expect(result.ok && 'unitCost' in result.request).toBe(false)
  })
})

describe('signedQuantity e projectedBalance', () => {
  it('signedQuantity', () => {
    expect(signedQuantity('inbound', '1.5')).toBe('1.5')
    expect(signedQuantity('outbound', '1.5')).toBe('-1.5')
    expect(signedQuantity('adjustment', '-2.5')).toBe('-2.5')
  })

  it('só na unidade-base, com negativo permitido', () => {
    const base = { type: 'adjustment', unitCode: 'm', quantity: '-2.5' } as const
    expect(projectedBalance('12.5', base, 'm')).toBe('10')
    expect(projectedBalance('1', base, 'm')).toBe('-1.5')
    expect(projectedBalance('12.5', { ...base, unitCode: 'cm' }, 'm')).toBeNull()
    expect(projectedBalance('12.5', { ...base, type: 'outbound', quantity: '2' }, 'm')).toBe('10.5')
  })
})
