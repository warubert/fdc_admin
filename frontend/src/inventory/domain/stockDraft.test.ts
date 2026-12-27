import { describe, expect, it } from 'vitest'
import {
  NOTE_MAX_LENGTH,
  draftFromBalance,
  isStockDraftDirty,
  parseStockQuantity,
  stockDifference,
  validateStockDraft,
  type StockDraft,
} from './stockDraft'

const draft = (overrides: Partial<StockDraft> = {}): StockDraft => ({
  quantityText: '25',
  note: '',
  ...overrides,
})

describe('parseStockQuantity', () => {
  it.each([
    ['25', 25],
    [' 7 ', 7],
    ['0', 0],
    ['007', 7],
    ['+3', 3],
    ['999999999', 999999999],
  ])('"%s" → %d', (text, quantity) => {
    expect(parseStockQuantity(text)).toEqual({ ok: true, quantity })
  })

  it.each([
    ['', 'required'],
    ['   ', 'required'],
    ['1,5', 'invalid'],
    ['1.5', 'invalid'],
    ['abc', 'invalid'],
    ['-1', 'negative'],
    ['−2', 'negative'],
    ['1000000000', 'too_large'],
  ])('"%s" → erro %s', (text, error) => {
    expect(parseStockQuantity(text)).toEqual({ ok: false, error })
  })
})

describe('validateStockDraft', () => {
  it('normaliza a quantidade e a observação', () => {
    expect(validateStockDraft(draft({ note: '  Contagem  ' }))).toEqual({
      ok: true,
      request: { quantity: 25, note: 'Contagem' },
    })
  })

  it('observação em branco vira null', () => {
    expect(validateStockDraft(draft({ note: '   ' }))).toEqual({
      ok: true,
      request: { quantity: 25, note: null },
    })
  })

  it('aceita zero', () => {
    expect(validateStockDraft(draft({ quantityText: '0' }))).toEqual({
      ok: true,
      request: { quantity: 0, note: null },
    })
  })

  it('devolve os erros dos dois campos', () => {
    expect(
      validateStockDraft(draft({ quantityText: '-1', note: 'x'.repeat(NOTE_MAX_LENGTH + 1) })),
    ).toEqual({ ok: false, errors: { quantity: 'negative', note: 'too_long' } })
  })

  it('a observação no limite é aceita', () => {
    expect(validateStockDraft(draft({ note: 'x'.repeat(NOTE_MAX_LENGTH) })).ok).toBe(true)
  })
})

describe('rascunho a partir do saldo', () => {
  it('começa com o saldo atual e sem observação', () => {
    expect(draftFromBalance(12)).toEqual({ quantityText: '12', note: '' })
  })

  it('está alterado quando a quantidade ou a observação mudam', () => {
    expect(isStockDraftDirty(draftFromBalance(12), 12)).toBe(false)
    expect(isStockDraftDirty(draft({ quantityText: '13' }), 12)).toBe(true)
    expect(isStockDraftDirty(draft({ quantityText: '12', note: 'x' }), 12)).toBe(true)
  })
})

describe('stockDifference', () => {
  it('é a diferença entre a quantidade desejada e o saldo atual (só orientação)', () => {
    expect(stockDifference(10, 25)).toBe(15)
    expect(stockDifference(10, 4)).toBe(-6)
    expect(stockDifference(10, 10)).toBe(0)
  })
})
