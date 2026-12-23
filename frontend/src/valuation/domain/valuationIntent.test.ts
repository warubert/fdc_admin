import { describe, expect, it } from 'vitest'
import type { OpeningValuationRequest } from './valuation'
import { nextValuationIntent } from './valuationIntent'

describe('nextValuationIntent', () => {
  let count = 0
  const newKey = () => `chave-${(count += 1)}`

  it('sem intenção anterior gera uma chave', () => {
    count = 0
    expect(nextValuationIntent(null, { unit_cost: '2.5' }, newKey)).toEqual({
      key: 'chave-1',
      request: { unit_cost: '2.5' },
    })
  })

  it('mesmos dados reutilizam a intenção (e a chave)', () => {
    count = 0
    const first = nextValuationIntent(null, { unit_cost: '2.5', unit_code: 'cm' }, newKey)
    const again = nextValuationIntent(first, { unit_code: 'cm', unit_cost: '2.5' }, newKey)
    expect(again).toBe(first)
    expect(count).toBe(1)
  })

  it('qualquer mudança gera chave nova', () => {
    count = 0
    const first = nextValuationIntent<OpeningValuationRequest>(null, { unit_cost: '2.5' }, newKey)
    expect(nextValuationIntent(first, { unit_cost: '2.6' }, newKey).key).toBe('chave-2')
    expect(nextValuationIntent(first, { unit_cost: '2.5', unit_code: 'cm' }, newKey).key).toBe(
      'chave-3',
    )
  })

  it('reavaliação: valor ou motivo diferentes geram chave nova', () => {
    count = 0
    const first = nextValuationIntent(null, { stock_value: '40', reason: 'a' }, newKey)
    expect(nextValuationIntent(first, { stock_value: '40', reason: 'a' }, newKey)).toBe(first)
    expect(nextValuationIntent(first, { stock_value: '40', reason: 'b' }, newKey).key).toBe(
      'chave-2',
    )
    expect(nextValuationIntent(first, { stock_value: '41', reason: 'a' }, newKey).key).toBe(
      'chave-3',
    )
  })
})
