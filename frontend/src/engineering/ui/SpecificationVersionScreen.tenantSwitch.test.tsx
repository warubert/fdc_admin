// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeSpecificationGateway,
  okResult,
  VERSION_ID,
} from '../application/testing/fakeSpecificationGateway'
import type { SpecificationVersion } from '../domain/specification'
import { SpecificationVersionScreen } from './SpecificationVersionScreen'
import { resetNavigation, type EngineeringNavigation } from './testing/renderEngineering'
import { renderWithTwoStores, switchToBeta } from './testing/twoStores'
import { approvedVersion } from './testing/versionScreenFixtures'

const navigation = vi.hoisted((): EngineeringNavigation => ({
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

beforeEach(() => resetNavigation(navigation, { versaoId: VERSION_ID }))
afterEach(cleanup)

describe('SpecificationVersionScreen — troca de loja', () => {
  it('volta a /produtos e descarta a versão e os índices da loja anterior', async () => {
    const pending = deferred<Result<SpecificationVersion>>()
    const specificationGateway = createFakeSpecificationGateway({
      getVersion: () => pending.promise,
      getCurrent: okResult(null),
    })
    const { user, store } = await renderWithTwoStores(<SpecificationVersionScreen />, {
      specificationGateway,
    })
    await waitFor(() => expect(specificationGateway.calls.getVersion).toHaveLength(1))

    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/produtos'))
    await act(async () => pending.resolve(okResult({ ...approvedVersion, notes: 'Da loja Alfa' })))
    expect(screen.queryByText('Da loja Alfa')).toBeNull()
    expect(store.getState().specifications.version.value).toBeNull()
    expect(specificationGateway.calls.getVersion).toHaveLength(1)
  })
})
