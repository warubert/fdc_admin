import { describe, expect, it } from 'vitest'
import { nextOverheadIntent } from './overheadRateIntent'

const request = { hourly_rate: '12.5', effective_from: '2027-01-01' }

describe('nextOverheadIntent (R5)', () => {
  it('sem intenção anterior gera chave nova', () => {
    expect(nextOverheadIntent(null, request, () => 'k1')).toEqual({ key: 'k1', request })
  })

  it('mesmo pedido normalizado reutiliza a chave', () => {
    const first = nextOverheadIntent(null, request, () => 'k1')
    expect(nextOverheadIntent(first, { ...request }, () => 'k2')).toBe(first)
  })

  it('qualquer diferença gera chave nova ("12,5" e "12,50" são pedidos diferentes)', () => {
    const first = nextOverheadIntent(null, request, () => 'k1')
    expect(nextOverheadIntent(first, { ...request, hourly_rate: '12.50' }, () => 'k2').key).toBe(
      'k2',
    )
    expect(
      nextOverheadIntent(first, { ...request, effective_from: '2027-02-01' }, () => 'k3').key,
    ).toBe('k3')
  })
})
