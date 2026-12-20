// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeEmployeeGateway,
  createFakeJobFunctionGateway,
  employee,
  EMPLOYEE_ID,
  employees,
  failResult,
  jobFunction,
  JOB_FUNCTION_ID,
  okResult,
  paginate,
} from '../application/testing/fakeResourceGateways'
import type { Employee } from '../domain/resource'
import { EmployeesScreen } from './EmployeesScreen'
import {
  renderResources,
  resetNavigation,
  type ResourcesNavigation,
} from './testing/renderResources'

const navigation = vi.hoisted((): ResourcesNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/recursos/colaboradores',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { path: '/recursos/colaboradores' }))
afterEach(cleanup)

const EMPLOYEES_READ_ONLY = ['resources.employees.read']
const EMPLOYEES_NO_FUNCTIONS = ['resources.employees.read', 'resources.employees.manage']
const OTHER_FUNCTION = '77777777-7777-4777-8777-777777777777'

const functions = () =>
  createFakeJobFunctionGateway({
    list: okResult([
      jobFunction(),
      jobFunction({ id: OTHER_FUNCTION, name: 'Cortador', status: 'inactive' }),
    ]),
  })

const render = (options: Parameters<typeof renderResources>[1] = {}) =>
  renderResources(<EmployeesScreen />, { jobFunctionGateway: functions(), ...options })

describe('EmployeesScreen — acesso e dados pessoais', () => {
  it('sem resources.employees.read mostra a permissão e não chama nenhum gateway', async () => {
    const employeeGateway = createFakeEmployeeGateway()
    const jobFunctionGateway = createFakeJobFunctionGateway()
    await render({
      permissions: ['resources.read', 'resources.manage'],
      employeeGateway,
      jobFunctionGateway,
    })
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    for (const calls of Object.values(employeeGateway.calls)) expect(calls).toHaveLength(0)
    expect(jobFunctionGateway.calls.list).toHaveLength(0)
  })

  it('mostra carregamento acessível e o título', async () => {
    const pending = deferred<Result<Employee[]>>()
    await render({ employeeGateway: createFakeEmployeeGateway({ list: () => pending.promise }) })
    expect(screen.getByRole('heading', { name: 'Colaboradores' })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('Carregando colaboradores…')
  })

  it('vazio oferece "Novo colaborador" só com employees.manage, função ativa e consulta de funções', async () => {
    await render()
    expect(await screen.findByText('Nenhum colaborador cadastrado.')).toBeTruthy()
    expect(
      (await screen.findAllByRole('button', { name: 'Novo colaborador' })).length,
    ).toBeGreaterThan(0)
    cleanup()
    await render({ permissions: EMPLOYEES_READ_ONLY })
    expect(await screen.findByText('Nenhum colaborador cadastrado.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Novo colaborador' })).toBeNull()
  })

  it('mostra nome, função, matrícula ("—" se ausente) e estado', async () => {
    await render({
      employeeGateway: createFakeEmployeeGateway({
        list: okResult([
          employee(),
          employee({ id: 'e2', name: 'João Lima', registrationCode: null, status: 'inactive' }),
        ]),
      }),
    })
    const table = await screen.findByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Nome', 'Função', 'Matrícula', 'Estado', 'Ações'])
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows[0].textContent).toContain('Maria Souza')
    expect(rows[0].textContent).toContain('Costureira')
    expect(rows[0].textContent).toContain('M-001')
    expect(rows[1].textContent).toContain('—')
    expect(rows[1].textContent).toContain('Inativo')
  })

  it('sem resources.employees.manage não há ações', async () => {
    await render({
      permissions: EMPLOYEES_READ_ONLY,
      employeeGateway: createFakeEmployeeGateway({ list: okResult([employee()]) }),
    })
    const table = await screen.findByRole('table')
    expect(within(table).queryAllByRole('button')).toHaveLength(0)
  })

  it('falha mostra a mensagem e "Tentar novamente" consulta de novo', async () => {
    const gw = createFakeEmployeeGateway({ list: failResult('unavailable') })
    const { user } = await render({ employeeGateway: gw })
    expect(
      await screen.findByText('O serviço está indisponível. Tente novamente em instantes.'),
    ).toBeTruthy()
    gw.respond('list', okResult([employee()]))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByText('Maria Souza')).toBeTruthy()
  })

  it('o endereço guarda página e estado, sem nome nem matrícula', async () => {
    resetNavigation(navigation, {
      query: 'estado=ativo&pagina=2',
      path: '/recursos/colaboradores',
    })
    const gw = createFakeEmployeeGateway({ list: paginate(employees(30)) })
    const { user } = await render({ employeeGateway: gw })
    await waitFor(() =>
      expect(gw.calls.list[0][0]).toEqual({ limit: 25, offset: 25, status: 'active' }),
    )
    await user.selectOptions(await screen.findByLabelText('Estado'), 'Inativos')
    expect(navigation.router.push).toHaveBeenCalledWith('/recursos/colaboradores?estado=inativo', {
      scroll: false,
    })
  })

  it.each(['pagina=0', 'estado=x'])('corrige o parâmetro inválido (%s)', async (query) => {
    resetNavigation(navigation, { query, path: '/recursos/colaboradores' })
    const gw = createFakeEmployeeGateway()
    await render({ employeeGateway: gw })
    await waitFor(() =>
      expect(navigation.router.replace).toHaveBeenCalledWith('/recursos/colaboradores'),
    )
    expect(gw.calls.list).toHaveLength(0)
  })

  it('pagina pelo endereço', async () => {
    const { user } = await render({
      employeeGateway: createFakeEmployeeGateway({ list: paginate(employees(30)) }),
    })
    const nav = await screen.findByRole('navigation', { name: 'Paginação dos colaboradores' })
    await user.click(within(nav).getByRole('button', { name: /Próxima página/ }))
    expect(navigation.router.push).toHaveBeenCalledWith('/recursos/colaboradores?pagina=2', {
      scroll: false,
    })
  })
})

