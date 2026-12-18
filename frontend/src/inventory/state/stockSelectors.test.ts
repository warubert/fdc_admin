import { describe, expect, it } from 'vitest'
import { buildIdentity, membership } from '../../identity/application/testing/fakeIdentityGateway'
import type { Identity } from '../../identity/domain/types'
import { identitySlice } from '../../identity/state/identitySlice'
import { sessionSlice } from '../../identity/state/sessionSlice'
import { initialStockState, type StockState } from './stockSlice'
import {
  selectCanAdjustStock,
  selectCanReadStock,
  selectCanSendUnitCost,
  selectStockEntries,
  selectStockEntry,
  selectStockMovements,
  type StockRootState,
} from './stockSelectors'

function state(identity: Identity | null, stock: StockState = initialStockState): StockRootState {
  return {
    session: sessionSlice.getInitialState(),
    identity: { ...identitySlice.getInitialState(), status: 'ready', identity },
    stock,
  }
}

const withPermissions = (permissions: string[]) =>
  buildIdentity({ activeTenantId: 'tenant-a', memberships: [membership({ permissions })] })

describe('permissões', () => {
  it('leitura, ajuste e custo vêm da membership ativa', () => {
    const auditor = state(withPermissions(['inventory.stock.read']))
    expect(selectCanReadStock(auditor)).toBe(true)
    expect(selectCanAdjustStock(auditor)).toBe(false)
    expect(selectCanSendUnitCost(auditor)).toBe(false)
    const manager = state(withPermissions(['inventory.stock.read', 'inventory.stock.adjust']))
    expect(selectCanAdjustStock(manager)).toBe(true)
    expect(selectCanSendUnitCost(manager)).toBe(false)
  })

  it('custo exige inventory.costs.read e inventory.stock.adjust', () => {
    expect(
      selectCanSendUnitCost(
        state(withPermissions(['inventory.costs.read', 'inventory.stock.adjust'])),
      ),
    ).toBe(true)
    expect(selectCanSendUnitCost(state(withPermissions(['inventory.costs.read'])))).toBe(false)
  })

  it('sem identidade, nada é permitido', () => {
    expect(selectCanReadStock(state(null))).toBe(false)
    expect(selectCanAdjustStock(state(null))).toBe(false)
    expect(selectCanSendUnitCost(state(null))).toBe(false)
  })
})

describe('dados', () => {
  const stock: StockState = {
    balances: { v1: { status: 'ready', quantity: 3, requestId: 'r1' } },
    movements: { ...initialStockState.movements, status: 'ready' },
  }

  it('devolve entradas, entrada por variante e histórico', () => {
    const root = state(null, stock)
    expect(selectStockEntries(root)).toBe(stock.balances)
    expect(selectStockEntry(root, 'v1')).toEqual(stock.balances.v1)
    expect(selectStockEntry(root, 'v2')).toBeUndefined()
    expect(selectStockMovements(root)).toBe(stock.movements)
  })
})
