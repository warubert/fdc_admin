// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeValuationGateway,
  itemValuation,
  MATERIAL_ID,
  okResult,
} from '../application/testing/fakeValuationGateway'
import type { ItemValuation } from '../domain/valuation'
import { ItemValuationSection } from './ItemValuationSection'
import {
  renderWithTwoStores,
  resetNavigation,
  switchToBeta,
  type ValuationNavigation,
} from './testing/renderValuation'

const navigation = vi.hoisted((): ValuationNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

describe('seção "Valorização" — troca de loja', () => {
  it('descarta a resposta atrasada da loja anterior e não guarda seus dados', async () => {
    const item = deferred<Result<ItemValuation>>()
    // Só a primeira consulta (da loja Alfa) fica pendente; a recarga da Beta responde na hora.
    let calls = 0
    const valuationGateway = createFakeValuationGateway({
      getItemValuation: () =>
        (calls += 1) === 1 ? item.promise : Promise.resolve(okResult(itemValuation())),
    })
    const { user, store } = await renderWithTwoStores(
      <ItemValuationSection itemKind="material" itemId={MATERIAL_ID} />,
      { valuationGateway },
    )
    await waitFor(() => expect(valuationGateway.calls.getItemValuation).toHaveLength(1))

    await switchToBeta(user)
    await act(async () => {
      item.resolve(okResult(itemValuation({ stockValue: '777.77' })))
    })
    expect(screen.queryByText('R$ 777,77')).toBeNull()
    expect(JSON.stringify(store.getState().valuations)).not.toContain('777.77')
  })
})
