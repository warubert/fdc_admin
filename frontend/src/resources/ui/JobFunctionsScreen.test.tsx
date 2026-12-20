// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeJobFunctionGateway,
  failResult,
  jobFunction,
  jobFunctions,
  JOB_FUNCTION_ID,
  okResult,
  paginate,
} from '../application/testing/fakeResourceGateways'
import type { JobFunction } from '../domain/resource'
import { JobFunctionsScreen } from './JobFunctionsScreen'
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
  pathname: '/recursos/funcoes',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { path: '/recursos/funcoes' }))
afterEach(cleanup)

const render = (options: Parameters<typeof renderResources>[1] = {}) =>
  renderResources(<JobFunctionsScreen />, options)

describe('JobFunctionsScreen — acesso e estados', () => {
  it('sem resources.read mostra acesso negado e não consulta', async () => {
    const gw = createFakeJobFunctionGateway()
    await render({ permissions: ['resources.employees.read'], jobFunctionGateway: gw })
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(gw.calls.list).toHaveLength(0)
  })

  it('mostra carregamento acessível e o título', async () => {
    const pending = deferred<Result<JobFunction[]>>()
    await render({
      jobFunctionGateway: createFakeJobFunctionGateway({ list: () => pending.promise }),
    })
    expect(screen.getByRole('heading', { name: 'Funções' })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('Carregando funções…')
  })

  it('vazio oferece "Nova função" só com resources.manage', async () => {
    await render()
    expect(await screen.findByText('Nenhuma função cadastrada.')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Nova função' }).length).toBeGreaterThan(0)
    cleanup()
    await render({ permissions: READ })
    expect(await screen.findByText('Nenhuma função cadastrada.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Nova função' })).toBeNull()
  })

  it('vazio com filtro oferece "Ver todos"', async () => {
    resetNavigation(navigation, { query: 'estado=inativo', path: '/recursos/funcoes' })
    await render()
    expect(await screen.findByText('Nenhuma função neste estado.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ver todos' }).getAttribute('href')).toBe(
      '/recursos/funcoes',
    )
  })

  it('mostra nome e estado, com ações só para quem gerencia', async () => {
    const gw = createFakeJobFunctionGateway({
      list: okResult([
        jobFunction(),
        jobFunction({ id: 'f2', name: 'Cortador', status: 'inactive' }),
      ]),
    })
    await render({ jobFunctionGateway: gw })
    const table = await screen.findByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Nome', 'Estado', 'Ações'])
    expect(within(table).getByText('Costureira')).toBeTruthy()
    expect(within(table).getByText('Inativo')).toBeTruthy()
    expect(within(table).getByRole('button', { name: 'Inativar função Costureira' })).toBeTruthy()
    expect(within(table).getByRole('button', { name: 'Reativar função Cortador' })).toBeTruthy()
    cleanup()
    await render({ permissions: READ, jobFunctionGateway: gw })
    const readOnly = await screen.findByRole('table')
    expect(within(readOnly).queryAllByRole('button')).toHaveLength(0)
    expect(within(readOnly).queryByRole('columnheader', { name: 'Ações' })).toBeNull()
  })

  it('falha mostra a mensagem e "Tentar novamente" consulta de novo', async () => {
    const gw = createFakeJobFunctionGateway({ list: failResult('unavailable') })
    const { user } = await render({ jobFunctionGateway: gw })
    expect(
      await screen.findByText('O serviço está indisponível. Tente novamente em instantes.'),
    ).toBeTruthy()
    gw.respond('list', okResult([jobFunction()]))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByText('Costureira')).toBeTruthy()
  })
})

