// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeMaterialGateway,
  material,
  okResult as materialOk,
} from '../../materials/application/testing/fakeMaterialGateway'
import {
  createFakeValuationGateway,
  failResult,
  itemValuation,
  okResult,
  OTHER_MATERIAL_ID,
  TOTALS,
  uncostedItem,
  valuationList,
  valuedMaterials,
} from '../application/testing/fakeValuationGateway'
import type { ValuationList, ValuationListQuery } from '../domain/valuation'
import { StockValuationScreen } from './StockValuationScreen'
import {
  MATERIAL_ID,
  READ,
  renderValuation,
  resetNavigation,
  type ValuationNavigation,
} from './testing/renderValuation'

const navigation = vi.hoisted((): ValuationNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

const names = () =>
  createFakeMaterialGateway({
    list: materialOk([
      material({ id: MATERIAL_ID, name: 'Tecido algodão' }),
      material({ id: OTHER_MATERIAL_ID, name: 'Linha de costura', baseUnit: 'unit' }),
    ]),
  })

const WITH_NAMES = [...READ, 'materials.read']

/** Totais gerais para `limit=1` sem filtro; lista de materiais conforme `items`. */
function gatewayFor(
  items: ValuationList['items'],
  options: { listTotals?: ValuationList['totals'] } = {},
) {
  return createFakeValuationGateway({
    listValuation: (query: ValuationListQuery) =>
      okResult(
        query.limit === 1 && query.itemKind === undefined
          ? valuationList({ items: [], totals: TOTALS })
          : valuationList({
              items: items.slice(query.offset, query.offset + query.limit),
              totals: options.listTotals ?? {
                stockValue: '1.00',
                valuedItems: 1,
                uncostedItems: 0,
              },
            }),
      ),
  })
}

describe('StockValuationScreen — totais', () => {
  it('mostra os totais gerais da loja de GET /valuation?limit=1 sem filtro', async () => {
    const gw = gatewayFor([itemValuation()])
    await renderValuation(<StockValuationScreen />, { permissions: READ, valuationGateway: gw })
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Estoque valorizado' }),
    ).toBeTruthy()
    expect(await screen.findByText('Valor total em estoque: R$ 1.234,50')).toBeTruthy()
    expect(screen.getByText('3 itens valorizados')).toBeTruthy()
    expect(screen.getByText('2 itens sem custo')).toBeTruthy()
    const totals = gw.calls.listValuation.find(([query]) => query.limit === 1)![0]
    expect(totals).toEqual({ limit: 1, offset: 0 })
  })

  it('totais não vêm dos totais filtrados da lista de materiais', async () => {
    const gw = gatewayFor([itemValuation()], {
      listTotals: { stockValue: '9.99', valuedItems: 7, uncostedItems: 7 },
    })
    await renderValuation(<StockValuationScreen />, { permissions: READ, valuationGateway: gw })
    await screen.findByText('Valor total em estoque: R$ 1.234,50')
    expect(screen.queryByText(/9,99/)).toBeNull()
  })

  it('mostra a nota sobre variantes', async () => {
    await renderValuation(<StockValuationScreen />, { permissions: READ })
    expect(
      await screen.findByText(
        'O valor por variante está no estoque de cada variante e no resumo de custo do produto.',
      ),
    ).toBeTruthy()
  })

  it('falha dos totais não esconde a lista e permite nova tentativa', async () => {
    const gw = createFakeValuationGateway({
      listValuation: (query: ValuationListQuery) =>
        query.limit === 1 ? failResult('network') : okResult(valuationList()),
    })
    const { user } = await renderValuation(<StockValuationScreen />, {
      permissions: READ,
      valuationGateway: gw,
    })
    expect(await screen.findByText('Totais indisponíveis.')).toBeTruthy()
    expect(await screen.findByRole('table', { name: 'Materiais com estoque' })).toBeTruthy()
    gw.respond('listValuation', (query: ValuationListQuery) =>
      okResult(valuationList({ items: query.limit === 1 ? [] : [itemValuation()] })),
    )
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Valor total em estoque: R$ 1.234,50')).toBeTruthy()
  })
})

