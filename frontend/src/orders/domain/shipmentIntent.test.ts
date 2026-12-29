import { describe, expect, it } from 'vitest'
import { nextIntent } from './shipmentIntent'

const request = { carrier: 'X', tracking_code: null, shipped_at: 10 }

describe('intenção de envio', () => {
  it('reutiliza a chave com o corpo igual e gera outra com qualquer diferença', () => {
    let counter = 0
    const newKey = () => `k${++counter}`
    const first = nextIntent<typeof request>(null, request, newKey)
    expect(first).toEqual({ key: 'k1', request })
    expect(nextIntent(first, { ...request }, newKey)).toBe(first)
    for (const change of [{ carrier: 'Y' }, { shipped_at: 11 }]) {
      expect(nextIntent(first, { ...request, ...change }, newKey).key).not.toBe('k1')
    }
    const smaller = { carrier: 'X', tracking_code: null } as typeof request
    expect(nextIntent(first, smaller, newKey).key).not.toBe('k1')
  })
})