describe('JobFunctionsScreen — filtro e paginação no endereço', () => {
  it('consulta com o filtro e a página do endereço', async () => {
    resetNavigation(navigation, { query: 'estado=ativo&pagina=2', path: '/recursos/funcoes' })
    const gw = createFakeJobFunctionGateway()
    await render({ jobFunctionGateway: gw })
    await waitFor(() => expect(gw.calls.list.length).toBe(1))
    expect(gw.calls.list[0][0]).toEqual({ limit: 25, offset: 25, status: 'active' })
  })

  it('trocar o filtro volta à página 1 e a paginação mantém o filtro', async () => {
    resetNavigation(navigation, { query: 'pagina=2', path: '/recursos/funcoes' })
    const { user } = await render({
      jobFunctionGateway: createFakeJobFunctionGateway({ list: paginate(jobFunctions(30)) }),
    })
    await screen.findByRole('table')
    await user.selectOptions(screen.getByLabelText('Estado'), 'Inativos')
    expect(navigation.router.push).toHaveBeenCalledWith('/recursos/funcoes?estado=inativo', {
      scroll: false,
    })
  })

  it('pagina pelo endereço', async () => {
    const { user } = await render({
      jobFunctionGateway: createFakeJobFunctionGateway({ list: paginate(jobFunctions(30)) }),
    })
    const nav = await screen.findByRole('navigation', { name: 'Paginação das funções' })
    await user.click(within(nav).getByRole('button', { name: /Próxima página/ }))
    expect(navigation.router.push).toHaveBeenCalledWith('/recursos/funcoes?pagina=2', {
      scroll: false,
    })
  })

  it.each(['pagina=0', 'estado=x'])('corrige o parâmetro inválido (%s)', async (query) => {
    resetNavigation(navigation, { query, path: '/recursos/funcoes' })
    const gw = createFakeJobFunctionGateway()
    await render({ jobFunctionGateway: gw })
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/recursos/funcoes'))
    expect(gw.calls.list).toHaveLength(0)
  })
})

