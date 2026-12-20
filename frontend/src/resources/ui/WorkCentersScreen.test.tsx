// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeWorkCenterGateway,
  failResult,
  okResult,
  paginate,
  workCenter,
  workCenters,
  WORK_CENTER_ID,
} from '../application/testing/fakeResourceGateways'
import type { WorkCenter } from '../domain/resource'
import { WorkCentersScreen } from './WorkCentersScreen'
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
  pathname: '/recursos/centros',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { path: '/recursos/centros' }))
afterEach(cleanup)

const render = (options: Parameters<typeof renderResources>[1] = {}) =>
  renderResources(<WorkCentersScreen />, options)

describe('WorkCentersScreen — acesso e estados', () => {
  it('sem resources.read mostra acesso negado e não consulta', async () => {
    const gw = createFakeWorkCenterGateway()
    await render({ permissions: ['resources.employees.read'], workCenterGateway: gw })
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(gw.calls.list).toHaveLength(0)
  })

  it('mostra carregamento acessível e o título', async () => {
    const pending = deferred<Result<WorkCenter[]>>()
    await render({
      workCenterGateway: createFakeWorkCenterGateway({ list: () => pending.promise }),
    })
    expect(screen.getByRole('heading', { name: 'Centros de trabalho' })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('Carregando centros de trabalho…')
  })

  it('vazio sem filtro oferece "Novo centro de trabalho" só com resources.manage', async () => {
    await render()
    expect(await screen.findByText('Nenhum centro de trabalho cadastrado.')).toBeTruthy()
    expect(
      screen.getAllByRole('button', { name: 'Novo centro de trabalho' }).length,
    ).toBeGreaterThan(0)
    cleanup()
    await render({ permissions: READ })
    expect(await screen.findByText('Nenhum centro de trabalho cadastrado.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Novo centro de trabalho' })).toBeNull()
  })

  it('vazio com filtro oferece "Ver todos"', async () => {
    resetNavigation(navigation, { query: 'estado=inativo', path: '/recursos/centros' })
    await render()
    expect(await screen.findByText('Nenhum centro de trabalho neste estado.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ver todos' }).getAttribute('href')).toBe(
      '/recursos/centros',
    )
  })

  it('mostra nome com link para a página, código e estado', async () => {
    await render({
      workCenterGateway: createFakeWorkCenterGateway({
        list: okResult([workCenter({ status: 'inactive' })]),
      }),
    })
    const link = await screen.findByRole('link', { name: 'Costura' })
    expect(link.getAttribute('href')).toBe(`/recursos/centros/${WORK_CENTER_ID}`)
    const table = screen.getByRole('table')
    expect(within(table).getByText('COST')).toBeTruthy()
    expect(within(table).getByText('Inativo')).toBeTruthy()
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Nome', 'Código', 'Estado'])
  })

  it('falha mostra a mensagem e "Tentar novamente" consulta de novo', async () => {
    const gw = createFakeWorkCenterGateway({ list: failResult('unavailable') })
    const { user } = await render({ workCenterGateway: gw })
    expect(
      await screen.findByText('O serviço está indisponível. Tente novamente em instantes.'),
    ).toBeTruthy()
    gw.respond('list', okResult([workCenter()]))
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('link', { name: 'Costura' })).toBeTruthy()
  })
})

describe('WorkCentersScreen — filtro e paginação no endereço', () => {
  it('consulta com o filtro e a página do endereço', async () => {
    resetNavigation(navigation, { query: 'estado=ativo&pagina=2', path: '/recursos/centros' })
    const gw = createFakeWorkCenterGateway()
    await render({ workCenterGateway: gw })
    await waitFor(() => expect(gw.calls.list.length).toBe(1))
    expect(gw.calls.list[0][0]).toEqual({ limit: 25, offset: 25, status: 'active' })
  })

  it('trocar o filtro volta à página 1', async () => {
    resetNavigation(navigation, { query: 'pagina=3', path: '/recursos/centros' })
    const { user } = await render({
      workCenterGateway: createFakeWorkCenterGateway({ list: okResult([workCenter()]) }),
    })
    await screen.findByRole('link', { name: 'Costura' })
    await user.selectOptions(screen.getByLabelText('Estado'), 'Inativos')
    expect(navigation.router.push).toHaveBeenCalledWith('/recursos/centros?estado=inativo', {
      scroll: false,
    })
  })

  it('pagina pelo endereço mantendo o filtro', async () => {
    resetNavigation(navigation, { query: 'estado=ativo', path: '/recursos/centros' })
    const { user } = await render({
      workCenterGateway: createFakeWorkCenterGateway({ list: paginate(workCenters(30)) }),
    })
    const nav = await screen.findByRole('navigation', { name: 'Paginação dos centros de trabalho' })
    await user.click(within(nav).getByRole('button', { name: /Próxima página/ }))
    expect(navigation.router.push).toHaveBeenCalledWith('/recursos/centros?pagina=2&estado=ativo', {
      scroll: false,
    })
  })

  it.each(['pagina=0', 'estado=x', 'pagina=a&estado=ativo'])(
    'corrige o parâmetro inválido (%s)',
    async (query) => {
      resetNavigation(navigation, { query, path: '/recursos/centros' })
      const gw = createFakeWorkCenterGateway()
      await render({ workCenterGateway: gw })
      await waitFor(() =>
        expect(navigation.router.replace).toHaveBeenCalledWith('/recursos/centros'),
      )
      expect(gw.calls.list).toHaveLength(0)
    },
  )
})

