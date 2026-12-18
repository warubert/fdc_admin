import { describe, expect, it } from 'vitest'
import {
  acceptsUnitCost,
  projectedBalance,
  signedDelta,
  validateMovementDraft,
  type MovementDraft,
} from './movementDraft'
import type { MovementRequest } from './stock'

const draft = (overrides: Partial<MovementDraft> = {}): MovementDraft => ({
  type: 'inbound',
  quantityText: '10',
  reason: 'opening_stock',
  note: '',
  unitCostText: '',
  ...overrides,
})

const allow = { canSendUnitCost: true }
const deny = { canSendUnitCost: false }

describe('validateMovementDraft', () => {
  it('normaliza uma entrada válida', () => {
    expect(validateMovementDraft(draft(), deny)).toEqual({
      ok: true,
      request: {
        type: 'inbound',
        quantity: 10,
        reason: 'opening_stock',
        note: null,
        unitCost: null,
      },
    })
  })

  it.each([
    ['', 'required'],
    ['   ', 'required'],
    ['1,5', 'invalid'],
    ['abc', 'invalid'],
    ['1.000', 'invalid'],
    ['0', 'zero'],
    ['-1', 'negative_not_allowed'],
    ['−1', 'negative_not_allowed'],
    ['1234567890', 'too_large'],
  ])('entrada com quantidade %j → %s', (quantityText, error) => {
    const result = validateMovementDraft(draft({ quantityText }), deny)
    expect(result).toEqual({ ok: false, errors: { quantity: error } })
  })

  it('saída recusa quantidade negativa', () => {
    expect(validateMovementDraft(draft({ type: 'outbound', quantityText: '-2' }), deny)).toEqual({
      ok: false,
      errors: { quantity: 'negative_not_allowed' },
    })
  })

  it('entrada aceita "+" e espaços', () => {
    const result = validateMovementDraft(draft({ quantityText: ' +5 ' }), deny)
    expect(result.ok && result.request.quantity).toBe(5)
  })

  it.each([
    ['+5', 5],
    ['-2', -2],
    ['−2', -2],
    [' 3 ', 3],
    ['7', 7],
  ])('ajuste com %j vira %j', (quantityText, quantity) => {
    const result = validateMovementDraft(
      draft({ type: 'adjustment', quantityText, reason: 'inventory_count' }),
      deny,
    )
    expect(result.ok && result.request.quantity).toBe(quantity)
  })

  it('ajuste recusa zero', () => {
    expect(validateMovementDraft(draft({ type: 'adjustment', quantityText: '0' }), deny)).toEqual({
      ok: false,
      errors: { quantity: 'zero' },
    })
  })

  it('exige o motivo', () => {
    expect(validateMovementDraft(draft({ reason: '' }), deny)).toEqual({
      ok: false,
      errors: { reason: 'required' },
    })
  })

  it('observação: obrigatória em "Outro", limite de 500 e trim', () => {
    expect(validateMovementDraft(draft({ reason: 'other', note: '   ' }), deny)).toEqual({
      ok: false,
      errors: { note: 'required_for_other' },
    })
    expect(validateMovementDraft(draft({ note: 'x'.repeat(501) }), deny)).toEqual({
      ok: false,
      errors: { note: 'too_long' },
    })
    const ok = validateMovementDraft(draft({ note: '  contagem  ' }), deny)
    expect(ok.ok && ok.request.note).toBe('contagem')
    const blank = validateMovementDraft(draft({ note: '   ' }), deny)
    expect(blank.ok && blank.request.note).toBeNull()
    const limit = validateMovementDraft(draft({ note: 'x'.repeat(500) }), deny)
    expect(limit.ok).toBe(true)
  })

  it('custo: enviado só em entrada ou ajuste positivo e com permissão', () => {
    const entry = validateMovementDraft(draft({ unitCostText: '12,5' }), allow)
    expect(entry.ok && entry.request.unitCost).toBe('12.5')
    const positive = validateMovementDraft(
      draft({ type: 'adjustment', quantityText: '+3', unitCostText: '1,25' }),
      allow,
    )
    expect(positive.ok && positive.request.unitCost).toBe('1.25')
    const noPermission = validateMovementDraft(draft({ unitCostText: 'abc' }), deny)
    expect(noPermission.ok && noPermission.request.unitCost).toBeNull()
    const outbound = validateMovementDraft(draft({ type: 'outbound', unitCostText: 'abc' }), allow)
    expect(outbound.ok && outbound.request.unitCost).toBeNull()
    const negative = validateMovementDraft(
      draft({ type: 'adjustment', quantityText: '-3', unitCostText: 'abc' }),
      allow,
    )
    expect(negative.ok && negative.request.unitCost).toBeNull()
    const empty = validateMovementDraft(draft({ unitCostText: '  ' }), allow)
    expect(empty.ok && empty.request.unitCost).toBeNull()
  })

  it('custo inválido vira erro do campo unitCost', () => {
    expect(validateMovementDraft(draft({ unitCostText: '1.234' }), allow)).toEqual({
      ok: false,
      errors: { unitCost: 'ambiguous_dot' },
    })
    expect(validateMovementDraft(draft({ unitCostText: '-1' }), allow)).toEqual({
      ok: false,
      errors: { unitCost: 'negative' },
    })
  })

  it('acumula erros de vários campos', () => {
    expect(
      validateMovementDraft(draft({ reason: '', note: 'x'.repeat(501), unitCostText: 'x' }), allow),
    ).toEqual({
      ok: false,
      errors: { reason: 'required', note: 'too_long', unitCost: 'invalid' },
    })
  })
})

describe('acceptsUnitCost', () => {
  it('só entrada e ajuste positivo', () => {
    expect(acceptsUnitCost('inbound', 5)).toBe(true)
    expect(acceptsUnitCost('adjustment', 5)).toBe(true)
    expect(acceptsUnitCost('adjustment', -5)).toBe(false)
    expect(acceptsUnitCost('outbound', 5)).toBe(false)
  })
})

describe('signedDelta e projectedBalance', () => {
  const request = (type: MovementRequest['type'], quantity: number): MovementRequest => ({
    type,
    quantity,
    reason: 'other',
    note: 'x',
    unitCost: null,
  })

  it('aplica o sinal conforme o tipo', () => {
    expect(signedDelta(request('inbound', 4))).toBe(4)
    expect(signedDelta(request('outbound', 4))).toBe(-4)
    expect(signedDelta(request('adjustment', -4))).toBe(-4)
  })

  it('projeta o saldo', () => {
    expect(projectedBalance(10, request('outbound', 3))).toBe(7)
    expect(projectedBalance(10, request('adjustment', -12))).toBe(-2)
  })
})
