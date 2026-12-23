import { describe, expect, it } from 'vitest'
import {
  draftFromOrder,
  toCreateRequest,
  toUpdateRequest,
  validateDueFilter,
  validateOrderDraft,
  type OrderDraft,
} from './orderDraft'
import { order } from '../application/testing/productionFixtures'

const draft = (overrides: Partial<OrderDraft> = {}): OrderDraft => ({
  quantityText: '10',
  dueDate: '',
  note: '',
  ...overrides,
})

describe('quantidade', () => {
  it.each([
    ['', 'required'],
    ['   ', 'required'],
    ['0', 'out_of_range'],
    ['000', 'out_of_range'],
    ['1000001', 'out_of_range'],
    ['12345678', 'invalid'],
    ['1.5', 'invalid'],
    ['1,5', 'invalid'],
    ['dez', 'invalid'],
    ['-3', 'invalid'],
    ['1e3', 'invalid'],
  ])('"%s" → %s', (quantityText, error) => {
    expect(validateOrderDraft(draft({ quantityText }))).toEqual({
      ok: false,
      errors: { quantity: error },
    })
  })

  it.each([
    ['1', 1],
    ['10', 10],
    [' 25 ', 25],
    ['007', 7],
    ['1000000', 1_000_000],
  ])('"%s" → %i', (quantityText, quantity) => {
    expect(validateOrderDraft(draft({ quantityText }))).toMatchObject({
      ok: true,
      value: { quantity },
    })
  })
})

describe('prazo', () => {
  it('vazio vira nulo', () => {
    expect(validateOrderDraft(draft({ dueDate: '' }))).toMatchObject({
      ok: true,
      value: { dueDate: null },
    })
  })

  it('data válida é mantida', () => {
    expect(validateOrderDraft(draft({ dueDate: '2026-12-31' }))).toMatchObject({
      ok: true,
      value: { dueDate: '2026-12-31' },
    })
    expect(validateOrderDraft(draft({ dueDate: '2028-02-29' })).ok).toBe(true)
  })

  it.each(['2026-02-30', '2026-13-01', '31/12/2026', '2026-1-1', 'amanhã', '2027-02-29'])(
    '"%s" é inválida',
    (dueDate) => {
      expect(validateOrderDraft(draft({ dueDate }))).toEqual({
        ok: false,
        errors: { dueDate: 'invalid' },
      })
    },
  )
})

describe('observação', () => {
  it('trim e vazia vira nula', () => {
    expect(validateOrderDraft(draft({ note: '  Urgente  ' }))).toMatchObject({
      value: { note: 'Urgente' },
    })
    expect(validateOrderDraft(draft({ note: '   ' }))).toMatchObject({ value: { note: null } })
  })

  it('1.000 caracteres passa; 1.001 não', () => {
    expect(validateOrderDraft(draft({ note: 'a'.repeat(1000) })).ok).toBe(true)
    expect(validateOrderDraft(draft({ note: 'a'.repeat(1001) }))).toEqual({
      ok: false,
      errors: { note: 'too_long' },
    })
  })

  it('1.001 caracteres só por espaços nas pontas passa (trim antes de contar)', () => {
    expect(validateOrderDraft(draft({ note: ` ${'a'.repeat(1000)}` })).ok).toBe(true)
  })
})

describe('erros combinados', () => {
  it('reporta todos os campos', () => {
    expect(validateOrderDraft({ quantityText: '0', dueDate: 'x', note: 'a'.repeat(1001) })).toEqual(
      {
        ok: false,
        errors: { quantity: 'out_of_range', dueDate: 'invalid', note: 'too_long' },
      },
    )
  })
})

describe('pedidos', () => {
  it('criação usa a variante da página', () => {
    const result = validateOrderDraft(draft({ dueDate: '2026-12-31', note: 'x' }))
    if (!result.ok) throw new Error('inválido')
    expect(toCreateRequest('v1', result.value)).toEqual({
      variantId: 'v1',
      quantity: 10,
      dueDate: '2026-12-31',
      note: 'x',
    })
  })

  it('edição leva a revisão lida da ordem', () => {
    const result = validateOrderDraft(draft({ quantityText: '12' }))
    if (!result.ok) throw new Error('inválido')
    expect(toUpdateRequest(order({ revision: 4 }), result.value)).toEqual({
      revision: 4,
      quantity: 12,
      dueDate: null,
      note: null,
    })
  })

  it('rascunho inicial da edição vem da ordem', () => {
    expect(draftFromOrder(order({ quantity: 8, dueDate: '2026-12-31', note: 'Obs' }))).toEqual({
      quantityText: '8',
      dueDate: '2026-12-31',
      note: 'Obs',
    })
    expect(draftFromOrder(order({ dueDate: null, note: null }))).toMatchObject({
      dueDate: '',
      note: '',
    })
  })
})

describe('filtro de prazo', () => {
  it('prazo invertido é recusado', () => {
    expect(validateDueFilter('2026-12-31', '2026-12-01')).toBe('inverted')
  })
  it.each([
    ['2026-12-01', '2026-12-31'],
    ['2026-12-01', '2026-12-01'],
    ['', '2026-12-01'],
    ['2026-12-01', ''],
    ['', ''],
  ])('%s – %s é aceito', (from, to) => {
    expect(validateDueFilter(from, to)).toBeNull()
  })
})
