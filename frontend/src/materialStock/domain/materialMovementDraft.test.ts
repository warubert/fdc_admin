import { describe, expect, it } from 'vitest'
import {
  acceptsUnitCost,
  initialMaterialMovementDraft,
  projectedBalance,
  signedQuantity,
  validateMaterialMovementDraft,
  type MaterialMovementDraft,
} from './materialMovementDraft'

const UNITS = ['m', 'cm'] as const
const options = { unitOptions: UNITS, canSendUnitCost: false }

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
      unitCostText: '',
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

describe('custo unitário', () => {
  const withCost = { unitOptions: UNITS, canSendUnitCost: true }

  it('enviado como texto exato só em entrada e ajuste positivo, com permissão', () => {
    expect(
      validateMaterialMovementDraft(draft({ unitCostText: '12,345678' }), withCost),
    ).toMatchObject({ ok: true, request: { unitCost: '12.345678' } })
    expect(
      validateMaterialMovementDraft(
        draft({ type: 'adjustment', quantityText: '2', unitCostText: '3,5' }),
        withCost,
      ),
    ).toMatchObject({ ok: true, request: { unitCost: '3.5' } })
  })

  it('ignorado em saída, ajuste negativo, sem permissão ou vazio', () => {
    for (const changes of [
      { type: 'outbound' as const, unitCostText: '3,5' },
      { type: 'adjustment' as const, quantityText: '-2', unitCostText: '3,5' },
      { unitCostText: '' },
    ]) {
      expect(validateMaterialMovementDraft(draft(changes), withCost)).toMatchObject({
        ok: true,
        request: { unitCost: null },
      })
    }
    expect(validateMaterialMovementDraft(draft({ unitCostText: '3,5' }), options)).toMatchObject({
      ok: true,
      request: { unitCost: null },
    })
  })

  it('custo inválido gera erro de campo', () => {
    expect(validateMaterialMovementDraft(draft({ unitCostText: '1,1234567' }), withCost)).toEqual({
      ok: false,
      errors: { unitCost: 'too_many_decimals' },
    })
    expect(validateMaterialMovementDraft(draft({ unitCostText: 'abc' }), withCost)).toEqual({
      ok: false,
      errors: { unitCost: 'invalid' },
    })
  })

  it('acceptsUnitCost', () => {
    expect(acceptsUnitCost('inbound', '1')).toBe(true)
    expect(acceptsUnitCost('outbound', '1')).toBe(false)
    expect(acceptsUnitCost('adjustment', '2')).toBe(true)
    expect(acceptsUnitCost('adjustment', '-2')).toBe(false)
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
