import { describe, expect, it } from 'vitest'
import { nextRateIntent } from './rateIntent'
import type { RateOwner } from './rate'

const owner: RateOwner = { kind: 'work_center', id: 'c1' }
const request = { hourlyRate: '25.5', effectiveFrom: '2026-12-01' }

describe('nextRateIntent', () => {
  it('sem intenção anterior usa a chave nova', () => {
    expect(nextRateIntent(null, owner, request, () => 'k1')).toEqual({
      key: 'k1',
      owner,
      request,
    })
  })

  it('mesmo dono e mesmo pedido reutilizam a chave sem gerar outra', () => {
    const previous = nextRateIntent(null, owner, request, () => 'k1')
    let generated = 0
    const again = nextRateIntent(previous, { ...owner }, { ...request }, () => {
      generated += 1
      return 'k2'
    })
    expect(again).toBe(previous)
    expect(generated).toBe(0)
  })

  it('valor, data ou dono diferentes geram chave nova', () => {
    const previous = nextRateIntent(null, owner, request, () => 'k1')
    expect(nextRateIntent(previous, owner, { ...request, hourlyRate: '26' }, () => 'k2').key).toBe(
      'k2',
    )
    expect(
      nextRateIntent(previous, owner, { ...request, effectiveFrom: '2026-12-02' }, () => 'k3').key,
    ).toBe('k3')
    expect(
      nextRateIntent(previous, { kind: 'work_center', id: 'c2' }, request, () => 'k4').key,
    ).toBe('k4')
    expect(nextRateIntent(previous, { kind: 'machine', id: 'c1' }, request, () => 'k5').key).toBe(
      'k5',
    )
  })

  it('"25,5" e "25,50" são pedidos diferentes (25.5 vs 25.50)', () => {
    const previous = nextRateIntent(null, owner, { ...request, hourlyRate: '25.5' }, () => 'k1')
    expect(
      nextRateIntent(previous, owner, { ...request, hourlyRate: '25.50' }, () => 'k2').key,
    ).toBe('k2')
  })
})
