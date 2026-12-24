// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeMaterialGateway } from '../../materials/application/testing/fakeMaterialGateway'
import {
  createFakeValuationGateway,
  failResult,
  itemValuation,
  okResult,
  OTHER_MATERIAL_ID,
  PRODUCT_ID,
  TOTALS,
  uncostedItem,
  valuationList,
  valuedMaterials,
  VARIANT_ID,
  variantValuation,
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

/** Com leitura de produtos e de materiais: os nomes viram links para o estoque do item. */
const WITH_LINKS = [...READ, 'catalog.products.read', 'materials.read']

/** Totais gerais para `limit=1` sem filtro; lista de materiais conforme `items`. */
function gatewayFor(
  items: ValuationList['items'],
  options: { listTotals?: ValuationList['totals'] } = {},
) {
  return createFakeValuationGateway({
    listValuation: (query: ValuationListQuery) =>
      okResult(
        query.limit === 1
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

  it('totais não vêm dos totais filtrados da lista', async () => {
    const gw = gatewayFor([itemValuation()], {
      listTotals: { stockValue: '9.99', valuedItems: 7, uncostedItems: 7 },
    })
    await renderValuation(<StockValuationScreen />, { permissions: READ, valuationGateway: gw })
    await screen.findByText('Valor total em estoque: R$ 1.234,50')
    expect(screen.queryByText(/9,99/)).toBeNull()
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
    expect(await screen.findByRole('table', { name: 'Itens com estoque' })).toBeTruthy()
    gw.respond('listValuation', (query: ValuationListQuery) =>
      okResult(valuationList({ items: query.limit === 1 ? [] : [itemValuation()] })),
    )
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Valor total em estoque: R$ 1.234,50')).toBeTruthy()
  })
})

describe('StockValuationScreen — lista de itens', () => {
  it('lista variantes e materiais, 25 por página, com produto, SKU e material da resposta', async () => {
    const gw = createFakeValuationGateway({
      listValuation: okResult(
        valuationList({
          items: [
            variantValuation(),
            itemValuation(),
            uncostedItem({
              itemId: OTHER_MATERIAL_ID,
              material: { name: 'Linha de costura', baseUnit: 'unit' },
              quantity: '4',
              unit: 'unit',
            }),
          ],
        }),
      ),
    })
    const materialGateway = createFakeMaterialGateway()
    await renderValuation(<StockValuationScreen />, {
      permissions: WITH_LINKS,
      valuationGateway: gw,
      materialGateway,
    })
    const table = await screen.findByRole('table', { name: 'Itens com estoque' })
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Item', 'Tipo', 'Quantidade', 'Valor', 'Custo médio'])
    const [variante, com, sem] = within(table).getAllByRole('row').slice(1)

    const variantLink = within(variante).getByRole('link', { name: /Camiseta básica/ })
    expect(variantLink.textContent).toBe('Camiseta básicaCAM-P-AZUL')
    expect(variantLink.getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/estoque`,
    )
    expect(within(variante).getByText('Variante')).toBeTruthy()
    expect(within(variante).getByText('8 un.')).toBeTruthy()
    expect(within(variante).getByText('R$ 120,00')).toBeTruthy()

    const materialLink = within(com).getByRole('link', { name: 'Tecido algodão' })
    expect(materialLink.getAttribute('href')).toBe(`/materiais/${MATERIAL_ID}/estoque`)
    expect(within(com).getByText('Material')).toBeTruthy()
    expect(within(com).getByText('12,5 m')).toBeTruthy()
    expect(within(com).getByText('R$ 31,25')).toBeTruthy()
    expect(within(com).getByText('R$ 2,500000 por m')).toBeTruthy()

    expect(within(sem).getByRole('link', { name: 'Linha de costura' })).toBeTruthy()
    expect(within(sem).getByText('4 un')).toBeTruthy()
    expect(within(sem).getByText('Sem custo')).toBeTruthy()
    expect(within(sem).getByText('—')).toBeTruthy()

    const query = gw.calls.listValuation.find(([q]) => q.limit === 25)![0]
    expect(query).toEqual({ limit: 25, offset: 0 })
    // Os nomes vêm da própria resposta (ADR-025): nenhuma consulta extra ao cadastro.
    expect(materialGateway.calls.list).toHaveLength(0)
  })

  it('sem leitura de produtos e de materiais mostra os nomes sem link', async () => {
    await renderValuation(<StockValuationScreen />, {
      permissions: READ,
      valuationGateway: createFakeValuationGateway({
        listValuation: okResult(valuationList({ items: [variantValuation(), itemValuation()] })),
      }),
    })
    const table = await screen.findByRole('table', { name: 'Itens com estoque' })
    expect(within(table).getByText('Camiseta básica')).toBeTruthy()
    expect(within(table).getByText('CAM-P-AZUL')).toBeTruthy()
    expect(within(table).getByText('Tecido algodão')).toBeTruthy()
    expect(within(table).queryByRole('link')).toBeNull()
  })

  it('lista vazia', async () => {
    await renderValuation(<StockValuationScreen />, {
      permissions: READ,
      valuationGateway: gatewayFor([]),
    })
    expect(await screen.findByText('Nenhum item com estoque nesta seleção.')).toBeTruthy()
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
    expect(await screen.findByRole('table', { name: 'Itens com estoque' })).toBeTruthy()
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

describe('StockValuationScreen — filtros e paginação', () => {
  it.each([
    ['com', true],
    ['sem', false],
  ])('?custo=%s consulta has_cost=%s', async (param, hasCost) => {
    resetNavigation(navigation, { query: `custo=${param}` })
    const gw = gatewayFor([itemValuation()])
    await renderValuation(<StockValuationScreen />, { permissions: READ, valuationGateway: gw })
    await screen.findByRole('table', { name: 'Itens com estoque' })
    expect(gw.calls.listValuation.find(([q]) => q.limit === 25)![0]).toEqual({
      hasCost,
      limit: 25,
      offset: 0,
    })
    expect((screen.getByRole('combobox', { name: 'Custo' }) as HTMLSelectElement).value).toBe(param)
    // os totais gerais seguem sem filtro
    expect(gw.calls.listValuation.find(([q]) => q.limit === 1)![0]).toEqual({ limit: 1, offset: 0 })
  })

  it.each([
    ['variantes', 'variant'],
    ['materiais', 'material'],
  ])('?tipo=%s consulta item_kind=%s', async (param, itemKind) => {
    resetNavigation(navigation, { query: `tipo=${param}&custo=com` })
    const gw = gatewayFor([itemValuation()])
    await renderValuation(<StockValuationScreen />, { permissions: READ, valuationGateway: gw })
    await screen.findByRole('table', { name: 'Itens com estoque' })
    expect(gw.calls.listValuation.find(([q]) => q.limit === 25)![0]).toEqual({
      itemKind,
      hasCost: true,
      limit: 25,
      offset: 0,
    })
    expect((screen.getByRole('combobox', { name: 'Tipo' }) as HTMLSelectElement).value).toBe(param)
  })

  it('trocar os filtros navega para a primeira página mantendo o outro filtro', async () => {
    resetNavigation(navigation, { query: 'custo=sem&pagina=2' })
    const { user } = await renderValuation(<StockValuationScreen />, {
      permissions: READ,
      valuationGateway: gatewayFor(valuedMaterials(30)),
    })
    await screen.findByRole('table', { name: 'Itens com estoque' })
    const kind = screen.getByRole('combobox', { name: 'Tipo' })
    expect(
      within(kind)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Todos', 'Variantes', 'Materiais'])
    await user.selectOptions(kind, 'materiais')
    expect(navigation.router.push).toHaveBeenLastCalledWith(
      '/custos/estoque?tipo=materiais&custo=sem',
      { scroll: false },
    )
    const cost = screen.getByRole('combobox', { name: 'Custo' })
    expect(
      within(cost)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Todos', 'Com custo', 'Sem custo'])
    await user.selectOptions(cost, '')
    expect(navigation.router.push).toHaveBeenLastCalledWith('/custos/estoque', { scroll: false })
  })

  it.each(['custo=talvez', 'tipo=produtos'])(
    'valor inválido (%s) corrige o endereço sem consultar',
    async (query) => {
      resetNavigation(navigation, { query })
      const gw = gatewayFor([itemValuation()])
      await renderValuation(<StockValuationScreen />, { permissions: READ, valuationGateway: gw })
      await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/custos/estoque'))
      expect(gw.calls.listValuation.filter(([q]) => q.limit === 25)).toHaveLength(0)
    },
  )

  it('pagina de 25 em 25 pelo endereço', async () => {
    const all = valuedMaterials(30)
    const { user } = await renderValuation(<StockValuationScreen />, {
      permissions: READ,
      valuationGateway: gatewayFor(all),
    })
    const table = await screen.findByRole('table', { name: 'Itens com estoque' })
    expect(within(table).getAllByRole('row')).toHaveLength(26)
    await user.click(screen.getByRole('button', { name: /Próxima página/ }))
    expect(navigation.router.push).toHaveBeenCalledWith('/custos/estoque?pagina=2', {
      scroll: false,
    })
  })

  it('?pagina=2 pede o deslocamento 25 e mantém os filtros nos links', async () => {
    resetNavigation(navigation, { query: 'tipo=materiais&custo=com&pagina=2' })
    const gw = gatewayFor(valuedMaterials(30))
    const { user } = await renderValuation(<StockValuationScreen />, {
      permissions: READ,
      valuationGateway: gw,
    })
    const table = await screen.findByRole('table', { name: 'Itens com estoque' })
    expect(within(table).getAllByRole('row')).toHaveLength(6)
    expect(gw.calls.listValuation.find(([q]) => q.limit === 25)![0]).toMatchObject({
      itemKind: 'material',
      hasCost: true,
      offset: 25,
    })
    await user.click(screen.getByRole('button', { name: /Página anterior/ }))
    expect(navigation.router.push).toHaveBeenCalledWith(
      '/custos/estoque?tipo=materiais&custo=com',
      { scroll: false },
    )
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
