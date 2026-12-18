import { describe, expect, it, vi } from 'vitest'
import { nextIntent, sameRequest } from './idempotency'
import type { MovementRequest } from './stock'

const request = (overrides: Partial<MovementRequest> = {}): MovementRequest => ({
  type: 'inbound',
  quantity: 10,
  reason: 'opening_stock',
  note: null,
  unitCost: null,
  ...overrides,
})

describe('nextIntent', () => {
  it('sem intenção anterior gera chave nova', () => {
    const newKey = vi.fn(() => 'k1')
    expect(nextIntent(null, request(), newKey)).toEqual({ key: 'k1', request: request() })
    expect(newKey).toHaveBeenCalledTimes(1)
  })

  it('pedido igual reutiliza a mesma intenção sem pedir chave', () => {
    const newKey = vi.fn(() => 'k2')
    const previous = { key: 'k1', request: request() }
    expect(nextIntent(previous, request(), newKey)).toBe(previous)
    expect(newKey).not.toHaveBeenCalled()
  })

  it.each([
    ['tipo', { type: 'outbound' as const }],
    ['quantidade', { quantity: 11 }],
    ['motivo', { reason: 'damage' as const }],
    ['observação', { note: 'x' }],
    ['custo', { unitCost: '1.5' }],
  ])('mudança de %s gera chave nova', (_name, change) => {
    const previous = { key: 'k1', request: request() }
    const next = nextIntent(previous, request(change), () => 'k2')
    expect(next.key).toBe('k2')
    expect(next.request).toEqual(request(change))
  })
})

describe('sameRequest', () => {
  it('compara todos os campos', () => {
    expect(sameRequest(request(), request())).toBe(true)
    expect(sameRequest(request(), request({ quantity: 9 }))).toBe(false)
  })
})
