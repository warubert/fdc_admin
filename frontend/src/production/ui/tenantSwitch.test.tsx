// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeProductionGateway,
  failResult,
  okResult,
} from '../application/testing/fakeProductionGateway'
import {
  consumption,
  inProgressOrder,
  ORDER_ID,
  orderSummaries,
} from '../application/testing/productionFixtures'
import type { Order, OrderSummary } from '../domain/productionOrder'
import type { ProductionRecord } from '../domain/productionRecord'
import { initialProductionOrdersState } from '../state/productionOrdersSlice'
import { initialProductionRecordsState } from '../state/productionRecordsSlice'
import { OrderScreen } from './OrderScreen'
import { OrdersScreen } from './OrdersScreen'
import { RecordsScreen } from './RecordsScreen'
import { resetNavigation, type ProductionNavigation } from './testing/renderProduction'
import { renderWithTwoStores, switchToBeta } from './testing/twoStores'

const navigation = vi.hoisted((): ProductionNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/producao',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { ordemId: ORDER_ID }))
afterEach(cleanup)

describe('produção — troca de loja', () => {
  it('a página da ordem volta a /producao e descarta a resposta atrasada da loja anterior', async () => {
    const slow = deferred<Result<Order>>()
    // A página é remontada na nova loja (SessionGate); a consulta nova não acha a ordem.
    let first = true
    const productionGateway = createFakeProductionGateway({
      getOrder: () => {
        if (!first) return Promise.resolve(failResult('not_found').valueOf() as Result<Order>)
        first = false
        return slow.promise
      },
    })
    const { user, store } = await renderWithTwoStores(<OrderScreen />, { productionGateway })
    await waitFor(() => expect(productionGateway.calls.getOrder).toHaveLength(1))

    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/producao'))
    await act(async () => {
      slow.resolve(okResult(inProgressOrder()))
    })
    expect(screen.queryByRole('heading', { name: /Ordem 7/ })).toBeNull()
    expect(store.getState().productionOrders.orders[ORDER_ID]?.value).toBeUndefined()
    expect(store.getState().productionOrders.availability).toEqual({})
  })

  it('os apontamentos atrasados da loja anterior não chegam ao store', async () => {
    const slow = deferred<Result<ProductionRecord[]>>()
    let first = true
    const productionGateway = createFakeProductionGateway({
      getOrder: okResult(inProgressOrder()),
      listRecords: () => {
        if (!first) return Promise.resolve(okResult([]))
        first = false
        return slow.promise
      },
    })
    const { user, store } = await renderWithTwoStores(<RecordsScreen />, { productionGateway })
    await waitFor(() => expect(productionGateway.calls.listRecords.length).toBeGreaterThan(0))
    const before = productionGateway.calls.listRecords.length

    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/producao'))
    await act(async () => {
      slow.resolve(okResult([consumption()]))
    })
    const stored = Object.values(store.getState().productionRecords.records)
    expect(
      stored.every(
        (entry) =>
          !entry.value?.items.some(
            (item) => item.kind === 'consumption' && item.reason === 'Sobra',
          ),
      ),
    ).toBe(true)
    expect(before).toBeGreaterThan(0)
  })

  it('a lista geral descarta a resposta atrasada da loja anterior', async () => {
    const slow = deferred<Result<OrderSummary[]>>()
    let first = true
    const productionGateway = createFakeProductionGateway({
      listOrders: () => {
        if (!first) return Promise.resolve(okResult([]))
        first = false
        return slow.promise
      },
    })
    const { user, store } = await renderWithTwoStores(<OrdersScreen />, {
      productionGateway,
      permissions: ['production.read'],
    })
    await waitFor(() => expect(productionGateway.calls.listOrders).toHaveLength(1))
    await switchToBeta(user)
    await act(async () => {
      slow.resolve(okResult(orderSummaries(3)))
    })
    const general = store.getState().productionOrders.general
    expect(general.value?.items ?? []).toHaveLength(0)
  })

  it('encerrar a sessão limpa tudo', async () => {
    const productionGateway = createFakeProductionGateway({
      getOrder: okResult(inProgressOrder()),
    })
    const { store } = await renderWithTwoStores(<OrderScreen />, { productionGateway })
    await screen.findByRole('heading', { name: /Ordem 7/ })
    const { sessionEnded } = await import('../../identity/state/events')
    await act(async () => {
      store.dispatch(sessionEnded({ reason: 'expired' }))
    })
    expect(store.getState().productionOrders).toEqual(initialProductionOrdersState)
    expect(store.getState().productionRecords).toEqual(initialProductionRecordsState)
  })
})
