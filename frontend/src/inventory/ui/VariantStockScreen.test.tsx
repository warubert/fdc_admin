// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import {
  createFakeProductGateway,
  failResult,
  okResult,
  PRODUCT_ID,
  product,
} from '../../catalog/application/testing/fakeProductGateway'
import { createFakeVariantGateway } from '../../catalog/application/testing/fakeVariantGateway'
import {
  READ,
  resetNavigation,
  type ProductsNavigation,
} from '../../catalog/ui/testing/renderProducts'
import { createFakeStockGateway, stockMovement } from '../application/testing/fakeStockGateway'
import {
  renderStockScreen,
  SKU,
  stockVariant,
  STOCK_READ,
  VARIANT_ID,
} from './testing/renderStockScreen'

const navigation = vi.hoisted((): ProductsNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/produtos',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID, varianteId: VARIANT_ID }))
afterEach(cleanup)

const UNAVAILABLE = 'Esta variante não está disponível.'

const stockGateway = () =>
  createFakeStockGateway({
    getBalance: (variantId) => okResult({ variantId, quantity: 12 }),
    listMovements: okResult([
      stockMovement({ id: 'm1', variantId: VARIANT_ID, delta: 10, balanceAfter: 10 }),
      stockMovement({
        id: 'm2',
        variantId: VARIANT_ID,
        type: 'inbound',
        delta: 2,
        reason: 'inventory_count',
        balanceAfter: 12,
      }),
    ]),
  })

describe('VariantStockScreen', () => {
  it('mostra o cabeçalho, o saldo e a primeira página do histórico', async () => {
    const gateway = stockGateway()
    await renderStockScreen({ stockGateway: gateway })
    expect(await screen.findByRole('heading', { level: 1, name: SKU })).toBeTruthy()
    expect(screen.getByText('Camiseta básica', { exact: false })).toBeTruthy()
    expect(screen.getByText('Tamanho: M · Cor: Azul', { exact: false })).toBeTruthy()
    expect(screen.getByText('Ativa')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar ao produto' }).getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}`,
    )
    await screen.findByText('Saldo atual')
    await waitFor(() =>
      expect(
        within(screen.getByText('Saldo atual').parentElement!).getByText('12 un.'),
      ).toBeTruthy(),
    )
    await screen.findByText('Contagem de inventário')
    expect(screen.getAllByRole('row')).toHaveLength(3)
    expect(gateway.calls.getBalance.map((call) => call.variantId)).toEqual([VARIANT_ID])
    expect(gateway.calls.listMovements.map((call) => call.page)).toEqual([{ limit: 25, offset: 0 }])
  })

  it('variante arquivada aparece como "Arquivada"', async () => {
    await renderStockScreen({
      stockGateway: stockGateway(),
      variantGateway: createFakeVariantGateway({
        list: okResult([stockVariant({ status: 'archived' })]),
      }),
    })
    expect(await screen.findByText('Arquivada')).toBeTruthy()
  })

  it('não consulta o estoque antes de localizar a variante', async () => {
    const pending =
      deferred<Awaited<ReturnType<ReturnType<typeof createFakeVariantGateway>['list']>>>()
    const gateway = stockGateway()
    await renderStockScreen({
      stockGateway: gateway,
      variantGateway: createFakeVariantGateway({ list: () => pending.promise }),
    })
    expect((await screen.findByRole('status')).textContent).toBe('Carregando…')
    expect(gateway.calls.getBalance).toHaveLength(0)
    expect(gateway.calls.listMovements).toHaveLength(0)
    pending.resolve(okResult([stockVariant()]))
    await screen.findByRole('heading', { level: 1, name: SKU })
    await waitFor(() => expect(gateway.calls.getBalance).toHaveLength(1))
  })

  it('"Mais antigos" pede o deslocamento 25 e "Mais recentes" volta', async () => {
    const full = Array.from({ length: 25 }, (_, index) =>
      stockMovement({ id: `m${index}`, variantId: VARIANT_ID }),
    )
    const gateway = createFakeStockGateway({
      getBalance: okResult({ variantId: VARIANT_ID, quantity: 3 }),
      listMovements: (_id, { offset }) => okResult(offset === 0 ? full : []),
    })
    const { user } = await renderStockScreen({ stockGateway: gateway })
    await user.click(await screen.findByRole('button', { name: 'Mais antigos' }))
    await screen.findByText('Não há movimentos mais antigos.')
    expect(gateway.calls.listMovements.map((call) => call.page.offset)).toEqual([0, 25])
    await user.click(screen.getByRole('button', { name: 'Mais recentes' }))
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(26))
  })

  it('falha do saldo mostra o aviso e "Tentar de novo" refaz só o saldo', async () => {
    const gateway = createFakeStockGateway({ getBalance: failResult('network') })
    const { user } = await renderStockScreen({ stockGateway: gateway })
    await screen.findByText('Estoque indisponível.')
    gateway.respond('getBalance', okResult({ variantId: VARIANT_ID, quantity: 4 }))
    const listCalls = gateway.calls.listMovements.length
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    await screen.findByText('4 un.')
    expect(gateway.calls.listMovements).toHaveLength(listCalls)
  })

  it('falha do histórico mostra o aviso e tenta de novo', async () => {
    const gateway = createFakeStockGateway({ listMovements: failResult('unavailable') })
    const { user } = await renderStockScreen({ stockGateway: gateway })
    await screen.findByText('Não foi possível carregar os movimentos.')
    gateway.respond('listMovements', okResult([stockMovement({ variantId: VARIANT_ID })]))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(2))
  })
})