describe('EmployeesScreen — funções para o formulário', () => {
  it('sem função ativa orienta e leva a "Funções"', async () => {
    await render({
      jobFunctionGateway: createFakeJobFunctionGateway({
        list: okResult([jobFunction({ status: 'inactive' })]),
      }),
    })
    expect(
      (await screen.findAllByText('Cadastre ou reative uma função antes de criar colaboradores.'))
        .length,
    ).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: 'Novo colaborador' })).toBeNull()
    expect(
      screen
        .getAllByRole('link', { name: 'Funções' })
        .some((link) => link.getAttribute('href') === '/recursos/funcoes'),
    ).toBe(true)
  })

  it('sem resources.read não consulta funções e avisa, sem ação de criar ou editar', async () => {
    const jobFunctionGateway = createFakeJobFunctionGateway()
    await render({
      permissions: EMPLOYEES_NO_FUNCTIONS,
      jobFunctionGateway,
      employeeGateway: createFakeEmployeeGateway({ list: okResult([employee()]) }),
    })
    expect(
      (
        await screen.findAllByText(
          'Você precisa de permissão para consultar funções para cadastrar colaboradores.',
        )
      ).length,
    ).toBeGreaterThan(0)
    expect(jobFunctionGateway.calls.list).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Novo colaborador' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Editar/ })).toBeNull()
  })
})

