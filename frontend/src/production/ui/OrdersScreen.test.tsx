// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import {
  createFakeProductionGateway,
  failResult,
  okResult,
  paginate,
} from '../application/testing/fakeProductionGateway'
import { orderSummaries, orderSummary, ORDER_ID } from '../application/testing/productionFixtures'
import { OrdersScreen } from './OrdersScreen'
import {
  MANAGE,
  READ,
  renderProduction,
  resetNavigation,
  type ProductionNavigation,
} from './testing/renderProduction'

const navigation = vi.hoisted((): ProductionNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/producao',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

describe('OrdersScreen', () => {
  it('mostra o título, a ajuda para criar pela variante e a tabela sem SKU', async () => {
    const productionGateway = createFakeProductionGateway({
      listOrders: okResult([
        orderSummary({ id: ORDER_ID, number: 7, status: 'planned', quantity: 10 }),
        orderSummary({
          id: '0a1b2c3d-0000-4000-8000-000000000009',
          number: 8,
          status: 'in_progress',
          dueDate: null,
          specificationVersionNumber: 2,
        }),
      ]),
    })
    await renderProduction(<OrdersScreen />, { productionGateway, permissions: READ })
    expect(screen.getByRole('heading', { name: 'Ordens de produção' })).toBeTruthy()
    expect(
      screen.getByText('Para criar uma ordem, abra a variante pela página do produto.'),
    ).toBeTruthy()
    const table = await screen.findByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Número', 'Estado', 'Quantidade', 'Prazo', 'Ficha', 'Criada em'])
    const link = within(table).getByRole('link', { name: 'Ordem 7' })
    expect(link.getAttribute('href')).toBe(`/producao/${ORDER_ID}`)
    expect(within(table).getByText('Planejada')).toBeTruthy()
    expect(within(table).getByText('Em produção')).toBeTruthy()
    expect(within(table).getByText('31/12/2026')).toBeTruthy()
    expect(within(table).getByText('Sem prazo')).toBeTruthy()
    expect(within(table).getByText('Versão 3')).toBeTruthy()
    expect(within(table).getByText('Versão 2')).toBeTruthy()
    expect(within(table).queryByText(/SKU/i)).toBeNull()
    expect(screen.queryByRole('button', { name: /Nova ordem/ })).toBeNull()
  })

  it('consulta a lista geral sem variante, com a primeira página', async () => {
    const productionGateway = createFakeProductionGateway()
    await renderProduction(<OrdersScreen />, { productionGateway, permissions: READ })
    await screen.findByText('Nenhuma ordem encontrada.')
    expect(productionGateway.calls.listOrders[0][0]).toEqual({
      status: null,
      variantId: null,
      dueFrom: null,
      dueTo: null,
      limit: 25,
      offset: 0,
    })
  })

  it('estado de carregamento, erro com "Tentar de novo" e vazio', async () => {
    const slow = deferred<ReturnType<typeof okResult>>()
    const productionGateway = createFakeProductionGateway({
      listOrders: () => slow.promise as never,
    })
    const { user } = await renderProduction(<OrdersScreen />, {
      productionGateway,
      permissions: READ,
    })
    expect(screen.getByText('Carregando ordens…')).toBeTruthy()
    productionGateway.respond('listOrders', failResult('network'))
    slow.resolve(failResult('network'))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toMatch(/carregar/)
    productionGateway.respond('listOrders', okResult([]))
    await user.click(screen.getByRole('button', { name: /Tentar de novo/ }))
    expect(await screen.findByText('Nenhuma ordem encontrada.')).toBeTruthy()
  })

  it('lê os filtros da URL e os envia à consulta', async () => {
    navigation.params = new URLSearchParams(
      'estado=planned&prazoDe=2026-12-01&prazoAte=2026-12-31&pagina=2',
    )
    const productionGateway = createFakeProductionGateway({
      listOrders: paginate(orderSummaries(60)),
    })
    await renderProduction(<OrdersScreen />, { productionGateway, permissions: READ })
    await screen.findByRole('table')
    expect(productionGateway.calls.listOrders[0][0]).toMatchObject({
      status: 'planned',
      dueFrom: '2026-12-01',
      dueTo: '2026-12-31',
      limit: 25,
      offset: 25,
    })
    expect((screen.getByLabelText('Estado') as HTMLSelectElement).value).toBe('planned')
    expect((screen.getByLabelText('Prazo de') as HTMLInputElement).value).toBe('2026-12-01')
    expect((screen.getByLabelText('Prazo até') as HTMLInputElement).value).toBe('2026-12-31')
  })

  it('estado desconhecido na URL é ignorado', async () => {
    navigation.params = new URLSearchParams('estado=qualquer')
    const productionGateway = createFakeProductionGateway()
    await renderProduction(<OrdersScreen />, { productionGateway, permissions: READ })
    await screen.findByText('Nenhuma ordem encontrada.')
    expect(productionGateway.calls.listOrders[0][0]).toMatchObject({ status: null })
  })

  it('alterar o estado leva o filtro à URL', async () => {
    const { user } = await renderProduction(<OrdersScreen />, { permissions: READ })
    await screen.findByText('Nenhuma ordem encontrada.')
    await user.selectOptions(screen.getByLabelText('Estado'), 'Pausada')
    expect(navigation.router.push).toHaveBeenCalledWith('/producao?estado=paused')
  })

  it('oferece todos os estados e "Todos"', async () => {
    await renderProduction(<OrdersScreen />, { permissions: READ })
    await screen.findByText('Nenhuma ordem encontrada.')
    expect(
      within(screen.getByLabelText('Estado'))
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual([
      'Todos',
      'Rascunho',
      'Planejada',
      'Liberada',
      'Em produção',
      'Pausada',
      'Concluída',
      'Encerrada',
      'Cancelada',
    ])
  })

  it('prazo invertido mostra o aviso e não consulta', async () => {
    navigation.params = new URLSearchParams('prazoDe=2026-12-31&prazoAte=2026-12-01')
    const productionGateway = createFakeProductionGateway()
    await renderProduction(<OrdersScreen />, { productionGateway, permissions: READ })
    expect(await screen.findByText('A data inicial deve ser anterior à final')).toBeTruthy()
    expect(productionGateway.calls.listOrders).toHaveLength(0)
  })

  it('paginação: próxima página leva à URL com pagina=2', async () => {
    const productionGateway = createFakeProductionGateway({
      listOrders: paginate(orderSummaries(30)),
    })
    const { user } = await renderProduction(<OrdersScreen />, {
      productionGateway,
      permissions: READ,
    })
    await screen.findByRole('table')
    expect(screen.getAllByRole('row')).toHaveLength(26)
    await user.click(screen.getByRole('button', { name: /Próxima página/ }))
    expect(navigation.router.push).toHaveBeenCalledWith('/producao?pagina=2')
  })

  it('sem production.read nada é exibido nem consultado', async () => {
    const productionGateway = createFakeProductionGateway()
    await renderProduction(<OrdersScreen />, {
      productionGateway,
      permissions: ['catalog.products.read'],
    })
    expect(await screen.findByText(/não tem permissão/)).toBeTruthy()
    for (const calls of Object.values(productionGateway.calls)) expect(calls).toHaveLength(0)
  })

  it('com production.manage continua sem criar pela lista geral', async () => {
    await renderProduction(<OrdersScreen />, { permissions: MANAGE })
    await screen.findByText('Nenhuma ordem encontrada.')
    expect(screen.queryByRole('button', { name: /Nova ordem/ })).toBeNull()
    await waitFor(() => expect(navigation.router.replace).not.toHaveBeenCalled())
  })
})

describe('OrdersScreen — relatório', () => {
  it('oferece o "Relatório de produção" no cabeçalho', async () => {
    await renderProduction(<OrdersScreen />, { permissions: READ })
    expect(screen.getByRole('link', { name: 'Relatório de produção' }).getAttribute('href')).toBe(
      '/producao/relatorio',
    )
  })
})
