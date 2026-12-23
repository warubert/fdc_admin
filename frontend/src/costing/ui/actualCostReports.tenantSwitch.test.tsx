// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeIdentityGateway,
  buildIdentity,
  deferred,
  membership,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../identity/application/thunks'
import { sessionEnded } from '../../identity/state/events'
import {
  createFakeProductionGateway,
  okResult as productionOk,
} from '../../production/application/testing/fakeProductionGateway'
import { inProgressOrder, ORDER_ID } from '../../production/application/testing/productionFixtures'
import {
  ALL as PRODUCTION_ALL,
  resetNavigation,
  type ProductionNavigation,
} from '../../production/ui/testing/renderProduction'
import { renderWithTwoStores, switchToBeta } from '../../production/ui/testing/twoStores'
import type { ReportPage } from '../../shared/domain/reportPagination'
import { makeStore } from '../../store/store'
import { loadActualCost, loadVariance } from '../application/actualCostThunks'
import { loadOrderCostReport, loadVariantCostReport } from '../application/costReportThunks'
import type { Result } from '../application/ports'
import {
  actualCost,
  orderReportRow,
  reportPage,
  variance,
  variantReportRow,
} from '../application/testing/actualCostFixtures'
import { createFakeActualCostGateway, okResult } from '../application/testing/fakeActualCostGateway'
import type { ActualCost } from '../domain/actualCost'
import type { OrderCostReportRow, VariantCostReportRow } from '../domain/costReports'
import { initialActualCostsState } from '../state/actualCostsSlice'
import { initialCostReportsState } from '../state/costReportsSlice'
import { OrderCostReportScreen } from './OrderCostReportScreen'
import { OrderCostScreen } from './OrderCostScreen'
import { VariantCostReportScreen } from './VariantCostReportScreen'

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
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const PERMISSIONS = [...PRODUCTION_ALL, 'costing.read']
const QUERY = { from: '2026-12-01', to: '2026-12-31', variantId: null, page: 1 }

/** A primeira chamada fica pendente; as seguintes nunca respondem (nova loja). */
function slowThenPending<T>() {
  const slow = deferred<Result<T>>()
  let first = true
  return {
    slow,
    responder: () => {
      if (!first) return new Promise<Result<T>>(() => {})
      first = false
      return slow.promise
    },
  }
}

describe('custo real e relatórios — troca de loja', () => {
  it('a subpágina de custo volta a /producao e descarta a resposta atrasada', async () => {
    const { slow, responder } = slowThenPending<ActualCost>()
    const actualCostGateway = createFakeActualCostGateway({
      getActualCost: responder,
      getVariance: () => new Promise(() => {}),
    })
    const { user, store } = await renderWithTwoStores(<OrderCostScreen />, {
      permissions: PERMISSIONS,
      actualCostGateway,
      productionGateway: createFakeProductionGateway({
        getOrder: productionOk(inProgressOrder()),
      }),
    })
    await waitFor(() => expect(actualCostGateway.calls.getActualCost).toHaveLength(1))
    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/producao'))
    await act(async () => slow.resolve(okResult(actualCost())))
    expect(screen.queryByText('R$ 87,087500')).toBeNull()
    expect(
      Object.values(store.getState().actualCosts.byOrder).map((e) => e.actualCost.value),
    ).toEqual(expect.not.arrayContaining([expect.anything()]))
  })

  it.each([
    ['por ordem', <OrderCostReportScreen key="o" />, 'listOrderCostReport'],
    ['por variante', <VariantCostReportScreen key="v" />, 'listVariantCostReport'],
  ] as const)('o relatório %s volta a /custos sem dados da loja A', async (_, ui, operation) => {
    const { slow, responder } = slowThenPending<
      ReportPage<OrderCostReportRow> & ReportPage<VariantCostReportRow>
    >()
    const actualCostGateway = createFakeActualCostGateway({ [operation]: responder })
    const { user, store } = await renderWithTwoStores(ui, {
      permissions: PERMISSIONS,
      actualCostGateway,
    })
    await waitFor(() => expect(actualCostGateway.calls[operation]).toHaveLength(1))
    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/custos'))
    const rows = operation === 'listOrderCostReport' ? [orderReportRow()] : [variantReportRow()]
    await act(async () => slow.resolve(okResult(reportPage<unknown>(rows) as never)))
    expect(screen.queryByText('R$ 87,087500')).toBeNull()
    expect(screen.queryByText('R$ 200,000000')).toBeNull()
    const state = store.getState().costReports
    expect(state.orders.value).toBeUndefined()
    expect(state.variants.value).toBeUndefined()
  })

  it('o fim da sessão limpa os três slices', async () => {
    const actualCostGateway = createFakeActualCostGateway({
      getActualCost: okResult(actualCost()),
      getVariance: okResult(variance()),
      listOrderCostReport: okResult(reportPage([orderReportRow()])),
      listVariantCostReport: okResult(reportPage([variantReportRow()])),
    })
    const store = makeStore({ actualCostGateway, gateway: createFakeIdentityGateway() })
    await store.dispatch(loadActualCost({ orderId: ORDER_ID }))
    await store.dispatch(loadVariance({ orderId: ORDER_ID }))
    await store.dispatch(loadOrderCostReport(QUERY))
    await store.dispatch(loadVariantCostReport(QUERY))
    store.dispatch(sessionEnded({ reason: 'revoked' }))
    expect(store.getState().actualCosts).toEqual(initialActualCostsState)
    expect(store.getState().costReports).toEqual(initialCostReportsState)
  })

  it('401 sem renovação encerra a sessão sem repetir a consulta', async () => {
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) => {
        calls.push(new URL(request.url).pathname)
        return Response.json({ error: { code: 'unauthorized', message: 'x' } }, { status: 401 })
      }),
    )
    const gateway = createFakeIdentityGateway({
      getIdentity: ok(
        buildIdentity({
          activeTenantId: 'tenant-a',
          memberships: [membership({ permissions: PERMISSIONS })],
        }),
      ),
    })
    const store = makeStore({ gateway })
    await store.dispatch(login({ email: 'a@b.c', password: 'x' }))
    await waitFor(() => expect(store.getState().identity.identity).not.toBeNull())
    await store.dispatch(loadOrderCostReport(QUERY))
    await waitFor(() => expect(store.getState().session.status).not.toBe('authenticated'))
    expect(calls).toEqual(['/api/v1/admin/costing/reports/production-orders'])
    expect(store.getState().costReports).toEqual(initialCostReportsState)
  })
})