describe('StockValuationScreen — lista de materiais', () => {
  it('consulta só materiais, 25 por página, e mostra nome do índice, quantidade, valor e custo', async () => {
    const gw = createFakeValuationGateway({
      listValuation: okResult(
        valuationList({
          items: [
            itemValuation(),
            uncostedItem({ itemId: OTHER_MATERIAL_ID, quantity: '4', unit: 'unit' }),
          ],
        }),
      ),
    })
    await renderValuation(<StockValuationScreen />, {
      permissions: WITH_NAMES,
      valuationGateway: gw,
      materialGateway: names(),
    })
    const table = await screen.findByRole('table', { name: 'Materiais com estoque' })
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Material', 'Quantidade', 'Valor', 'Custo médio'])
    const link = await within(table).findByRole('link', { name: 'Tecido algodão' })
    expect(link.getAttribute('href')).toBe(`/materiais/${MATERIAL_ID}/estoque`)
    const [com, sem] = within(table).getAllByRole('row').slice(1)
    expect(within(com).getByText('12,5 m')).toBeTruthy()
    expect(within(com).getByText('R$ 31,25')).toBeTruthy()
    expect(within(com).getByText('R$ 2,500000 por m')).toBeTruthy()
    await within(sem).findByRole('link', { name: 'Linha de costura' })
    expect(within(sem).getByText('4 un')).toBeTruthy()
    expect(within(sem).getByText('Sem custo')).toBeTruthy()
    expect(within(sem).getByText('—')).toBeTruthy()
    const query = gw.calls.listValuation.find(([q]) => q.itemKind === 'material')![0]
    expect(query).toEqual({ itemKind: 'material', limit: 25, offset: 0 })
  })

  it('sem materials.read mostra o id abreviado, sem link e sem consultar materiais', async () => {
    const materialGateway = names()
    await renderValuation(<StockValuationScreen />, {
      permissions: READ,
      materialGateway,
    })
    const table = await screen.findByRole('table', { name: 'Materiais com estoque' })
    expect(within(table).getAllByText('11111111…').length).toBeGreaterThan(0)
    expect(within(table).queryByRole('link')).toBeNull()
    expect(materialGateway.calls.list).toHaveLength(0)
  })

  it('material fora do índice usa o id abreviado', async () => {
    await renderValuation(<StockValuationScreen />, {
      permissions: WITH_NAMES,
      materialGateway: createFakeMaterialGateway({ list: materialOk([]) }),
    })
    const table = await screen.findByRole('table', { name: 'Materiais com estoque' })
    await waitFor(() => expect(within(table).getAllByText('11111111…').length).toBeGreaterThan(0))
  })

  it('lista vazia', async () => {
    await renderValuation(<StockValuationScreen />, {
      permissions: READ,
      valuationGateway: gatewayFor([]),
    })
    expect(await screen.findByText('Nenhum material com estoque nesta seleção.')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('falha da lista com nova tentativa', async () => {
    const gw = createFakeValuationGateway({
      listValuation: (query: ValuationListQuery) =>
        query.limit === 1 ? okResult(valuationList({ items: [] })) : failResult('network'),
    })
    const { user } = await renderValuation(<StockValuationScreen />, {
      permissions: READ,
      valuationGateway: gw,
    })
    expect(await screen.findByText('Não foi possível carregar o estoque valorizado.')).toBeTruthy()
    gw.respond('listValuation', okResult(valuationList()))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('table', { name: 'Materiais com estoque' })).toBeTruthy()
  })

  it('não exibe a mensagem da API', async () => {
    const gw = createFakeValuationGateway({
      listValuation: () => ({ ok: false, error: { kind: 'unexpected', message: 'boom' } }) as never,
    })
    await renderValuation(<StockValuationScreen />, { permissions: READ, valuationGateway: gw })
    await screen.findByText('Não foi possível carregar o estoque valorizado.')
    expect(screen.queryByText('boom')).toBeNull()
  })
})

describe('StockValuationScreen — filtro e paginação', () => {
  it.each([
    ['com', true],
    ['sem', false],
  ])('?custo=%s consulta has_cost=%s', async (param, hasCost) => {
    resetNavigation(navigation, { query: `custo=${param}` })
    const gw = gatewayFor([itemValuation()])
    await renderValuation(<StockValuationScreen />, { permissions: READ, valuationGateway: gw })
    await screen.findByRole('table', { name: 'Materiais com estoque' })
    expect(gw.calls.listValuation.find(([q]) => q.itemKind === 'material')![0]).toEqual({
      itemKind: 'material',
      hasCost,
      limit: 25,
      offset: 0,
    })
    expect((screen.getByRole('combobox', { name: 'Custo' }) as HTMLSelectElement).value).toBe(param)
    // os totais gerais seguem sem filtro
    expect(gw.calls.listValuation.find(([q]) => q.limit === 1)![0]).toEqual({ limit: 1, offset: 0 })
  })

  it('trocar o filtro navega para a primeira página com ?custo=', async () => {
    resetNavigation(navigation, { query: 'pagina=2' })
    const { user } = await renderValuation(<StockValuationScreen />, {
      permissions: READ,
      valuationGateway: gatewayFor(valuedMaterials(30)),
    })
    await screen.findByRole('table', { name: 'Materiais com estoque' })
    const select = screen.getByRole('combobox', { name: 'Custo' })
    expect(
      within(select)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Todos', 'Com custo', 'Sem custo'])
    await user.selectOptions(select, 'sem')
    expect(navigation.router.push).toHaveBeenCalledWith('/custos/estoque?custo=sem', {
      scroll: false,
    })
    await user.selectOptions(select, '')
    expect(navigation.router.push).toHaveBeenLastCalledWith('/custos/estoque', { scroll: false })
  })

  it('valor inválido de ?custo ou ?pagina corrige o endereço sem consultar', async () => {
    resetNavigation(navigation, { query: 'custo=talvez' })
    const gw = gatewayFor([itemValuation()])
    await renderValuation(<StockValuationScreen />, { permissions: READ, valuationGateway: gw })
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/custos/estoque'))
    expect(gw.calls.listValuation.filter(([q]) => q.itemKind === 'material')).toHaveLength(0)
  })

  it('pagina de 25 em 25 pelo endereço', async () => {
    const all = valuedMaterials(30)
    const { user } = await renderValuation(<StockValuationScreen />, {
      permissions: READ,
      valuationGateway: gatewayFor(all),
    })
    const table = await screen.findByRole('table', { name: 'Materiais com estoque' })
    expect(within(table).getAllByRole('row')).toHaveLength(26)
    await user.click(screen.getByRole('button', { name: /Próxima página/ }))
    expect(navigation.router.push).toHaveBeenCalledWith('/custos/estoque?pagina=2', {
      scroll: false,
    })
  })

  it('?pagina=2 pede o deslocamento 25 e mantém o filtro nos links', async () => {
    resetNavigation(navigation, { query: 'custo=com&pagina=2' })
    const gw = gatewayFor(valuedMaterials(30))
    const { user } = await renderValuation(<StockValuationScreen />, {
      permissions: READ,
      valuationGateway: gw,
    })
    const table = await screen.findByRole('table', { name: 'Materiais com estoque' })
    expect(within(table).getAllByRole('row')).toHaveLength(6)
    expect(gw.calls.listValuation.find(([q]) => q.itemKind === 'material')![0]).toMatchObject({
      hasCost: true,
      offset: 25,
    })
    await user.click(screen.getByRole('button', { name: /Página anterior/ }))
    expect(navigation.router.push).toHaveBeenCalledWith('/custos/estoque?custo=com', {
      scroll: false,
    })
  })
})

describe('StockValuationScreen — permissões', () => {
  it.each([
    ['sem custo', ['inventory.stock.read']],
    ['sem leitura de estoque', ['inventory.costs.read']],
    ['sem nenhuma', []],
  ])('%s: acesso negado e nenhuma consulta de valorização', async (_name, permissions) => {
    const gw = createFakeValuationGateway()
    await renderValuation(<StockValuationScreen />, { permissions, valuationGateway: gw })
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(gw.calls.listValuation).toHaveLength(0)
  })
})
