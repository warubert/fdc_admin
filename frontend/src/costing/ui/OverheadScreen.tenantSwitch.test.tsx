// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import { overheadRate } from '../application/testing/costingFixtures'
import {
  createFakeOverheadRateGateway,
  okResult,
} from '../application/testing/fakeOverheadRateGateway'
import type { OverheadRate } from '../domain/overheadRate'
import { initialOverheadRatesState } from '../state/overheadRatesSlice'
import { OverheadScreen } from './OverheadScreen'
import { resetNavigation, type CostingNavigation } from './testing/renderCosting'
import { renderWithTwoStores, switchToBeta } from './testing/twoStores'

const navigation = vi.hoisted((): CostingNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/custos/overhead',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { pathname: '/custos/overhead' }))
afterEach(cleanup)

describe('taxa de overhead — troca de loja', () => {
  it('permanece na página, descarta a resposta atrasada e recarrega com a nova loja', async () => {
    const list = deferred<Result<OverheadRate[]>>()
    const overheadRateGateway = createFakeOverheadRateGateway({
      listOverheadRates: () => list.promise,
      getEffectiveOverheadRate: okResult({ date: '2026-12-19', rate: null }),
    })
    const { user, store } = await renderWithTwoStores(<OverheadScreen />, { overheadRateGateway })
    await waitFor(() => expect(overheadRateGateway.calls.listOverheadRates).toHaveLength(1))

    overheadRateGateway.respond('listOverheadRates', okResult([]))
    await switchToBeta(user)
    await act(async () => {
      list.resolve(okResult([overheadRate({ hourlyRate: '99.000000' })]))
    })
    expect(screen.queryByText(/99,000000/)).toBeNull()
    expect(navigation.router.replace).not.toHaveBeenCalledWith('/produtos')
    await waitFor(() =>
      expect(overheadRateGateway.calls.listOverheadRates.length).toBeGreaterThan(1),
    )
    expect(store.getState().overheadRates.history.value?.items ?? []).toEqual([])
    expect(initialOverheadRatesState.history.status).toBe('idle')
  })
})