describe('WorkCenterFormDialog — criação', () => {
  const open = async (options: Parameters<typeof renderResources>[1] = {}) => {
    const rendered = await render(options)
    await screen.findByText('Nenhum centro de trabalho cadastrado.')
    await rendered.user.click(screen.getAllByRole('button', { name: 'Novo centro de trabalho' })[0])
    const dialog = await screen.findByRole('dialog', { name: 'Novo centro de trabalho' })
    return { ...rendered, dialog }
  }
  const fill = async (
    user: Awaited<ReturnType<typeof open>>['user'],
    dialog: HTMLElement,
    values: { name?: string; code?: string; description?: string },
  ) => {
    if (values.name !== undefined)
      await user.type(within(dialog).getByLabelText(/^Nome/), values.name)
    if (values.code !== undefined)
      await user.type(within(dialog).getByLabelText(/^Código/), values.code)
    if (values.description !== undefined) {
      await user.type(within(dialog).getByLabelText(/^Descrição/), values.description)
    }
  }
  const submit = (dialog: HTMLElement) =>
    within(dialog).getByRole('button', { name: 'Criar centro de trabalho' })

  it('valida os campos obrigatórios e os limites, sem enviar', async () => {
    const gw = createFakeWorkCenterGateway()
    const { dialog, user } = await open({ workCenterGateway: gw })
    await user.click(submit(dialog))
    expect(await within(dialog).findByText('Informe o nome.')).toBeTruthy()
    expect(within(dialog).getByText('Informe o código.')).toBeTruthy()
    const name = within(dialog).getByLabelText(/^Nome/)
    expect(name.getAttribute('aria-invalid')).toBe('true')
    expect(name.getAttribute('aria-describedby')).toBeTruthy()
    await fill(user, dialog, { name: 'a'.repeat(101), code: 'c'.repeat(31) })
    await user.click(submit(dialog))
    expect(await within(dialog).findByText('Use no máximo 100 caracteres.')).toBeTruthy()
    expect(within(dialog).getByText('Use no máximo 30 caracteres.')).toBeTruthy()
    expect(gw.calls.create).toHaveLength(0)
  })

  it('cria com textos sem espaços nas pontas e leva à página do centro', async () => {
    const gw = createFakeWorkCenterGateway()
    const { dialog, user } = await open({ workCenterGateway: gw })
    await fill(user, dialog, { name: ' Costura ', code: ' COST ' })
    await user.click(submit(dialog))
    await waitFor(() =>
      expect(navigation.router.push).toHaveBeenCalledWith(
        '/recursos/centros/99999999-9999-4999-8999-999999999999',
      ),
    )
    expect(gw.calls.create).toEqual([[{ name: 'Costura', code: 'COST', description: null }]])
  })

  it('código repetido aparece junto ao campo e mantém os dados', async () => {
    const gw = createFakeWorkCenterGateway({ create: failResult('conflict', 'duplicate_code') })
    const { dialog, user } = await open({ workCenterGateway: gw })
    await fill(user, dialog, { name: 'Costura', code: 'cost', description: 'Linha' })
    await user.click(submit(dialog))
    const message = await within(dialog).findByText(
      'Já existe um centro de trabalho com esse código.',
    )
    const code = within(dialog).getByLabelText(/^Código/)
    expect(code.getAttribute('aria-invalid')).toBe('true')
    expect(code.getAttribute('aria-describedby')).toBe(message.id)
    expect((code as HTMLInputElement).value).toBe('cost')
    expect((within(dialog).getByLabelText(/^Descrição/) as HTMLTextAreaElement).value).toBe('Linha')
    expect(navigation.router.push).not.toHaveBeenCalled()
  })

  it('resultado incerto avisa, não repete e recarrega a lista', async () => {
    const gw = createFakeWorkCenterGateway({ create: failResult('network') })
    const { dialog, user } = await open({ workCenterGateway: gw })
    await fill(user, dialog, { name: 'Costura', code: 'COST' })
    const loads = gw.calls.list.length
    await user.click(submit(dialog))
    expect(
      await within(dialog).findByText(
        'Não foi possível confirmar se a alteração foi salva. Recarregue para conferir antes de tentar de novo.',
      ),
    ).toBeTruthy()
    expect(gw.calls.create).toHaveLength(1)
    await waitFor(() => expect(gw.calls.list.length).toBeGreaterThan(loads))
  })

  it('envia uma única vez com o formulário ocupado', async () => {
    const pending = deferred<Result<WorkCenter>>()
    const gw = createFakeWorkCenterGateway({ create: () => pending.promise })
    const { dialog, user } = await open({ workCenterGateway: gw })
    await fill(user, dialog, { name: 'Costura', code: 'COST' })
    await user.click(submit(dialog))
    await user.click(submit(dialog))
    expect(gw.calls.create).toHaveLength(1)
    expect(dialog.querySelector('form')?.getAttribute('aria-busy')).toBe('true')
    pending.resolve(okResult(workCenter()))
    await waitFor(() => expect(navigation.router.push).toHaveBeenCalled())
  })

  it('formulário com alterações pede confirmação antes de descartar', async () => {
    const { dialog, user } = await open()
    await fill(user, dialog, { name: 'Costura' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    const confirm = await screen.findByRole('dialog', { name: 'Descartar alterações?' })
    await user.click(within(confirm).getByRole('button', { name: 'Continuar editando' }))
    expect(screen.getByRole('dialog', { name: 'Novo centro de trabalho' })).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Descartar alterações?' })).getByRole(
        'button',
        {
          name: 'Descartar alterações',
        },
      ),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('sem alterações fecha direto', async () => {
    const { dialog, user } = await open()
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})
