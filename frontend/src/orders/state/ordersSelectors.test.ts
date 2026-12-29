import { describe, expect, it } from 'vitest'
import { buildIdentity, membership } from '../../identity/application/testing/fakeIdentityGateway'
import type { IdentityRootState } from '../../identity/state/types'
import { orderDetail } from '../application/testing/fakeOrdersGateway'
import {
  selectCanManageOrders,
  selectCanReadOrders,
  selectOrderDetail,
  type OrdersRootState,
} from './ordersSelectors'
import { initialOrdersState } from './ordersSlice'

function state(permissions: string[], orders = initialOrdersState): OrdersRootState {
  const identity = buildIdentity({
    activeTenantId: 'tenant-a',
    memberships: [membership({ permissions })],
  })
  return { identity: { identity } as IdentityRootState['identity'], orders } as OrdersRootState
}

describe('selectors dos pedidos', () => {
  it('permissões de leitura e gestão', () => {
    const reader = state(['sales.orders.read'])
    expect(selectCanReadOrders(reader)).toBe(true)
    expect(selectCanManageOrders(reader)).toBe(false)
    expect(selectCanManageOrders(state(['sales.orders.manage']))).toBe(true)
    expect(selectCanReadOrders(state([]))).toBe(false)
  })

  it('detalhe só do pedido pedido', () => {
    const data = orderDetail()
    const loaded = state([], {
      ...initialOrdersState,
      detail: { orderId: data.id, status: 'ready', data, error: null, requestId: 'r' },
    })
    expect(selectOrderDetail(loaded, data.id)?.data).toBe(data)
    expect(selectOrderDetail(loaded, 'outro')).toBeNull()
  })
})