describe('EmployeeFormDialog — criação', () => {
  const open = async (options: Parameters<typeof renderResources>[1] = {}) => {
    const rendered = await render(options)
    await rendered.user.click(
      (await screen.findAllByRole('button', { name: 'Novo colaborador' }))[0],
    )
    const dialog = await screen.findByRole('dialog', { name: 'Novo colaborador' })
    return { ...rendered, dialog }
  }
  const fill = async (
    user: Awaited<ReturnType<typeof open>>['user'],
    dialog: HTMLElement,
    values: { name?: string; registration?: string; fn?: string },
  ) => {
    if (values.name) await user.type(within(dialog).getByLabelText(/^Nome/), values.name)
    if (values.registration) {
      await user.type(within(dialog).getByLabelText(/^Matrícula/), values.registration)
    }
    if (values.fn) await user.selectOptions(within(dialog).getByLabelText(/^Função/), values.fn)
  }
  const submit = (dialog: HTMLElement) =>
    within(dialog).getByRole('button', { name: 'Criar colaborador' })

  it('oferece só funções ativas', async () => {
    const { dialog } = await open()
    const labels = within(within(dialog).getByLabelText(/^Função/))
      .getAllByRole('option')
      .map((option) => option.textContent)
    expect(labels).toEqual(['Escolha a função', 'Costureira'])
  })

  it('valida nome e função; matrícula é opcional', async () => {
    const gw = createFakeEmployeeGateway()
    const { dialog, user } = await open({ employeeGateway: gw })
    await user.click(submit(dialog))
    expect(await within(dialog).findByText('Informe o nome.')).toBeTruthy()
    expect(within(dialog).getByText('Escolha a função.')).toBeTruthy()
    expect(within(dialog).queryByText(/matrícula é obrigatória/i)).toBeNull()
    expect(gw.calls.create).toHaveLength(0)
  })

  it('cria com matrícula vazia como nula e recarrega a lista', async () => {
    const gw = createFakeEmployeeGateway()
    const { dialog, user } = await open({ employeeGateway: gw })
    await fill(user, dialog, { name: ' Maria Souza ', fn: 'Costureira' })
    const loads = gw.calls.list.length
    await user.click(submit(dialog))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.create).toEqual([
      [{ name: 'Maria Souza', jobFunctionId: JOB_FUNCTION_ID, registrationCode: null }],
    ])
    expect(screen.getByRole('status').textContent).toBe('Colaborador criado.')
    await waitFor(() => expect(gw.calls.list.length).toBeGreaterThan(loads))
  })

  it('matrícula repetida aparece junto ao campo, sem repetir o valor na mensagem', async () => {
    const gw = createFakeEmployeeGateway({
      create: failResult('conflict', 'duplicate_registration_code'),
    })
    const { dialog, user } = await open({ employeeGateway: gw })
    await fill(user, dialog, { name: 'Maria Souza', registration: 'm-001', fn: 'Costureira' })
    await user.click(submit(dialog))
    const message = await within(dialog).findByText('Já existe um colaborador com essa matrícula.')
    const field = within(dialog).getByLabelText(/^Matrícula/) as HTMLInputElement
    expect(field.getAttribute('aria-describedby')).toBe(message.id)
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(field.value).toBe('m-001')
    expect(message.textContent).not.toContain('m-001')
  })

  it.each([
    ['inactive_reference', failResult('conflict', 'inactive_reference') as never],
    ['404 da referência', failResult('not_found') as never],
  ])('%s recarrega as funções e mantém os dados', async (_, failure) => {
    const jobFunctionGateway = functions()
    const gw = createFakeEmployeeGateway({ create: failure })
    const { dialog, user } = await open({ employeeGateway: gw, jobFunctionGateway })
    await fill(user, dialog, { name: 'Maria Souza', fn: 'Costureira' })
    const loads = jobFunctionGateway.calls.list.length
    await user.click(submit(dialog))
    await waitFor(() => expect(jobFunctionGateway.calls.list.length).toBeGreaterThan(loads))
    expect(
      within(dialog).getByText(/Essa função (está inativa|não está mais disponível)/),
    ).toBeTruthy()
    expect((within(dialog).getByLabelText(/^Nome/) as HTMLInputElement).value).toBe('Maria Souza')
  })

  it('resultado incerto avisa sem dados pessoais, não repete e recarrega a lista', async () => {
    const gw = createFakeEmployeeGateway({ create: failResult('network') })
    const { dialog, user } = await open({ employeeGateway: gw })
    await fill(user, dialog, { name: 'Maria Souza', registration: 'M-001', fn: 'Costureira' })
    const loads = gw.calls.list.length
    await user.click(submit(dialog))
    const alert = await within(dialog).findByText(/Não foi possível confirmar se a alteração/)
    expect(alert.textContent).not.toContain('Maria')
    expect(alert.textContent).not.toContain('M-001')
    expect(gw.calls.create).toHaveLength(1)
    await waitFor(() => expect(gw.calls.list.length).toBeGreaterThan(loads))
  })
})