describe('VariantStockScreen — variante indisponível', () => {
  const expectUnavailable = async (gateway = createFakeStockGateway()) => {
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe(UNAVAILABLE)
    expect(screen.getByRole('link', { name: 'Voltar aos produtos' }).getAttribute('href')).toBe(
      '/produtos',
    )
    expect(gateway.calls.getBalance).toHaveLength(0)
    expect(gateway.calls.listMovements).toHaveLength(0)
  }

  it.each([
    ['produto', { produtoId: 'nao-e-uuid', varianteId: VARIANT_ID }],
    ['variante', { produtoId: PRODUCT_ID, varianteId: 'nao-e-uuid' }],
  ])('identificador de %s inválido não consulta nada', async (_name, ids) => {
    resetNavigation(navigation, ids)
    const gateway = createFakeStockGateway()
    const productGateway = createFakeProductGateway()
    await renderStockScreen({ stockGateway: gateway, productGateway })
    await expectUnavailable(gateway)
    expect(productGateway.calls.get).toHaveLength(0)
  })

  it('produto 404', async () => {
    const gateway = createFakeStockGateway()
    await renderStockScreen({
      stockGateway: gateway,
      productGateway: createFakeProductGateway({ get: failResult('not_found') }),
    })
    await expectUnavailable(gateway)
  })

  it('variante não localizada na lista do produto', async () => {
    const gateway = createFakeStockGateway()
    await renderStockScreen({
      stockGateway: gateway,
      variantGateway: createFakeVariantGateway({
        list: okResult([stockVariant({ id: 'outra-variante' })]),
      }),
    })
    await expectUnavailable(gateway)
  })

  it('produto de outro id carregado não é confundido com o atual', async () => {
    await renderStockScreen({
      stockGateway: stockGateway(),
      productGateway: createFakeProductGateway({ get: okResult(product()) }),
    })
    expect(await screen.findByRole('heading', { level: 1, name: SKU })).toBeTruthy()
  })
})

describe('VariantStockScreen — permissões', () => {
  it('sem inventory.stock.read mostra acesso negado e não consulta', async () => {
    const gateway = createFakeStockGateway()
    await renderStockScreen({ stockGateway: gateway, permissions: READ })
    expect(await screen.findByText('Você não tem permissão para acessar esta área.')).toBeTruthy()
    expect(gateway.calls.getBalance).toHaveLength(0)
  })

  it('sem catalog.products.read mostra acesso negado', async () => {
    const gateway = createFakeStockGateway()
    await renderStockScreen({ stockGateway: gateway, permissions: ['inventory.stock.read'] })
    expect(await screen.findByText('Você não tem permissão para acessar esta área.')).toBeTruthy()
    expect(gateway.calls.getBalance).toHaveLength(0)
  })

  it('com as permissões de leitura há cabeçalho com o link de volta', async () => {
    await renderStockScreen({ stockGateway: stockGateway(), permissions: STOCK_READ })
    const header = (await screen.findByRole('heading', { level: 1, name: SKU })).closest('header')!
    expect(within(header).getByText('ESTOQUE')).toBeTruthy()
  })
})
