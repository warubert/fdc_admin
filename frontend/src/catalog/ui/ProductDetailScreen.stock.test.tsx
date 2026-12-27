// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeStockGateway } from '../../inventory/application/testing/fakeStockGateway'
import { okResult, PRODUCT_ID } from '../application/testing/fakeProductGateway'
import { createFakeVariantGateway, variant } from '../application/testing/fakeVariantGateway'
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

const LIST = [
  variant({ id: 'v-1', sku: 'SKU-1', stockQuantity: 12 }),
  variant({ id: 'v-2', sku: 'SKU-2', stockQuantity: 0 }),
  variant({ id: 'v-3', sku: 'SKU-3', stockQuantity: 7 }),
]

const render = (permissions: string[]) => {
  const stockGateway = createFakeStockGateway()
  return renderProducts(<ProductDetailScreen />, {
    variantGateway: createFakeVariantGateway({ list: okResult(LIST) }),
    stockGateway,
    permissions,
  }).then((rendered) => ({ ...rendered, stockGateway }))
}

describe('ProductDetailScreen — estoque', () => {
  it('mostra o saldo que vem na lista de variantes, sem consultar o saldo de cada uma', async () => {
    const { stockGateway } = await render(STOCK_READ)
    await within(await screen.findByRole('region', { name: 'Variantes' })).findByText('12 un.')
    expect(within(rowOf('SKU-2')).getByText('0 un.')).toBeTruthy()
    expect(within(rowOf('SKU-3')).getByText('7 un.')).toBeTruthy()
    expect(stockGateway.calls.getBalance).toHaveLength(0)
    expect(
      within(rowOf('SKU-1')).getByRole('link', { name: 'Estoque de SKU-1' }).getAttribute('href'),
    ).toBe(`/produtos/${PRODUCT_ID}/variantes/v-1/estoque`)
    expect(within(section()).getByRole('columnheader', { name: 'Estoque' })).toBeTruthy()
  })

  it('sem inventory.stock.read não há coluna nem link de estoque', async () => {
    await render(READ)
    await screen.findByText('SKU-1')
    expect(screen.queryByRole('columnheader', { name: 'Estoque' })).toBeNull()
    expect(screen.queryByRole('link', { name: /^Estoque de/ })).toBeNull()
  })
})
