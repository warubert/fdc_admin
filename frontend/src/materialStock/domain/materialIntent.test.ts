import { describe, expect, it } from 'vitest'
import type { MaterialMovementRequest } from './materialStock'
import { nextMaterialIntent } from './materialIntent'

const request: MaterialMovementRequest = {
  type: 'inbound',
  unitCode: 'cm',
  quantity: '150',
  reason: 'opening_stock',
  note: null,
  unitCost: null,
}

describe('nextMaterialIntent', () => {
  it('gera uma chave na primeira intenção', () => {
    expect(nextMaterialIntent(null, request, () => 'k1')).toEqual({ key: 'k1', request })
  })

  it('reutiliza a intenção quando o pedido normalizado é o mesmo', () => {
    const first = nextMaterialIntent(null, request, () => 'k1')
    const again = nextMaterialIntent(first, { ...request }, () => 'k2')
    expect(again).toBe(first)
  })

  it.each([
    { type: 'outbound' },
    { unitCode: 'm' },
    { quantity: '151' },
    { reason: 'damage' },
    { note: 'x' },
    { unitCost: '1.5' },
  ] as const)('qualquer mudança (%o) gera chave nova', (change) => {
    const first = nextMaterialIntent(null, request, () => 'k1')
    const next = nextMaterialIntent(first, { ...request, ...change }, () => 'k2')
    expect(next.key).toBe('k2')
  })
})
