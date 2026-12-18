import { describe, expect, it } from 'vitest'
import { buildIdentity, membership } from '../../identity/application/testing/fakeIdentityGateway'
import type { IdentityRootState } from '../../identity/state/types'
import {
  selectMaterialAvailability,
  selectMaterialBalance,
  selectMaterialMovements,
  type MaterialStockRootState,
  selectCanAdjustMaterialStock,
  selectCanReadMaterialStock,
  selectCanSendMaterialUnitCost,
} from './materialStockSelectors'

function stateWith(permissions: string[] | null): IdentityRootState {
  const identity =
    permissions === null
      ? buildIdentity({ activeTenantId: 'tenant-x', memberships: [membership({})] })
      : buildIdentity({
          activeTenantId: 'tenant-a',
          memberships: [membership({ permissions, isOwner: false, role: 'auditor' })],
        })
  return { identity: { identity, status: 'ready' } } as unknown as IdentityRootState
}

describe('permissões do estoque de materiais', () => {
  it('sem membership da loja ativa nada é permitido', () => {
    const state = stateWith(null)
    expect(selectCanReadMaterialStock(state)).toBe(false)
    expect(selectCanAdjustMaterialStock(state)).toBe(false)
    expect(selectCanSendMaterialUnitCost(state)).toBe(false)
  })

  it('leitura exige inventory.stock.read', () => {
    expect(selectCanReadMaterialStock(stateWith(['inventory.stock.read']))).toBe(true)
    expect(selectCanReadMaterialStock(stateWith(['materials.read']))).toBe(false)
  })

  it('ajuste exige inventory.stock.adjust', () => {
    expect(selectCanAdjustMaterialStock(stateWith(['inventory.stock.adjust']))).toBe(true)
    expect(selectCanAdjustMaterialStock(stateWith(['inventory.stock.read']))).toBe(false)
  })

  it('custo exige inventory.costs.read e inventory.stock.adjust', () => {
    expect(
      selectCanSendMaterialUnitCost(stateWith(['inventory.costs.read', 'inventory.stock.adjust'])),
    ).toBe(true)
    expect(selectCanSendMaterialUnitCost(stateWith(['inventory.costs.read']))).toBe(false)
    expect(selectCanSendMaterialUnitCost(stateWith(['inventory.stock.adjust']))).toBe(false)
  })
})

describe('selectors por material', () => {
  const ID = '11111111-1111-4111-8111-111111111111'
  const base = stateWith(['inventory.stock.read']) as unknown as MaterialStockRootState
  const withData = {
    ...base,
    materialStock: {
      materialId: ID,
      balance: {
        status: 'ready',
        data: { materialId: ID, quantity: '5', unit: 'm' },
        error: null,
        requestId: 'r',
      },
      movements: {
        page: 2,
        status: 'ready',
        items: [],
        hasNext: true,
        error: null,
        requestId: 'm',
      },
      availability: {
        status: 'ready',
        data: { materialId: ID },
        error: null,
        requestId: 'a',
      },
    },
  } as unknown as MaterialStockRootState

  it('devolvem o estado do material aberto', () => {
    expect(selectMaterialBalance(withData, ID).data?.quantity).toBe('5')
    expect(selectMaterialMovements(withData, ID)).toMatchObject({ page: 2, hasNext: true })
    expect(selectMaterialAvailability(withData, ID).status).toBe('ready')
  })

  it('devolvem estado vazio para outro material', () => {
    const other = '22222222-2222-4222-8222-222222222222'
    expect(selectMaterialBalance(withData, other)).toMatchObject({ status: 'idle', data: null })
    expect(selectMaterialMovements(withData, other)).toMatchObject({
      status: 'idle',
      items: [],
      hasNext: false,
    })
    expect(selectMaterialAvailability(withData, other)).toMatchObject({
      status: 'idle',
      data: null,
    })
  })
})
