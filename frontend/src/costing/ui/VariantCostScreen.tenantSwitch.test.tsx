// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  standardCost,
  standardCostSummary,
  STANDARD_COST_ID,
  variantCost,
} from '../application/testing/costingFixtures'
import {
  createFakeVariantCostGateway,
  okResult,
} from '../application/testing/fakeVariantCostGateway'
import type { StandardCost, StandardCostSummary, VariantCost } from '../domain/variantCost'
import { initialVariantCostsState } from '../state/variantCostsSlice'
import { StandardCostScreen } from './StandardCostScreen'
import { resetNavigation, type CostingNavigation } from './testing/renderCosting'
import { renderWithTwoStores, switchToBeta } from './testing/twoStores'
import { VariantCostScreen } from './VariantCostScreen'

const navigation = vi.hoisted((): CostingNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/produtos',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

describe('páginas de custo — troca de loja', () => {
  it('a página de custo volta a /produtos e descarta as respostas atrasadas da loja anterior', async () => {
    const cost = deferred<Result<VariantCost>>()
    const history = deferred<Result<StandardCostSummary[]>>()
    const variantCostGateway = createFakeVariantCostGateway({
      getVariantCost: () => cost.promise,
      listStandardCosts: () => history.promise,
    })
    const { user, store } = await renderWithTwoStores(<VariantCostScreen />, {
      variantCostGateway,
    })
    await waitFor(() => expect(variantCostGateway.calls.getVariantCost).toHaveLength(1))

    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/produtos'))
    await act(async () => {
      cost.resolve(okResult(variantCost()))
      history.resolve(okResult([standardCostSummary()]))
    })
    expect(screen.queryByRole('region', { name: 'Preço e margem' })).toBeNull()
    expect(store.getState().variantCosts).toEqual(initialVariantCostsState)
    expect(variantCostGateway.calls.getVariantCost).toHaveLength(1)
  })

  it('a página do custo padrão volta a /produtos e não guarda o snapshot da loja anterior', async () => {
    resetNavigation(navigation, { padraoId: STANDARD_COST_ID })
    const snapshot = deferred<Result<StandardCost>>()
    const variantCostGateway = createFakeVariantCostGateway({
      getStandardCost: () => snapshot.promise,
    })
    const { user, store } = await renderWithTwoStores(<StandardCostScreen />, {
      variantCostGateway,
    })
    await waitFor(() => expect(variantCostGateway.calls.getStandardCost).toHaveLength(1))
    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/produtos'))
    await act(async () => {
      snapshot.resolve(okResult(standardCost()))
    })
    expect(store.getState().variantCosts.standardCosts).toEqual({})
  })
})
