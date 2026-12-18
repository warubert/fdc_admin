// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { PRODUCT_ID } from '../../catalog/application/testing/fakeProductGateway'
import { createFakeVariantGateway } from '../../catalog/application/testing/fakeVariantGateway'
import { resetNavigation, type ProductsNavigation } from '../../catalog/ui/testing/renderProducts'
import { renderWithTwoStores, switchToBeta, twoStores } from '../../catalog/ui/testing/twoStores'
import { deferred, ok } from '../../identity/application/testing/fakeIdentityGateway'
import type { StockBalance, StockMovement } from '../domain/stock'
import type { Result } from '../application/ports'
import { createFakeStockGateway, stockMovement } from '../application/testing/fakeStockGateway'
import { READ } from '../../catalog/ui/testing/renderProducts'
import { stockVariant, STOCK_ADJUST, VARIANT_ID } from './testing/renderStockScreen'
import { VariantStockScreen } from './VariantStockScreen'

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

const variantGateway = () =>
  createFakeVariantGateway({ list: okResult([stockVariant({ sku: 'SKU-DA-ALFA' })]) })

const render = (stockGateway: ReturnType<typeof createFakeStockGateway>) =>
  renderWithTwoStores(<VariantStockScreen />, {
    stockGateway,
    variantGateway: variantGateway(),
    permissions: STOCK_ADJUST,
  })

describe('VariantStockScreen — troca de loja', () => {
  it('saldo e histórico pendentes da loja anterior são descartados e a página volta à lista', async () => {
    const balance = deferred<Result<StockBalance>>()
    const list = deferred<Result<StockMovement[]>>()
    const stockGateway = createFakeStockGateway({
      getBalance: () => balance.promise,
      listMovements: () => list.promise,
    })
    const { user, store } = await render(stockGateway)
    await screen.findByRole('heading', { level: 1, name: 'SKU-DA-ALFA' })
    await waitFor(() => expect(stockGateway.calls.listMovements).toHaveLength(1))
    const balanceCalls = stockGateway.calls.getBalance.length

    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/produtos'))
    await act(async () => {
      balance.resolve(okResult({ variantId: VARIANT_ID, quantity: 99 }))
      list.resolve(okResult([stockMovement({ variantId: VARIANT_ID, note: 'Da loja Alfa' })]))
    })
    expect(screen.queryByText('SKU-DA-ALFA')).toBeNull()
    expect(screen.queryByText('99 un.')).toBeNull()
    expect(screen.queryByText('Da loja Alfa')).toBeNull()
    expect(store.getState().stock.balances).toEqual({})
    expect(store.getState().stock.movements.items).toEqual([])
    expect(store.getState().variants.located).toEqual({ status: 'idle' })
    // A variante da loja anterior não é consultada na nova loja.
    expect(stockGateway.calls.getBalance.length).toBe(balanceCalls)
    expect(stockGateway.calls.listMovements).toHaveLength(1)
  })

  it('volta à lista quando a nova loja não dá leitura de estoque', async () => {
    const stockGateway = createFakeStockGateway({
      getBalance: okResult({ variantId: VARIANT_ID, quantity: 5 }),
    })
    const { user, store, gateway } = await renderWithTwoStores(<VariantStockScreen />, {
      stockGateway,
      variantGateway: variantGateway(),
      permissions: STOCK_ADJUST,
      betaPermissions: READ,
    })
    await screen.findByRole('heading', { level: 1, name: 'SKU-DA-ALFA' })
    // Depois da troca, a identidade recarregada já vem com a Loja Beta ativa.
    gateway.respond('getIdentity', () => ok(twoStores('tenant-b', STOCK_ADJUST, READ)))

    await switchToBeta(user)
    await waitFor(() => expect(store.getState().identity.identity?.activeTenantId).toBe('tenant-b'))
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/produtos'))
    expect(screen.queryByText('SKU-DA-ALFA')).toBeNull()
  })

  it('registro em andamento durante a troca não exibe o resultado da loja anterior', async () => {
    const record = deferred<Result<StockMovement>>()
    const stockGateway = createFakeStockGateway({
      getBalance: okResult({ variantId: VARIANT_ID, quantity: 5 }),
      record: () => record.promise,
    })
    const { user, store } = await render(stockGateway)
    await user.click(await screen.findByRole('button', { name: 'Registrar movimento' }))
    await user.type(screen.getByRole('textbox', { name: 'Quantidade' }), '3')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Motivo' }), 'opening_stock')
    await user.click(screen.getByRole('button', { name: 'Registrar' }))
    await waitFor(() => expect(stockGateway.calls.record).toHaveLength(1))

    await switchToBeta(user)
    // O diálogo tem dados digitados: a saída da página pede confirmação de descarte.
    await user.click(await screen.findByRole('button', { name: 'Descartar alterações' }))
    await act(async () =>
      record.resolve(okResult(stockMovement({ variantId: VARIANT_ID, balanceAfter: 8 }))),
    )
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/produtos'))
    expect(screen.queryByText('Movimento registrado.')).toBeNull()
    expect(store.getState().stock.balances).toEqual({})
  })
})
