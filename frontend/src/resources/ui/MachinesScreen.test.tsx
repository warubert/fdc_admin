// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  failResult,
  machine,
  machines,
  okResult,
  paginate,
  WORK_CENTER_ID,
  workCenter,
} from '../application/testing/fakeResourceGateways'
import type { Machine } from '../domain/resource'
import { MachinesScreen } from './MachinesScreen'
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

beforeEach(() => resetNavigation(navigation, { path: '/recursos/maquinas' }))
afterEach(cleanup)

const OTHER_CENTER = '66666666-6666-4666-8666-666666666666'
const centers = () =>
  createFakeWorkCenterGateway({
    list: okResult([
      workCenter(),
      workCenter({ id: OTHER_CENTER, name: 'Corte', code: 'CORT', status: 'inactive' }),
    ]),
  })

const render = (options: Parameters<typeof renderResources>[1] = {}) =>
  renderResources(<MachinesScreen />, { workCenterGateway: centers(), ...options })

describe('MachinesScreen — acesso e estados', () => {
  it('sem resources.read mostra acesso negado e não consulta', async () => {
    const machineGateway = createFakeMachineGateway()
    const workCenterGateway = createFakeWorkCenterGateway()
    await render({ permissions: ['resources.employees.read'], machineGateway, workCenterGateway })
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(machineGateway.calls.list).toHaveLength(0)
    expect(workCenterGateway.calls.list).toHaveLength(0)
  })

  it('mostra carregamento acessível e o título', async () => {
    const pending = deferred<Result<Machine[]>>()
    await render({ machineGateway: createFakeMachineGateway({ list: () => pending.promise }) })
    expect(screen.getByRole('heading', { name: 'Máquinas' })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('Carregando máquinas…')
  })

  it('vazio oferece "Nova máquina" só com resources.manage e centro ativo', async () => {
    await render()
    expect(await screen.findByText('Nenhuma máquina cadastrada.')).toBeTruthy()
    expect((await screen.findAllByRole('button', { name: 'Nova máquina' })).length).toBeGreaterThan(
      0,
    )
    cleanup()
    await render({ permissions: READ })
    expect(await screen.findByText('Nenhuma máquina cadastrada.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Nova máquina' })).toBeNull()
  })

  it('sem centro ativo orienta e leva a "Centros de trabalho"', async () => {
    await render({
      workCenterGateway: createFakeWorkCenterGateway({
        list: okResult([workCenter({ status: 'inactive' })]),
      }),
    })
    expect(
      (
        await screen.findAllByText(
          'Cadastre ou reative um centro de trabalho antes de criar máquinas.',
        )
      ).length,
    ).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: 'Nova máquina' })).toBeNull()
    const links = screen.getAllByRole('link', { name: 'Centros de trabalho' })
    expect(links.some((link) => link.getAttribute('href') === '/recursos/centros')).toBe(true)
  })

  it('mostra nome com link, código, centro (código) e estado', async () => {
    await render({
      machineGateway: createFakeMachineGateway({ list: okResult([machine()]) }),
    })
    const link = await screen.findByRole('link', { name: 'Reta 1' })
    expect(link.getAttribute('href')).toBe(
      '/recursos/maquinas/22222222-2222-4222-8222-222222222222',
    )
    const table = screen.getByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Nome', 'Código', 'Centro', 'Estado'])
    expect(within(table).getByText('RT1')).toBeTruthy()
    expect(within(table).getByText('COST')).toBeTruthy()
    expect(within(table).getByText('Ativo')).toBeTruthy()
  })

  it('falha mostra a mensagem e "Tentar novamente" consulta de novo', async () => {
    const gw = createFakeMachineGateway({ list: failResult('unavailable') })
    const { user } = await render({ machineGateway: gw })
    expect(
      await screen.findByText('O serviço está indisponível. Tente novamente em instantes.'),
    ).toBeTruthy()
    gw.respond('list', okResult([machine()]))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('link', { name: 'Reta 1' })).toBeTruthy()
  })
})