describe('JobFunctionFormDialog', () => {
  const open = async (options: Parameters<typeof renderResources>[1] = {}) => {
    const rendered = await render(options)
    await screen.findByText('Nenhuma função cadastrada.')
    await rendered.user.click(screen.getAllByRole('button', { name: 'Nova função' })[0])
    const dialog = await screen.findByRole('dialog', { name: 'Nova função' })
    return { ...rendered, dialog }
  }

  it('valida o nome, sem enviar', async () => {
    const gw = createFakeJobFunctionGateway()
    const { dialog, user } = await open({ jobFunctionGateway: gw })
    await user.click(within(dialog).getByRole('button', { name: 'Criar função' }))
    expect(await within(dialog).findByText('Informe o nome.')).toBeTruthy()
    expect(within(dialog).getByLabelText(/^Nome/).getAttribute('aria-invalid')).toBe('true')
    await user.type(within(dialog).getByLabelText(/^Nome/), 'a'.repeat(101))
    await user.click(within(dialog).getByRole('button', { name: 'Criar função' }))
    expect(await within(dialog).findByText('Use no máximo 100 caracteres.')).toBeTruthy()
    expect(gw.calls.create).toHaveLength(0)
  })

  it('cria, fecha, recarrega a lista e anuncia o sucesso', async () => {
    const gw = createFakeJobFunctionGateway()
    const { dialog, user } = await open({ jobFunctionGateway: gw })
    await user.type(within(dialog).getByLabelText(/^Nome/), ' Costureira ')
    const loads = gw.calls.list.length
    await user.click(within(dialog).getByRole('button', { name: 'Criar função' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.create).toEqual([[{ name: 'Costureira' }]])
    expect(screen.getByRole('status').textContent).toBe('Função criada.')
    await waitFor(() => expect(gw.calls.list.length).toBeGreaterThan(loads))
  })

  it('nome repetido aparece junto ao campo e mantém o texto', async () => {
    const gw = createFakeJobFunctionGateway({ create: failResult('conflict', 'duplicate_name') })
    const { dialog, user } = await open({ jobFunctionGateway: gw })
    await user.type(within(dialog).getByLabelText(/^Nome/), 'costureira')
    await user.click(within(dialog).getByRole('button', { name: 'Criar função' }))
    const message = await within(dialog).findByText('Já existe uma função com esse nome.')
    const name = within(dialog).getByLabelText(/^Nome/) as HTMLInputElement
    expect(name.getAttribute('aria-describedby')).toBe(message.id)
    expect(name.value).toBe('costureira')
  })

  it('resultado incerto avisa, não repete e recarrega a lista', async () => {
    const gw = createFakeJobFunctionGateway({ create: failResult('network') })
    const { dialog, user } = await open({ jobFunctionGateway: gw })
    await user.type(within(dialog).getByLabelText(/^Nome/), 'Costureira')
    const loads = gw.calls.list.length
    await user.click(within(dialog).getByRole('button', { name: 'Criar função' }))
    expect(
      await within(dialog).findByText(/Não foi possível confirmar se a alteração/),
    ).toBeTruthy()
    expect(gw.calls.create).toHaveLength(1)
    await waitFor(() => expect(gw.calls.list.length).toBeGreaterThan(loads))
  })

  it('formulário com alterações pede confirmação antes de descartar', async () => {
    const { dialog, user } = await open()
    await user.type(within(dialog).getByLabelText(/^Nome/), 'Costureira')
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).toBeTruthy()
  })
})

describe('JobFunctionsScreen — editar e mudar o estado', () => {
  const listed = (patch: Partial<JobFunction> = {}) =>
    createFakeJobFunctionGateway({ list: okResult([jobFunction(patch)]) })

  it('renomeia pelo diálogo com o nome atual', async () => {
    const gw = listed()
    const { user } = await render({ jobFunctionGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Editar função Costureira' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar função' })
    const name = within(dialog).getByLabelText(/^Nome/) as HTMLInputElement
    expect(name.value).toBe('Costureira')
    await user.clear(name)
    await user.type(name, 'Overloquista')
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.update).toEqual([[JOB_FUNCTION_ID, { name: 'Overloquista' }]])
    expect(screen.getByRole('status').textContent).toBe('Função atualizada.')
  })

  it('404 ao editar informa a indisponibilidade e recarrega a lista', async () => {
    const gw = createFakeJobFunctionGateway({
      list: okResult([jobFunction()]),
      update: failResult('not_found'),
    })
    const { user } = await render({ jobFunctionGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Editar função Costureira' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar função' })
    const loads = gw.calls.list.length
    await user.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('status').textContent).toBe('Este recurso não está disponível.')
    expect(gw.calls.list.length).toBeGreaterThan(loads)
  })

  it('inativar pede confirmação, explica que colaboradores não mudam e anuncia o sucesso', async () => {
    const gw = listed()
    const { user } = await render({ jobFunctionGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Inativar função Costureira' }))
    const dialog = await screen.findByRole('dialog', { name: 'Inativar função?' })
    expect(within(dialog).getByText(/colaboradores que já a têm não mudam/)).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Inativar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(gw.calls.setStatus).toEqual([[JOB_FUNCTION_ID, 'inactive']])
    expect(screen.getByRole('status').textContent).toBe('Função inativada.')
  })

  it('reativar confirma e anuncia o sucesso', async () => {
    const gw = listed({ status: 'inactive' })
    const { user } = await render({ jobFunctionGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Reativar função Costureira' }))
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Reativar função?' })).getByRole('button', {
        name: 'Reativar',
      }),
    )
    await waitFor(() => expect(gw.calls.setStatus).toEqual([[JOB_FUNCTION_ID, 'active']]))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Função reativada.'))
  })

  it('404 na mudança de estado informa a indisponibilidade e recarrega a lista', async () => {
    const gw = createFakeJobFunctionGateway({
      list: okResult([jobFunction()]),
      setStatus: failResult('not_found'),
    })
    const { user } = await render({ jobFunctionGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Inativar função Costureira' }))
    const loads = gw.calls.list.length
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Inativar' }),
    )
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe('Este recurso não está disponível.'),
    )
    expect(gw.calls.list.length).toBeGreaterThan(loads)
  })

  it('resultado incerto na mudança de estado não repete e recarrega', async () => {
    const gw = createFakeJobFunctionGateway({
      list: okResult([jobFunction()]),
      setStatus: failResult('network'),
    })
    const { user } = await render({ jobFunctionGateway: gw })
    await user.click(await screen.findByRole('button', { name: 'Inativar função Costureira' }))
    const dialog = await screen.findByRole('dialog')
    const loads = gw.calls.list.length
    await user.click(within(dialog).getByRole('button', { name: 'Inativar' }))
    expect(
      await within(dialog).findByText(/Não foi possível confirmar se a alteração/),
    ).toBeTruthy()
    expect(gw.calls.setStatus).toHaveLength(1)
    expect(gw.calls.list.length).toBeGreaterThan(loads)
  })
})
