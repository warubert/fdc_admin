// @vitest-environment jsdom
// Visibilidade por permissão dos perfis de estoque e de compras (ADR-003, Ciclo 24 / P1-112). As
// listas espelham as permissões que o backend entrega para cada papel; o painel decide só pelas
// permissões da sessão, nunca pelo nome do papel.
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import {
  createFakeProductGateway,
  PRODUCT_ID,
} from '../../catalog/application/testing/fakeProductGateway'
import { createFakeVariantGateway } from '../../catalog/application/testing/fakeVariantGateway'
import { ProductDetailScreen } from '../../catalog/ui/ProductDetailScreen'
import {
  renderProducts,
  resetNavigation,
  type ProductsNavigation,
} from '../../catalog/ui/testing/renderProducts'
import { navigationAreas } from '../../identity/domain/navigation'
import type { Membership } from '../../identity/domain/types'
import {
  createFakePriceGateway,
  variantPrice,
} from '../../pricing/application/testing/fakePriceGateway'
import { createFakeStockGateway } from '../application/testing/fakeStockGateway'
import {
  selectCanAdjustStock,
  selectCanReadStock,
  selectCanSendUnitCost,
} from '../state/stockSelectors'
import { SKU, stockVariant, VARIANT_ID } from './testing/renderStockScreen'
import { VariantStockScreen } from './VariantStockScreen'

/** `inventory_manager` desde o Ciclo 24: leitura de catálogo, sem escrita. */
const INVENTORY_MANAGER = [
  'materials.read',
  'inventory.stock.read',
  'inventory.stock.adjust',
  'inventory.costs.read',
  'notifications.read',
  'catalog.products.read',
]

/** `procurement_manager`: ajuste só para recebimentos; sem leitura de catálogo nem de saldo. */
const PROCUREMENT_MANAGER = [
  'materials.read',
  'inventory.stock.adjust',
  'inventory.costs.read',
  'procurement.orders.read',
  'procurement.orders.manage',
  'notifications.read',
]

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

afterEach(cleanup)

const membership = (role: Membership['role'], permissions: string[]): Membership => ({
  tenantId: 'a',
  name: 'Loja a',
  slug: 'loja-a',
  isOwner: false,
  role,
  permissions,
})

const gateways = () => ({
  productGateway: createFakeProductGateway(),
  variantGateway: createFakeVariantGateway({ list: okResult([stockVariant()]) }),
  priceGateway: createFakePriceGateway({ get: okResult(variantPrice({ variantId: VARIANT_ID })) }),
  stockGateway: createFakeStockGateway({
    getBalance: okResult({ variantId: VARIANT_ID, quantity: 12 }),
  }),
})

describe('navegação por perfil', () => {
  it('inventory_manager vê Produtos (e Categorias, só leitura)', () => {
    const ids = navigationAreas(membership('inventory_manager', INVENTORY_MANAGER)).map(
      (area) => area.id,
    )
    expect(ids).toContain('products')
    expect(ids).toContain('categories')
  })

  it('procurement_manager não vê Produtos', () => {
    const ids = navigationAreas(membership('procurement_manager', PROCUREMENT_MANAGER)).map(
      (area) => area.id,
    )
    expect(ids).not.toContain('products')
  })
})

describe('permissões de estoque por perfil', () => {
  beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID, varianteId: VARIANT_ID }))

  it('inventory_manager lê, ajusta e informa custo', async () => {
    const { store } = await renderProducts(<p>painel</p>, { permissions: INVENTORY_MANAGER })
    expect(selectCanReadStock(store.getState())).toBe(true)
    expect(selectCanAdjustStock(store.getState())).toBe(true)
    expect(selectCanSendUnitCost(store.getState())).toBe(true)
  })

  it('procurement_manager: o ajuste de recebimentos não dá leitura de estoque', async () => {
    const { store } = await renderProducts(<p>painel</p>, { permissions: PROCUREMENT_MANAGER })
    expect(selectCanReadStock(store.getState())).toBe(false)
    expect(selectCanAdjustStock(store.getState())).toBe(true)
  })
})

describe('inventory_manager', () => {
  beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID, varianteId: VARIANT_ID }))

  it('vê o produto, o preço e o estoque das variantes, sem nenhuma ação de escrita do catálogo', async () => {
    const deps = gateways()
    await renderProducts(<ProductDetailScreen />, { permissions: INVENTORY_MANAGER, ...deps })
    await screen.findByRole('heading', { level: 1, name: 'Camiseta básica' })
    const section = await screen.findByRole('region', { name: 'Variantes' })
    const row = (await within(section).findByText(SKU)).closest('tr') as HTMLElement
    await within(row).findByText('12 un.')
    expect(within(row).getByRole('link', { name: `Estoque de ${SKU}` })).toBeTruthy()
    await within(row).findByText(/^R\$/)

    // Só a paginação das variantes tem botões: nada de criar, editar, arquivar, preço ou categorias.
    const names = screen.getAllByRole('button').map((button) => button.textContent)
    expect(names).toEqual(['Página anterior', 'Próxima página'])
    expect(screen.queryByRole('columnheader', { name: 'Ações' })).toBeNull()
    expect(deps.productGateway.calls.update).toHaveLength(0)
  })

  it('registra movimento na página de estoque, com custo unitário', async () => {
    const deps = gateways()
    const { user } = await renderProducts(<VariantStockScreen />, {
      permissions: INVENTORY_MANAGER,
      ...deps,
    })
    await screen.findByRole('heading', { level: 1, name: SKU })
    await user.click(await screen.findByRole('button', { name: 'Registrar movimento' }))
    expect(screen.getByRole('textbox', { name: 'Custo unitário (R$)' })).toBeTruthy()
  })
})

describe('procurement_manager', () => {
  beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID, varianteId: VARIANT_ID }))

  it('não acessa a página de estoque da variante nem dispara consultas', async () => {
    const deps = gateways()
    await renderProducts(<VariantStockScreen />, { permissions: PROCUREMENT_MANAGER, ...deps })
    await screen.findByRole('heading', {
      level: 1,
      name: 'Você não tem permissão para acessar esta área.',
    })
    await waitFor(() => expect(deps.productGateway.calls.get).toHaveLength(0))
    expect(deps.variantGateway.calls.list).toHaveLength(0)
    expect(deps.stockGateway.calls.getBalance).toHaveLength(0)
    expect(deps.stockGateway.calls.listMovements).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Registrar movimento' })).toBeNull()
  })

  it('não acessa a página do produto (sem a coluna nem o link de estoque)', async () => {
    const deps = gateways()
    await renderProducts(<ProductDetailScreen />, { permissions: PROCUREMENT_MANAGER, ...deps })
    await screen.findByRole('heading', {
      level: 1,
      name: 'Você não tem permissão para acessar esta área.',
    })
    expect(deps.productGateway.calls.get).toHaveLength(0)
    expect(deps.stockGateway.calls.getBalance).toHaveLength(0)
    expect(screen.queryByRole('link', { name: `Estoque de ${SKU}` })).toBeNull()
  })
})
