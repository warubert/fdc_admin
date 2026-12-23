// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sessionEnded } from '../../identity/state/events'
import { variantCost } from '../application/testing/costingFixtures'
import {
  createFakeVariantCostGateway,
  failResult,
  okResult,
} from '../application/testing/fakeVariantCostGateway'
import { initialOverheadRatesState } from '../state/overheadRatesSlice'
import { initialVariantCostsState } from '../state/variantCostsSlice'
import {
  ALL,
  renderCosting,
  resetNavigation,
  type CostingNavigation,
} from './testing/renderCosting'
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

const gatewayWithCost = () =>
  createFakeVariantCostGateway({ getVariantCost: okResult(variantCost()) })

describe('custo da variante — sessão', () => {
  it('sessionEnded limpa os dados de custeio', async () => {
    const { store } = await renderCosting(<VariantCostScreen />, {
      permissions: ALL,
      variantCostGateway: gatewayWithCost(),
    })
    await screen.findByRole('region', { name: 'Preço e margem' })
    expect(Object.keys(store.getState().variantCosts.costs)).toHaveLength(1)
    store.dispatch(sessionEnded({ reason: 'expired' }))
    expect(store.getState().variantCosts).toEqual(initialVariantCostsState)
    expect(store.getState().overheadRates).toEqual(initialOverheadRatesState)
  })

  it('401 na fixação com a sessão ativa pede para enviar de novo e não repete o POST', async () => {
    const variantCostGateway = gatewayWithCost()
    variantCostGateway.respond('fixStandardCost', failResult('unauthorized'))
    const { user } = await renderCosting(<VariantCostScreen />, {
      permissions: ALL,
      variantCostGateway,
    })
    await user.click(await screen.findByRole('button', { name: 'Fixar custo padrão' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Fixar' }))
    expect(
      await within(dialog).findByText('Não foi possível confirmar sua sessão. Envie novamente.'),
    ).toBeTruthy()
    expect(variantCostGateway.calls.fixStandardCost).toHaveLength(1)
  })

  it('401 com a sessão encerrada volta ao login, sem mensagem e sem repetir o POST', async () => {
    const variantCostGateway = gatewayWithCost()
    let end = () => {}
    variantCostGateway.respond('fixStandardCost', () => {
      end()
      return failResult('unauthorized')
    })
    const { user, store } = await renderCosting(<VariantCostScreen />, {
      permissions: ALL,
      variantCostGateway,
    })
    end = () => store.dispatch(sessionEnded({ reason: 'expired' }))
    await user.click(await screen.findByRole('button', { name: 'Fixar custo padrão' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Fixar' }))
    await waitFor(() => expect(store.getState().session.status).toBe('anonymous'))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(variantCostGateway.calls.fixStandardCost).toHaveLength(1)
    expect(store.getState().variantCosts).toEqual(initialVariantCostsState)
  })
})