describe('MachinesScreen — filtros no endereço', () => {
  it('consulta com estado, centro e página do endereço', async () => {
    resetNavigation(navigation, {
      query: `estado=ativo&pagina=2&centro=${WORK_CENTER_ID}`,
      path: '/recursos/maquinas',
    })
    const gw = createFakeMachineGateway()
    await render({ machineGateway: gw })
    await waitFor(() => expect(gw.calls.list.length).toBe(1))
    expect(gw.calls.list[0][0]).toEqual({
      limit: 25,
      offset: 25,
      status: 'active',
      workCenterId: WORK_CENTER_ID,
    })
  })

  it('o filtro de centro oferece todos os centros (inclusive inativos) e vai ao endereço', async () => {
    resetNavigation(navigation, { query: 'pagina=3', path: '/recursos/maquinas' })
    const { user } = await render({
      machineGateway: createFakeMachineGateway({ list: okResult([machine()]) }),
    })
    await screen.findByRole('link', { name: 'Reta 1' })
    const select = await screen.findByLabelText('Centro de trabalho')
    await waitFor(() => expect(within(select).getAllByRole('option')).toHaveLength(3))
    expect(within(select).getByRole('option', { name: 'CORT · Corte (inativo)' })).toBeTruthy()
    await user.selectOptions(select, 'COST · Costura')
    expect(navigation.router.push).toHaveBeenCalledWith(
      `/recursos/maquinas?centro=${WORK_CENTER_ID}`,
      { scroll: false },
    )
  })

  it('trocar o estado mantém o centro e volta à página 1', async () => {
    resetNavigation(navigation, {
      query: `pagina=2&centro=${WORK_CENTER_ID}`,
      path: '/recursos/maquinas',
    })
    const { user } = await render({
      machineGateway: createFakeMachineGateway({ list: okResult([machine()]) }),
    })
    await screen.findByRole('link', { name: 'Reta 1' })
    await user.selectOptions(screen.getByLabelText('Estado'), 'Inativos')
    expect(navigation.router.push).toHaveBeenCalledWith(
      `/recursos/maquinas?estado=inativo&centro=${WORK_CENTER_ID}`,
      { scroll: false },
    )
  })

  it('pagina pelo endereço', async () => {
    const { user } = await render({
      machineGateway: createFakeMachineGateway({ list: paginate(machines(30)) }),
    })
    const nav = await screen.findByRole('navigation', { name: 'Paginação das máquinas' })
    await user.click(within(nav).getByRole('button', { name: /Próxima página/ }))
    expect(navigation.router.push).toHaveBeenCalledWith('/recursos/maquinas?pagina=2', {
      scroll: false,
    })
  })

  it.each(['pagina=0', 'estado=x', 'centro=nao-e-uuid'])(
    'corrige o parâmetro inválido (%s) sem consultar',
    async (query) => {
      resetNavigation(navigation, { query, path: '/recursos/maquinas' })
      const gw = createFakeMachineGateway()
      await render({ machineGateway: gw })
      await waitFor(() =>
        expect(navigation.router.replace).toHaveBeenCalledWith('/recursos/maquinas'),
      )
      expect(gw.calls.list).toHaveLength(0)
    },
  )
})

