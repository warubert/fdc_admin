// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeSpecificationGateway,
  okResult,
  summary,
  version,
} from '../application/testing/fakeSpecificationGateway'
import type { SpecificationVersion, SpecificationVersionSummary } from '../domain/specification'
import { SpecificationScreen } from './SpecificationScreen'
import { resetNavigation, type EngineeringNavigation } from './testing/renderEngineering'
import { renderWithTwoStores, switchToBeta } from './testing/twoStores'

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

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

describe('SpecificationScreen — troca de loja', () => {
  it('volta a /produtos e descarta as respostas atrasadas da loja anterior', async () => {
    const list = deferred<Result<SpecificationVersionSummary[]>>()
    const current = deferred<Result<SpecificationVersion | null>>()
    const specificationGateway = createFakeSpecificationGateway({
      listVersions: () => list.promise,
      getCurrent: () => current.promise,
    })
    const { user, store } = await renderWithTwoStores(<SpecificationScreen />, {
      specificationGateway,
    })
    await screen.findByText('Carregando ficha técnica…')

    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/produtos'))
    await act(async () => {
      list.resolve(okResult([summary({ notes: 'Da loja Alfa' })]))
      current.resolve(okResult(version({ status: 'approved', notes: 'Da loja Alfa' })))
    })
    expect(screen.queryByText('Da loja Alfa')).toBeNull()
    expect(store.getState().specifications.list.items).toEqual([])
    expect(store.getState().specifications.current.version).toBeUndefined()
    // Nenhuma consulta nova com os identificadores da loja anterior.
    expect(specificationGateway.calls.listVersions).toHaveLength(1)
    expect(specificationGateway.calls.getCurrent).toHaveLength(1)
  })
})
