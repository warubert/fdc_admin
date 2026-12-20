// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMachine } from '../application/machineThunks'
import {
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  failResult,
  machine,
  MACHINE_ID,
  okResult,
  WORK_CENTER_ID,
  workCenter,
} from '../application/testing/fakeResourceGateways'
import { MachineDetailScreen } from './MachineDetailScreen'
import {
  READ,
  renderResources,
  resetNavigation,
  type ResourcesNavigation,
} from './testing/renderResources'

const navigation = vi.hoisted((): ResourcesNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/recursos/maquinas',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { maquinaId: MACHINE_ID }))
afterEach(cleanup)

const centers = (status: 'active' | 'inactive' = 'active') =>
  createFakeWorkCenterGateway({ list: okResult([workCenter({ status })]) })

const render = (options: Parameters<typeof renderResources>[1] = {}) =>
  renderResources(<MachineDetailScreen />, { workCenterGateway: centers(), ...options })

const withMachine = (patch = {}) => createFakeMachineGateway({ get: okResult(machine(patch)) })

describe('MachineDetailScreen — dados', () => {
  it('mostra nome, código, centro, estado e volta à lista', async () => {
    await render({ machineGateway: withMachine() })
    expect(await screen.findByRole('heading', { level: 1, name: 'Reta 1' })).toBeTruthy()
    expect(screen.getByText('RT1')).toBeTruthy()
    expect(screen.getByText('COST')).toBeTruthy()
    expect(screen.getByText('Ativo')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar às máquinas' }).getAttribute('href')).toBe(
      '/recursos/maquinas',
    )
  })

  it('carrega o índice de centros e indica o centro inativo', async () => {
    const workCenterGateway = centers('inactive')
    await render({ machineGateway: withMachine(), workCenterGateway })
    expect(await screen.findByText('COST (inativo)')).toBeTruthy()
    expect(workCenterGateway.calls.list.length).toBeGreaterThan(0)
  })

  it('centro ativo não recebe a marca', async () => {
    await render({ machineGateway: withMachine() })
    await screen.findByRole('heading', { level: 1, name: 'Reta 1' })
    await waitFor(() => expect(screen.queryByText('COST (inativo)')).toBeNull())
  })

  it('id inválido não consulta; 404 mostra a indisponibilidade', async () => {
    resetNavigation(navigation, { maquinaId: 'nao-e-uuid' })
    const gw = createFakeMachineGateway()
    await render({ machineGateway: gw })
    expect(await screen.findByText('Este recurso não está disponível.')).toBeTruthy()
    expect(gw.calls.get).toHaveLength(0)
    cleanup()
    resetNavigation(navigation, { maquinaId: MACHINE_ID })
    await render({ machineGateway: createFakeMachineGateway({ get: failResult('not_found') }) })
    expect(await screen.findByText('Este recurso não está disponível.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar às máquinas' })).toBeTruthy()
  })

  it('falha mostra a mensagem e "Tentar novamente" consulta de novo', async () => {
    const gw = createFakeMachineGateway({ get: failResult('network') })
    const { user } = await render({ machineGateway: gw })
    expect(await screen.findByText('Não foi possível carregar. Tente novamente.')).toBeTruthy()
    gw.respond('get', okResult(machine()))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Reta 1' })).toBeTruthy()
  })

  it('sem resources.read mostra acesso negado e não consulta', async () => {
    const gw = createFakeMachineGateway()
    await render({ permissions: ['resources.employees.read'], machineGateway: gw })
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(gw.calls.get).toHaveLength(0)
  })

  it('o aviso de criação aparece uma única vez', async () => {
    const first = await render({
      machineGateway: withMachine(),
      beforeRender: (store) => {
        store.dispatch(
          createMachine.fulfilled(machine(), 'r1', {
            name: 'a',
            code: 'b',
            workCenterId: WORK_CENTER_ID,
          }),
        )
      },
    })
    expect((await screen.findByRole('status')).textContent).toBe('Máquina criada.')
    expect(first.store.getState().machines.notice).toBeNull()
  })
})

