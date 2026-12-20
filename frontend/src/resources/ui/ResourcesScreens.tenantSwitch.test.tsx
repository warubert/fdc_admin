// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred, ok } from '../../identity/application/testing/fakeIdentityGateway'
import { tenantContextReset } from '../../identity/state/events'
import type { AppStore } from '../../store/store'
import type { EffectiveRate, LaborRate } from '../domain/rate'
import type { Machine, WorkCenter } from '../domain/resource'
import type { Result } from '../application/ports'
import {
  createFakeEmployeeGateway,
  createFakeJobFunctionGateway,
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  employee,
  jobFunction,
  laborRate,
  machine,
  MACHINE_ID,
  okResult,
  workCenter,
  WORK_CENTER_ID,
} from '../application/testing/fakeResourceGateways'
import { machineListApplied } from '../state/machinesSlice'
import { workCenterListApplied } from '../state/workCentersSlice'
import { EmployeesScreen } from './EmployeesScreen'
import { JobFunctionsScreen } from './JobFunctionsScreen'
import { MachineDetailScreen } from './MachineDetailScreen'
import { MachinesScreen } from './MachinesScreen'
import { WorkCenterDetailScreen } from './WorkCenterDetailScreen'
import { WorkCentersScreen } from './WorkCentersScreen'
import {
  ALL,
  renderResources,
  resetNavigation,
  type ResourcesNavigation,
} from './testing/renderResources'
import { renderWithTwoStores, switchToBeta, twoStores } from './testing/twoStores'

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

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

/** A primeira consulta fica pendente; as seguintes (da nova loja) respondem vazio. */
function firstThen<T>(pending: ReturnType<typeof deferred<Result<T[]>>>) {
  let calls = 0
  return () => ((calls += 1) === 1 ? pending.promise : Promise.resolve(okResult<T[]>([])))
}

const settle = () => act(async () => {})

describe('listas', () => {
  it('centros: descarta a resposta atrasada e consulta de novo na nova loja', async () => {
    resetNavigation(navigation, { path: '/recursos/centros' })
    const pending = deferred<Result<WorkCenter[]>>()
    const workCenterGateway = createFakeWorkCenterGateway({ list: firstThen(pending) })
    const { user, store } = await renderWithTwoStores(<WorkCentersScreen />, { workCenterGateway })
    await screen.findByText('Carregando centros de trabalho…')

    await switchToBeta(user)
    await waitFor(() => expect(workCenterGateway.calls.list).toHaveLength(2))
    await act(async () => pending.resolve(okResult([workCenter({ name: 'Centro da Alfa' })])))
    expect(screen.queryByText('Centro da Alfa')).toBeNull()
    expect(store.getState().workCenters.list.items).toEqual([])
  })

  it('máquinas: descarta a resposta atrasada e o índice de centros', async () => {
    resetNavigation(navigation, { path: '/recursos/maquinas' })
    const pending = deferred<Result<Machine[]>>()
    const index = deferred<Result<WorkCenter[]>>()
    const machineGateway = createFakeMachineGateway({ list: firstThen(pending) })
    const workCenterGateway = createFakeWorkCenterGateway({ list: firstThen(index) })
    const { user, store } = await renderWithTwoStores(<MachinesScreen />, {
      machineGateway,
      workCenterGateway,
    })
    await screen.findByText('Carregando máquinas…')

    await switchToBeta(user)
    await waitFor(() => expect(machineGateway.calls.list).toHaveLength(2))
    await act(async () => {
      pending.resolve(okResult([machine({ name: 'Máquina da Alfa' })]))
      index.resolve(okResult([workCenter({ name: 'Centro da Alfa' })]))
    })
    expect(screen.queryByText('Máquina da Alfa')).toBeNull()
    expect(store.getState().machines.list.items).toEqual([])
    expect(store.getState().workCenters.index.items).toEqual([])
  })

  it('funções e colaboradores: respostas atrasadas não aparecem na nova loja', async () => {
    resetNavigation(navigation, { path: '/recursos/funcoes' })
    const functions = deferred<Result<ReturnType<typeof jobFunction>[]>>()
    const jobFunctionGateway = createFakeJobFunctionGateway({ list: firstThen(functions) })
    const first = await renderWithTwoStores(<JobFunctionsScreen />, { jobFunctionGateway })
    await screen.findByText('Carregando funções…')
    await switchToBeta(first.user)
    await waitFor(() => expect(jobFunctionGateway.calls.list).toHaveLength(2))
    await act(async () => functions.resolve(okResult([jobFunction({ name: 'Função da Alfa' })])))
    expect(screen.queryByText('Função da Alfa')).toBeNull()
    expect(first.store.getState().jobFunctions.list.items).toEqual([])
    cleanup()

    resetNavigation(navigation, { path: '/recursos/colaboradores' })
    const people = deferred<Result<ReturnType<typeof employee>[]>>()
    const employeeGateway = createFakeEmployeeGateway({ list: firstThen(people) })
    const second = await renderWithTwoStores(<EmployeesScreen />, { employeeGateway })
    await screen.findByText('Carregando colaboradores…')
    await switchToBeta(second.user)
    await waitFor(() => expect(employeeGateway.calls.list).toHaveLength(2))
    await act(async () => people.resolve(okResult([employee({ name: 'Pessoa da Alfa' })])))
    expect(screen.queryByText('Pessoa da Alfa')).toBeNull()
    expect(second.store.getState().employees.list.items).toEqual([])
  })
})

