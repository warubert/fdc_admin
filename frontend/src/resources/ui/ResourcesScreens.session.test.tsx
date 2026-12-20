// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sessionEnded } from '../../identity/state/events'
import {
  createFakeJobFunctionGateway,
  createFakeWorkCenterGateway,
  failResult,
  okResult,
  workCenter,
  WORK_CENTER_ID,
} from '../application/testing/fakeResourceGateways'
import { initialJobFunctionsState } from '../state/jobFunctionsSlice'
import { initialResourceRatesState } from '../state/resourceRatesSlice'
import { initialWorkCentersState } from '../state/workCentersSlice'
import { JobFunctionsScreen } from './JobFunctionsScreen'
import { WorkCenterDetailScreen } from './WorkCenterDetailScreen'
import {
  renderResources,
  resetNavigation,
  type ResourcesNavigation,
} from './testing/renderResources'
import { renderWithTwoStores, switchToBeta } from './testing/twoStores'

const navigation = vi.hoisted((): ResourcesNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/recursos/centros',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { centroId: WORK_CENTER_ID }))
afterEach(cleanup)

const centerWith = (addLaborRate?: ReturnType<typeof failResult> | (() => unknown)) =>
  createFakeWorkCenterGateway({
    get: okResult(workCenter()),
    ...(addLaborRate ? { addLaborRate: addLaborRate as never } : {}),
  })

async function submitRate(user: Awaited<ReturnType<typeof renderResources>>['user']) {
  await user.click(await screen.findByRole('button', { name: 'Incluir taxa' }))
  const dialog = await screen.findByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText('Valor por hora (R$)'), {
    target: { value: '27,5' },
  })
  fireEvent.change(within(dialog).getByLabelText('Início da vigência'), {
    target: { value: '2027-03-01' },
  })
  await user.click(within(dialog).getByRole('button', { name: 'Salvar taxa' }))
  return dialog
}

describe('sessão', () => {
  it('sessionEnded limpa os slices de recursos', async () => {
    const { store } = await renderResources(<WorkCenterDetailScreen />, {
      workCenterGateway: centerWith(),
    })
    await screen.findByRole('heading', { level: 1, name: 'Costura' })
    expect(store.getState().workCenters.current.item).not.toBeNull()
    store.dispatch(sessionEnded({ reason: 'expired' }))
    expect(store.getState().workCenters).toEqual(initialWorkCentersState)
    expect(store.getState().resourceRates).toEqual(initialResourceRatesState)
    expect(store.getState().jobFunctions).toEqual(initialJobFunctionsState)
  })

  it('401 com renovação recusada volta ao login, sem mensagem e sem repetir o POST', async () => {
    let end = () => {}
    const gateway = centerWith(() => {
      end()
      return failResult('unauthorized')
    })
    const { user, store } = await renderResources(<WorkCenterDetailScreen />, {
      workCenterGateway: gateway,
    })
    end = () => store.dispatch(sessionEnded({ reason: 'expired' }))
    await submitRate(user)
    await waitFor(() => expect(store.getState().session.status).toBe('anonymous'))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(gateway.calls.addLaborRate).toHaveLength(1)
    expect(store.getState().workCenters).toEqual(initialWorkCentersState)
    expect(store.getState().resourceRates).toEqual(initialResourceRatesState)
  })

  it('401 com a sessão ativa pede para enviar de novo, mantém os dados e não repete o POST', async () => {
    const gateway = centerWith(failResult('unauthorized'))
    const { user } = await renderResources(<WorkCenterDetailScreen />, {
      workCenterGateway: gateway,
    })
    const dialog = await submitRate(user)
    expect(
      await within(dialog).findByText('Não foi possível confirmar sua sessão. Envie novamente.'),
    ).toBeTruthy()
    expect((within(dialog).getByLabelText('Valor por hora (R$)') as HTMLInputElement).value).toBe(
      '27,5',
    )
    expect(gateway.calls.addLaborRate).toHaveLength(1)
  })

  it('403 na inclusão de taxa mostra acesso negado e mantém os dados e a tela', async () => {
    const gateway = centerWith(failResult('forbidden'))
    const { user } = await renderResources(<WorkCenterDetailScreen />, {
      workCenterGateway: gateway,
    })
    const dialog = await submitRate(user)
    expect(await within(dialog).findByText('Você não tem permissão para fazer isso.')).toBeTruthy()
    expect((within(dialog).getByLabelText('Valor por hora (R$)') as HTMLInputElement).value).toBe(
      '27,5',
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Costura' })).toBeTruthy()
    expect(gateway.calls.addLaborRate).toHaveLength(1)
  })

  it('403 ao criar uma função mantém o formulário preenchido', async () => {
    resetNavigation(navigation, { path: '/recursos/funcoes' })
    const jobFunctionGateway = createFakeJobFunctionGateway({ create: failResult('forbidden') })
    const { user } = await renderResources(<JobFunctionsScreen />, { jobFunctionGateway })
    await user.click((await screen.findAllByRole('button', { name: 'Nova função' }))[0])
    const dialog = await screen.findByRole('dialog', { name: 'Nova função' })
    await user.type(within(dialog).getByLabelText(/^Nome/), 'Costureira')
    await user.click(within(dialog).getByRole('button', { name: 'Criar função' }))
    expect(await within(dialog).findByText('Você não tem permissão para fazer isso.')).toBeTruthy()
    expect((within(dialog).getByLabelText(/^Nome/) as HTMLInputElement).value).toBe('Costureira')
    expect(jobFunctionGateway.calls.create).toHaveLength(1)
  })
})

describe('formulários sujos e troca de loja', () => {
  it('diálogo de taxa com valor digitado pede confirmação de descarte', async () => {
    const workCenterGateway = centerWith()
    const { user } = await renderWithTwoStores(<WorkCenterDetailScreen />, { workCenterGateway })
    await user.click(await screen.findByRole('button', { name: 'Incluir taxa' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Valor por hora (R$)'), {
      target: { value: '10' },
    })

    await switchToBeta(user)
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/recursos/centros'))
    expect(workCenterGateway.calls.addLaborRate).toHaveLength(0)
  })

  it('formulário de função com texto digitado pede confirmação de descarte', async () => {
    resetNavigation(navigation, { path: '/recursos/funcoes' })
    const jobFunctionGateway = createFakeJobFunctionGateway()
    const { user } = await renderWithTwoStores(<JobFunctionsScreen />, { jobFunctionGateway })
    await user.click((await screen.findAllByRole('button', { name: 'Nova função' }))[0])
    const dialog = await screen.findByRole('dialog', { name: 'Nova função' })
    await user.type(within(dialog).getByLabelText(/^Nome/), 'Rascunho')

    await switchToBeta(user)
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))
    expect(jobFunctionGateway.calls.create).toHaveLength(0)
  })
})