describe('MachineDetailScreen — ações', () => {
  it('sem resources.manage não há ações', async () => {
    await render({ permissions: READ, machineGateway: withMachine() })
    await screen.findByRole('heading', { level: 1, name: 'Reta 1' })
    for (const name of ['Editar', 'Inativar', 'Reativar']) {
      expect(screen.queryByRole('button', { name })).toBeNull()
    }
  })

  it('edita com o centro atual e anuncia o sucesso', async () => {
    const gw = withMachine()
    const { user } = await render({ machineGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar máquina' })
    const select = within(dialog).getByLabelText(/^Centro de trabalho/) as HTMLSelectElement
    await waitFor(() => expect(select.value).toBe(WORK_CENTER_ID))
    await user.clear(within(dialog).getByLabelText(/^Nome/))
    await user.type(within(dialog).getByLabelText(/^Nome/), 'Reta 2')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.update).toEqual([
      [MACHINE_ID, { name: 'Reta 2', code: 'RT1', workCenterId: WORK_CENTER_ID }],
    ])
    expect(screen.getByRole('status').textContent).toBe('Máquina atualizada.')
  })

  it('mantém o centro atual inativo como opção "(inativo)"', async () => {
    const { user } = await render({
      machineGateway: withMachine(),
      workCenterGateway: centers('inactive'),
    })
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar máquina' })
    expect(
      await within(dialog).findByRole('option', { name: 'COST · Costura (inativo)' }),
    ).toBeTruthy()
  })

  it('código repetido e centro inativo na edição aparecem junto ao campo', async () => {
    const gw = createFakeMachineGateway({
      get: okResult(machine()),
      update: failResult('conflict', 'duplicate_code'),
    })
    const { user } = await render({ machineGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar máquina' })
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    expect(await within(dialog).findByText('Já existe uma máquina com esse código.')).toBeTruthy()
    gw.respond('update', failResult('conflict', 'inactive_reference'))
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    expect(
      await within(dialog).findByText(
        'Esse centro de trabalho está inativo. Escolha um centro ativo.',
      ),
    ).toBeTruthy()
  })

  it('404 ao salvar reconsulta a máquina; se sumiu mostra a indisponibilidade (FR-009)', async () => {
    const gw = createFakeMachineGateway({
      get: okResult(machine()),
      update: failResult('not_found'),
    })
    const { user } = await render({ machineGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar máquina' })
    gw.respond('get', failResult('not_found'))
    const loads = gw.calls.get.length
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.get.length).toBeGreaterThan(loads)
    expect(await screen.findByText('Este recurso não está disponível.')).toBeTruthy()
  })

  it('404 ao salvar com a máquina ainda existente trata como centro indisponível', async () => {
    const gw = createFakeMachineGateway({
      get: okResult(machine()),
      update: failResult('not_found'),
    })
    const { user } = await render({ machineGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar máquina' })
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    expect(
      await within(dialog).findByText('Esse centro de trabalho não está mais disponível.'),
    ).toBeTruthy()
  })

  it('inativar pede confirmação com o texto de consequências e anuncia o sucesso', async () => {
    const gw = withMachine()
    const { user } = await render({ machineGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Inativar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Inativar máquina?' })
    expect(within(dialog).getByText(/não receberá taxas novas/)).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Inativar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.setStatus).toEqual([[MACHINE_ID, 'inactive']])
    expect(screen.getByRole('status').textContent).toBe('Máquina inativada.')
    expect(screen.getByText('Inativo')).toBeTruthy()
  })

  it('reativar confirma e anuncia o sucesso', async () => {
    const gw = withMachine({ status: 'inactive' })
    const { user } = await render({ machineGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Reativar' }))
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Reativar máquina?' })).getByRole('button', {
        name: 'Reativar',
      }),
    )
    await waitFor(() => expect(gw.calls.setStatus).toEqual([[MACHINE_ID, 'active']]))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Máquina reativada.'))
  })

  it('404 na mudança de estado mostra a indisponibilidade', async () => {
    const gw = createFakeMachineGateway({
      get: okResult(machine()),
      setStatus: failResult('not_found'),
    })
    const { user } = await render({ machineGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Inativar' }))
    gw.respond('get', failResult('not_found'))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Inativar' }),
    )
    expect(await screen.findByText('Este recurso não está disponível.')).toBeTruthy()
  })
})

describe('MachineDetailScreen — taxa de máquina', () => {
  it('monta a seção com resources.read e inventory.costs.read', async () => {
    const gw = withMachine()
    await render({ permissions: ['resources.read', 'inventory.costs.read'], machineGateway: gw })
    expect(await screen.findByRole('heading', { name: 'Taxa de máquina' })).toBeTruthy()
    expect(await screen.findByText('Sem taxa vigente')).toBeTruthy()
    expect(gw.calls.listMachineRates).toHaveLength(1)
  })

  it('sem inventory.costs.read não há seção nem consulta de taxas', async () => {
    const gw = withMachine()
    await render({ permissions: READ, machineGateway: gw })
    await screen.findByRole('heading', { level: 1, name: 'Reta 1' })
    expect(screen.queryByRole('heading', { name: 'Taxa de máquina' })).toBeNull()
    expect(gw.calls.listMachineRates).toHaveLength(0)
    expect(gw.calls.getEffectiveMachineRate).toHaveLength(0)
  })

  it('máquina inativa explica que não recebe taxas novas', async () => {
    await render({ machineGateway: withMachine({ status: 'inactive' }) })
    expect(await screen.findByText('Máquinas inativas não recebem taxas novas.')).toBeTruthy()
  })
})