describe('sinal de volta à lista (D17 da etapa 8)', () => {
  it('a primeira página aberta depois da lista não volta à lista', async () => {
    const workCenterGateway = createFakeWorkCenterGateway({
      list: okResult([workCenter()]),
      get: okResult(workCenter()),
    })
    const stale = (s: AppStore) => s.dispatch(tenantContextReset({ reason: 'switch' }))
    const list = await renderResources(<WorkCentersScreen />, {
      workCenterGateway,
      beforeRender: stale,
    })
    await waitFor(() => expect(list.store.getState().workCenters.listRequired).toBe(false))
    cleanup()

    resetNavigation(navigation, { centroId: WORK_CENTER_ID })
    const { store } = await renderResources(<WorkCenterDetailScreen />, {
      workCenterGateway,
      beforeRender: (s) => {
        stale(s)
        s.dispatch(workCenterListApplied())
      },
    })
    expect(await screen.findByRole('heading', { level: 1, name: 'Costura' })).toBeTruthy()
    expect(navigation.router.replace).not.toHaveBeenCalledWith('/recursos/centros')
    expect(store.getState().workCenters.listRequired).toBe(false)
  })

  it('o mesmo vale para a lista e a página de máquinas', async () => {
    const machineGateway = createFakeMachineGateway({
      list: okResult([machine()]),
      get: okResult(machine()),
    })
    const workCenterGateway = createFakeWorkCenterGateway({ list: okResult([workCenter()]) })
    const stale = (s: AppStore) => s.dispatch(tenantContextReset({ reason: 'switch' }))
    resetNavigation(navigation, { path: '/recursos/maquinas' })
    const list = await renderResources(<MachinesScreen />, {
      machineGateway,
      workCenterGateway,
      beforeRender: stale,
    })
    await waitFor(() => expect(list.store.getState().machines.listRequired).toBe(false))
    cleanup()

    resetNavigation(navigation, { maquinaId: MACHINE_ID })
    await renderResources(<MachineDetailScreen />, {
      machineGateway,
      workCenterGateway,
      beforeRender: (s) => {
        stale(s)
        s.dispatch(machineListApplied())
      },
    })
    expect(await screen.findByRole('heading', { level: 1, name: 'Reta 1' })).toBeTruthy()
    expect(navigation.router.replace).not.toHaveBeenCalledWith('/recursos/maquinas')
  })
})

