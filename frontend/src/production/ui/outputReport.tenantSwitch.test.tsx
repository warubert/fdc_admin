// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeIdentityGateway,
  deferred,
} from '../../identity/application/testing/fakeIdentityGateway'
import { sessionEnded } from '../../identity/state/events'
import type { ReportPage } from '../../shared/domain/reportPagination'
import { makeStore } from '../../store/store'
import { loadOutputReport } from '../application/outputReportThunks'
import type { Result } from '../application/ports'
import { createFakeOutputReportGateway } from '../application/testing/fakeOutputReportGateway'
import type { OutputReportRow } from '../domain/outputReport'
import { initialOutputReportsState } from '../state/outputReportsSlice'
import { OutputReportScreen } from './OutputReportScreen'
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

beforeEach(() => resetNavigation(navigation, { pathname: '/producao/relatorio' }))
afterEach(cleanup)

const page: ReportPage<OutputReportRow> = {
  items: [
    {
      day: '2026-12-21',
      variantId: 'v',
      sku: 'SKU-1',
      productId: 'p',
      productName: 'Produto',
      goodQuantity: 4321,
      scrapQuantity: 1,
    },
  ],
  limit: 50,
  offset: 0,
  total: 1,
}

describe('relatório de produção — troca de loja e sessão', () => {
  it('volta a /producao e descarta a resposta atrasada', async () => {
    const slow = deferred<Result<ReportPage<OutputReportRow>>>()
    let first = true
    const outputReportGateway = createFakeOutputReportGateway({
      listOutputReport: () => {
        if (!first) return new Promise<Result<ReportPage<OutputReportRow>>>(() => {})
        first = false
        return slow.promise
      },
    })
    const { user, store } = await renderWithTwoStores(<OutputReportScreen />, {
      outputReportGateway,
    })
    await waitFor(() => expect(outputReportGateway.calls.listOutputReport).toHaveLength(1))
    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/producao'))
    await act(async () => slow.resolve({ ok: true, value: page }))
    expect(screen.queryByText('4321')).toBeNull()
    expect(store.getState().outputReports.output.value).toBeUndefined()
  })

  it('o fim da sessão limpa o slice', async () => {
    const outputReportGateway = createFakeOutputReportGateway({
      listOutputReport: { ok: true, value: page },
    })
    const store = makeStore({ outputReportGateway, gateway: createFakeIdentityGateway() })
    await store.dispatch(
      loadOutputReport({ from: '2026-12-01', to: '2026-12-31', variantId: null, page: 1 }),
    )
    store.dispatch(sessionEnded({ reason: 'revoked' }))
    expect(store.getState().outputReports).toEqual(initialOutputReportsState)
  })
})