describe('MachineFormDialog — criação', () => {
  const open = async (options: Parameters<typeof renderResources>[1] = {}) => {
    const rendered = await render(options)
    await rendered.user.click((await screen.findAllByRole('button', { name: 'Nova máquina' }))[0])
    const dialog = await screen.findByRole('dialog', { name: 'Nova máquina' })
    return { ...rendered, dialog }
  }
  const submit = (dialog: HTMLElement) =>
    within(dialog).getByRole('button', { name: 'Criar máquina' })

  it('oferece só centros ativos', async () => {
    const { dialog } = await open()
    const select = within(dialog).getByLabelText(/^Centro de trabalho/)
    const labels = within(select)
      .getAllByRole('option')
      .map((option) => option.textContent)
    expect(labels).toEqual(['Escolha o centro', 'COST · Costura'])
  })

  it('valida os campos obrigatórios, sem enviar', async () => {
    const gw = createFakeMachineGateway()
    const { dialog, user } = await open({ machineGateway: gw })
    await user.click(submit(dialog))
    expect(await within(dialog).findByText('Informe o nome.')).toBeTruthy()
    expect(within(dialog).getByText('Informe o código.')).toBeTruthy()
    expect(within(dialog).getByText('Escolha o centro de trabalho.')).toBeTruthy()
    expect(within(dialog).getByLabelText(/^Nome/).getAttribute('aria-invalid')).toBe('true')
    expect(gw.calls.create).toHaveLength(0)
  })

  it('cria com o centro escolhido e leva à página da máquina', async () => {
    const gw = createFakeMachineGateway()
    const { dialog, user } = await open({ machineGateway: gw })
    await user.type(within(dialog).getByLabelText(/^Nome/), ' Reta 1 ')
    await user.type(within(dialog).getByLabelText(/^Código/), ' RT1 ')
    await user.selectOptions(within(dialog).getByLabelText(/^Centro de trabalho/), 'COST · Costura')
    await user.click(submit(dialog))
    await waitFor(() =>
      expect(navigation.router.push).toHaveBeenCalledWith(
        '/recursos/maquinas/99999999-9999-4999-8999-999999999999',
      ),
    )
    expect(gw.calls.create).toEqual([
      [{ name: 'Reta 1', code: 'RT1', workCenterId: WORK_CENTER_ID }],
    ])
  })

  it('código repetido aparece junto ao campo e mantém os dados', async () => {
    const gw = createFakeMachineGateway({ create: failResult('conflict', 'duplicate_code') })
    const { dialog, user } = await open({ machineGateway: gw })
    await user.type(within(dialog).getByLabelText(/^Nome/), 'Reta 1')
    await user.type(within(dialog).getByLabelText(/^Código/), 'rt1')
    await user.selectOptions(within(dialog).getByLabelText(/^Centro de trabalho/), 'COST · Costura')
    await user.click(submit(dialog))
    const message = await within(dialog).findByText('Já existe uma máquina com esse código.')
    const code = within(dialog).getByLabelText(/^Código/)
    expect(code.getAttribute('aria-describedby')).toBe(message.id)
    expect((code as HTMLInputElement).value).toBe('rt1')
    expect(navigation.router.push).not.toHaveBeenCalled()
  })

  it.each([
    ['inactive_reference', failResult('conflict', 'inactive_reference') as never],
    ['404 da referência', failResult('not_found') as never],
  ])('%s recarrega as opções e mantém os dados', async (_, failure) => {
    const centersGateway = centers()
    const gw = createFakeMachineGateway({ create: failure })
    const { dialog, user } = await open({ machineGateway: gw, workCenterGateway: centersGateway })
    await user.type(within(dialog).getByLabelText(/^Nome/), 'Reta 1')
    await user.type(within(dialog).getByLabelText(/^Código/), 'RT1')
    await user.selectOptions(within(dialog).getByLabelText(/^Centro de trabalho/), 'COST · Costura')
    const loads = centersGateway.calls.list.length
    await user.click(submit(dialog))
    await waitFor(() => expect(centersGateway.calls.list.length).toBeGreaterThan(loads))
    expect(
      within(dialog).getByText(/Esse centro de trabalho (está inativo|não está mais disponível)/),
    ).toBeTruthy()
    expect((within(dialog).getByLabelText(/^Nome/) as HTMLInputElement).value).toBe('Reta 1')
  })

  it('resultado incerto avisa, não repete e recarrega a lista', async () => {
    const gw = createFakeMachineGateway({ create: failResult('network') })
    const { dialog, user } = await open({ machineGateway: gw })
    await user.type(within(dialog).getByLabelText(/^Nome/), 'Reta 1')
    await user.type(within(dialog).getByLabelText(/^Código/), 'RT1')
    await user.selectOptions(within(dialog).getByLabelText(/^Centro de trabalho/), 'COST · Costura')
    const loads = gw.calls.list.length
    await user.click(submit(dialog))
    expect(
      await within(dialog).findByText(/Não foi possível confirmar se a alteração/),
    ).toBeTruthy()
    expect(gw.calls.create).toHaveLength(1)
    await waitFor(() => expect(gw.calls.list.length).toBeGreaterThan(loads))
  })

  it('formulário com alterações pede confirmação antes de descartar', async () => {
    const { dialog, user } = await open()
    await user.type(within(dialog).getByLabelText(/^Nome/), 'Reta')
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
  })
})
