// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sessionEnded } from '../../identity/state/events'
import {
  createFakeSpecificationGateway,
  failResult,
  okResult,
  summary,
  VERSION_ID,
} from '../application/testing/fakeSpecificationGateway'
import { initialSpecificationReferencesState } from '../state/specificationReferencesSlice'
import { initialSpecificationsState } from '../state/specificationsSlice'
import { SpecificationScreen } from './SpecificationScreen'
import { SpecificationVersionScreen } from './SpecificationVersionScreen'
import {
  ALL,
  renderEngineering,
  resetNavigation,
  type EngineeringNavigation,
} from './testing/renderEngineering'
import { draftVersion, versionScreenGateways } from './testing/versionScreenFixtures'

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

describe('sessão', () => {
  it('sessionEnded limpa os dados de engenharia', async () => {
    const specificationGateway = createFakeSpecificationGateway({
      listVersions: okResult([summary()]),
    })
    const { store } = await renderEngineering(<SpecificationScreen />, { specificationGateway })
    await screen.findByText('Rascunho')
    expect(store.getState().specifications.list.items).toHaveLength(1)
    store.dispatch(sessionEnded({ reason: 'expired' }))
    expect(store.getState().specifications).toEqual(initialSpecificationsState)
    expect(store.getState().specificationReferences).toEqual(initialSpecificationReferencesState)
  })

  it('401 com renovação recusada volta ao login, sem mensagem e sem repetir o PUT', async () => {
    const gateways = versionScreenGateways({ open: draftVersion })
    let end = () => {}
    gateways.specificationGateway.respond('replaceContent', () => {
      end()
      return failResult('unauthorized')
    })
    const { user, store } = await renderEngineering(<SpecificationVersionScreen />, {
      ...gateways,
      permissions: ALL,
    })
    end = () => store.dispatch(sessionEnded({ reason: 'expired' }))
    await user.click(await screen.findByRole('button', { name: 'Editar observação' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar observação' })
    await user.type(within(dialog).getByRole('textbox', { name: 'Observação' }), ' nova')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(store.getState().session.status).toBe('anonymous'))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(gateways.specificationGateway.calls.replaceContent).toHaveLength(1)
    expect(store.getState().specifications).toEqual(initialSpecificationsState)
  })

  it('401 com a sessão ativa pede para enviar de novo e não repete o PUT', async () => {
    const gateways = versionScreenGateways({ open: draftVersion })
    gateways.specificationGateway.respond('replaceContent', failResult('unauthorized'))
    const { user } = await renderEngineering(<SpecificationVersionScreen />, {
      ...gateways,
      permissions: ALL,
    })
    await user.click(await screen.findByRole('button', { name: 'Editar observação' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar observação' })
    await user.type(within(dialog).getByRole('textbox', { name: 'Observação' }), ' nova')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }))
    expect(
      await within(dialog).findByText('Não foi possível confirmar sua sessão. Envie novamente.'),
    ).toBeTruthy()
    expect(
      (within(dialog).getByRole('textbox', { name: 'Observação' }) as HTMLTextAreaElement).value,
    ).toBe('Obs nova')
    expect(gateways.specificationGateway.calls.replaceContent).toHaveLength(1)
  })
})
