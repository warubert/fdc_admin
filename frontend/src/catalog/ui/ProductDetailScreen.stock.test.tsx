// @vitest-environment jsdom
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeStockGateway,
  type FakeStockGateway,
} from '../../inventory/application/testing/fakeStockGateway'
import {
  createFakeProductGateway,
  failResult,
  okResult,
  PRODUCT_ID,
} from '../application/testing/fakeProductGateway'
import { renderWithTwoStores, switchToBeta } from './testing/twoStores'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import type { StockBalance } from '../../inventory/domain/stock'
import { createFakeVariantGateway, variants } from '../application/testing/fakeVariantGateway'
import { ProductDetailScreen } from './ProductDetailScreen'
import {
  READ,
  renderProducts,
  resetNavigation,
  type ProductsNavigation,
} from './testing/renderProducts'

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

beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID }))
afterEach(cleanup)

const STOCK_READ = [...READ, 'inventory.stock.read']
const section = () => screen.getByRole('region', { name: 'Variantes' })
const rowOf = (sku: string) => within(section()).getByRole('row', { name: new RegExp(sku) })

const QUANTITIES: Record<string, number> = { 'v-1': 12, 'v-2': 0, 'v-3': 7 }

function stockGateway(): FakeStockGateway {
  return createFakeStockGateway({
    getBalance: (variantId) => okResult({ variantId, quantity: QUANTITIES[variantId] ?? 1 }),
  })
}

const render = (options: Parameters<typeof renderProducts>[1] = {}) =>
  renderProducts(<ProductDetailScreen />, {
    variantGateway: createFakeVariantGateway({ list: okResult(variants(3)) }),
    ...options,
  })

describe('ProductDetailScreen — estoque (consulta)', () => {
  it('consulta uma vez cada variante da página e mostra o saldo e o link de cada linha', async () => {
    const gateway = stockGateway()
    await render({ stockGateway: gateway, permissions: STOCK_READ })
    await within(await screen.findByRole('region', { name: 'Variantes' })).findByText('12 un.')
    expect(within(rowOf('SKU-2')).getByText('0 un.')).toBeTruthy()
    expect(within(rowOf('SKU-3')).getByText('7 un.')).toBeTruthy()
    expect(gateway.calls.getBalance.map((call) => call.variantId).sort()).toEqual([
      'v-1',
      'v-2',
      'v-3',
    ])
    expect(
      within(rowOf('SKU-1')).getByRole('link', { name: 'Estoque de SKU-1' }).getAttribute('href'),
    ).toBe(`/produtos/${PRODUCT_ID}/variantes/v-1/estoque`)
    expect(within(section()).getByRole('columnheader', { name: 'Estoque' })).toBeTruthy()
  })

  it('uma falha isolada não afeta as outras linhas e "Tentar de novo" refaz só a consulta dela', async () => {
    const gateway = createFakeStockGateway({
      getBalance: (variantId) =>
        variantId === 'v-2' ? failResult('network') : okResult({ variantId, quantity: 3 }),
    })
    const { user } = await render({ stockGateway: gateway, permissions: STOCK_READ })
    await within(await screen.findByRole('region', { name: 'Variantes' })).findByText(
      'Estoque indisponível.',
    )
    expect(within(rowOf('SKU-1')).getByText('3 un.')).toBeTruthy()
    const before = gateway.calls.getBalance.length
    gateway.respond('getBalance', okResult({ variantId: 'v-2', quantity: 9 }))
    await user.click(screen.getByRole('button', { name: 'Tentar carregar o estoque de SKU-2' }))
    await within(rowOf('SKU-2')).findByText('9 un.')
    expect(gateway.calls.getBalance.slice(before).map((call) => call.variantId)).toEqual(['v-2'])
  })

  it('trocar de página das variantes descarta os saldos anteriores', async () => {
    const all = variants(30)
    const gateway = stockGateway()
    const { user, store } = await render({
      variantGateway: createFakeVariantGateway({
        list: (_id, { limit, offset }) => okResult(all.slice(offset, offset + limit)),
      }),
      stockGateway: gateway,
      permissions: STOCK_READ,
    })
    await waitFor(() => expect(Object.keys(store.getState().stock.balances)).toHaveLength(25))
    await user.click(within(section()).getByRole('button', { name: 'Próxima página' }))
    await within(section()).findByText('SKU-26')
    await waitFor(() => {
      const keys = Object.keys(store.getState().stock.balances).sort()
      expect(keys).toEqual(['v-26', 'v-27', 'v-28', 'v-29', 'v-30'])
    })
  })

  it('sem inventory.stock.read não há coluna, link nem consulta de saldo', async () => {
    const gateway = stockGateway()
    await render({ stockGateway: gateway, permissions: READ })
    await screen.findByText('SKU-1')
    expect(screen.queryByRole('columnheader', { name: 'Estoque' })).toBeNull()
    expect(screen.queryByRole('link', { name: /^Estoque de/ })).toBeNull()
    expect(gateway.calls.getBalance).toHaveLength(0)
  })
})

describe('ProductDetailScreen — estoque na troca de loja', () => {
  it('saldo pendente da loja anterior não aparece na nova loja', async () => {
    const pending = deferred<Result<StockBalance>>()
    const productGateway = createFakeProductGateway()
    const gateway = createFakeStockGateway({ getBalance: () => pending.promise })
    const { user, store } = await renderWithTwoStores(<ProductDetailScreen />, {
      productGateway,
      variantGateway: createFakeVariantGateway({ list: okResult(variants(2)) }),
      stockGateway: gateway,
      permissions: STOCK_READ,
    })
    await within(await screen.findByRole('region', { name: 'Variantes' })).findAllByText(
      'Carregando estoque…',
    )
    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/produtos'))
    await act(async () => pending.resolve(okResult({ variantId: 'v-1', quantity: 77 })))
    expect(screen.queryByText('77 un.')).toBeNull()
    expect(screen.queryByText('SKU-1')).toBeNull()
    expect(store.getState().stock.balances).toEqual({})
  })
})