describe('página do centro', () => {
  beforeEach(() => resetNavigation(navigation, { centroId: WORK_CENTER_ID }))

  it('consulta pendente: volta a /recursos/centros e descarta a resposta atrasada', async () => {
    const pending = deferred<Result<WorkCenter>>()
    const workCenterGateway = createFakeWorkCenterGateway({ get: () => pending.promise })
    const { user, store } = await renderWithTwoStores(<WorkCenterDetailScreen />, {
      workCenterGateway,
    })
    await screen.findByText('Carregando centro de trabalho…')
    const loads = workCenterGateway.calls.get.length

    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/recursos/centros'))
    expect(store.getState().workCenters.listRequired).toBe(false)
    await act(async () => pending.resolve(okResult(workCenter({ name: 'Centro da Alfa' }))))
    expect(screen.queryByText('Centro da Alfa')).toBeNull()
    expect(store.getState().workCenters.current.item).toBeNull()
    expect(workCenterGateway.calls.get.length).toBe(loads)
  })

  it('histórico e taxa vigente atrasados não chegam à nova loja', async () => {
    const history = deferred<Result<LaborRate[]>>()
    const effective = deferred<Result<EffectiveRate>>()
    const workCenterGateway = createFakeWorkCenterGateway({
      get: okResult(workCenter()),
      listLaborRates: () => history.promise,
      getEffectiveLaborRate: () => effective.promise,
    })
    const { user, store } = await renderWithTwoStores(<WorkCenterDetailScreen />, {
      workCenterGateway,
    })
    await screen.findByText('Carregando taxas…')

    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/recursos/centros'))
    await act(async () => {
      history.resolve(okResult([laborRate({ hourlyRate: '99.99' })]))
      effective.resolve(okResult({ date: '2026-12-19', rate: laborRate({ hourlyRate: '99.99' }) }))
    })
    await settle()
    expect(screen.queryByText(/99,99/)).toBeNull()
    const rates = store.getState().resourceRates
    expect(rates.history.rates).toEqual([])
    expect(rates.effective.value).toBeNull()
    expect(rates.owner).toBeNull()
  })

  it('diálogo de taxa aberto é descartado e nada é enviado', async () => {
    const workCenterGateway = createFakeWorkCenterGateway({ get: okResult(workCenter()) })
    const { user } = await renderWithTwoStores(<WorkCenterDetailScreen />, { workCenterGateway })
    await user.click(await screen.findByRole('button', { name: 'Incluir taxa' }))
    expect(await screen.findByRole('dialog')).toBeTruthy()

    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/recursos/centros'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(workCenterGateway.calls.addLaborRate).toHaveLength(0)
  })

  it('formulário com alterações pede confirmação de descarte', async () => {
    const workCenterGateway = createFakeWorkCenterGateway({ get: okResult(workCenter()) })
    const { user } = await renderWithTwoStores(<WorkCenterDetailScreen />, { workCenterGateway })
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar centro de trabalho' })
    await user.type(dialog.querySelector('input') as HTMLInputElement, ' rascunho')

    await switchToBeta(user)
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Descartar alterações' }))
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/recursos/centros'))
    expect(workCenterGateway.calls.update).toHaveLength(0)
  })

  it('volta à lista mesmo quando a nova loja não tem resources.read', async () => {
    const workCenterGateway = createFakeWorkCenterGateway({ get: okResult(workCenter()) })
    const { user, gateway } = await renderWithTwoStores(<WorkCenterDetailScreen />, {
      workCenterGateway,
      betaPermissions: ['catalog.products.read'],
    })
    // A recarga de permissões feita pelo acesso negado já enxerga a Loja Beta como ativa.
    gateway.respond('getIdentity', ok(twoStores('tenant-b', ALL, ['catalog.products.read'])))
    await screen.findByRole('heading', { level: 1, name: 'Costura' })
    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/recursos/centros'))
    await waitFor(() => expect(screen.queryByText('Costura')).toBeNull())
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
  })
})

describe('página da máquina', () => {
  beforeEach(() => resetNavigation(navigation, { maquinaId: MACHINE_ID }))

  it('consulta e índice pendentes: volta a /recursos/maquinas sem dados da loja anterior', async () => {
    const pending = deferred<Result<Machine>>()
    const index = deferred<Result<WorkCenter[]>>()
    const machineGateway = createFakeMachineGateway({ get: () => pending.promise })
    const workCenterGateway = createFakeWorkCenterGateway({ list: () => index.promise })
    const { user, store } = await renderWithTwoStores(<MachineDetailScreen />, {
      machineGateway,
      workCenterGateway,
    })
    await screen.findByText('Carregando máquina…')

    await switchToBeta(user)
    await waitFor(() =>
      expect(navigation.router.replace).toHaveBeenCalledWith('/recursos/maquinas'),
    )
    await act(async () => {
      pending.resolve(okResult(machine({ name: 'Máquina da Alfa' })))
      index.resolve(okResult([workCenter({ name: 'Centro da Alfa' })]))
    })
    expect(screen.queryByText('Máquina da Alfa')).toBeNull()
    expect(store.getState().machines.current.item).toBeNull()
    expect(store.getState().workCenters.index.items).toEqual([])
  })

  it('taxa de máquina atrasada não chega à nova loja', async () => {
    const history = deferred<Result<never[]>>()
    const machineGateway = createFakeMachineGateway({
      get: okResult(machine()),
      listMachineRates: () => history.promise,
    })
    const workCenterGateway = createFakeWorkCenterGateway({ list: okResult([workCenter()]) })
    const { user, store } = await renderWithTwoStores(<MachineDetailScreen />, {
      machineGateway,
      workCenterGateway,
    })
    await screen.findByText('Carregando taxas…')
    await switchToBeta(user)
    await waitFor(() =>
      expect(navigation.router.replace).toHaveBeenCalledWith('/recursos/maquinas'),
    )
    await act(async () => history.resolve(okResult([])))
    expect(store.getState().resourceRates.history.rates).toEqual([])
    expect(store.getState().resourceRates.owner).toBeNull()
  })
})