describe('EmployeesScreen — editar e mudar o estado', () => {
  const listed = (patch: Partial<Employee> = {}) =>
    createFakeEmployeeGateway({ list: okResult([employee(patch)]) })

  it('edita mantendo a função atual, mesmo inativa, marcada "(inativo)"', async () => {
    const gw = listed({ jobFunctionId: OTHER_FUNCTION, jobFunctionName: 'Cortador' })
    const { user } = await render({ employeeGateway: gw })
    await user.click(await screen.findByRole('button', { name: /^Editar colaborador/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar colaborador' })
    expect(await within(dialog).findByRole('option', { name: 'Cortador (inativo)' })).toBeTruthy()
    const select = within(dialog).getByLabelText(/^Função/) as HTMLSelectElement
    await waitFor(() => expect(select.value).toBe(OTHER_FUNCTION))
  })

  it('envia a substituição completa e anuncia o sucesso', async () => {
    const gw = listed()
    const { user } = await render({ employeeGateway: gw })
    await user.click(await screen.findByRole('button', { name: /^Editar colaborador/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar colaborador' })
    const name = within(dialog).getByLabelText(/^Nome/)
    await user.clear(name)
    await user.type(name, 'Maria Lima')
    await user.clear(within(dialog).getByLabelText(/^Matrícula/))
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.update).toEqual([
      [EMPLOYEE_ID, { name: 'Maria Lima', jobFunctionId: JOB_FUNCTION_ID, registrationCode: null }],
    ])
    expect(screen.getByRole('status').textContent).toBe('Colaborador atualizado.')
  })

  it('404 ao editar reconsulta: se o colaborador sumiu, informa e recarrega a lista', async () => {
    const gw = createFakeEmployeeGateway({
      list: okResult([employee()]),
      update: failResult('not_found'),
    })
    const { user } = await render({ employeeGateway: gw })
    await user.click(await screen.findByRole('button', { name: /^Editar colaborador/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar colaborador' })
    gw.respond('get', failResult('not_found'))
    const loads = gw.calls.list.length
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.get).toHaveLength(1)
    expect(screen.getByRole('status').textContent).toBe('Este recurso não está disponível.')
    expect(gw.calls.list.length).toBeGreaterThan(loads)
  })

  it('404 ao editar com o colaborador existente trata como função indisponível', async () => {
    const gw = createFakeEmployeeGateway({
      list: okResult([employee()]),
      update: failResult('not_found'),
    })
    const { user } = await render({ employeeGateway: gw })
    await user.click(await screen.findByRole('button', { name: /^Editar colaborador/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar colaborador' })
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    expect(await within(dialog).findByText('Essa função não está mais disponível.')).toBeTruthy()
    expect(screen.getByRole('dialog', { name: 'Editar colaborador' })).toBeTruthy()
  })

  it('inativar pede confirmação, sem repetir o nome no texto de erro, e anuncia o sucesso', async () => {
    const gw = listed()
    const { user } = await render({ employeeGateway: gw })
    await user.click(await screen.findByRole('button', { name: /^Inativar colaborador/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Inativar colaborador?' })
    await user.click(within(dialog).getByRole('button', { name: 'Inativar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.setStatus).toEqual([[EMPLOYEE_ID, 'inactive']])
    expect(screen.getByRole('status').textContent).toBe('Colaborador inativado.')
  })

  it('reativar confirma e anuncia o sucesso', async () => {
    const gw = listed({ status: 'inactive' })
    const { user } = await render({ employeeGateway: gw })
    await user.click(await screen.findByRole('button', { name: /^Reativar colaborador/ }))
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Reativar colaborador?' })).getByRole(
        'button',
        { name: 'Reativar' },
      ),
    )
    await waitFor(() => expect(gw.calls.setStatus).toEqual([[EMPLOYEE_ID, 'active']]))
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe('Colaborador reativado.'),
    )
  })

  it('404 na mudança de estado informa a indisponibilidade e recarrega a lista', async () => {
    const gw = createFakeEmployeeGateway({
      list: okResult([employee()]),
      setStatus: failResult('not_found'),
    })
    const { user } = await render({ employeeGateway: gw })
    await user.click(await screen.findByRole('button', { name: /^Inativar colaborador/ }))
    const loads = gw.calls.list.length
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Inativar' }),
    )
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe('Este recurso não está disponível.'),
    )
    expect(gw.calls.list.length).toBeGreaterThan(loads)
  })
})
