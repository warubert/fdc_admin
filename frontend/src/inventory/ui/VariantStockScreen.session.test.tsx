// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failResult, okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { PRODUCT_ID } from '../../catalog/application/testing/fakeProductGateway'
import { resetNavigation, type ProductsNavigation } from '../../catalog/ui/testing/renderProducts'
import { sessionEnded } from '../../identity/state/events'
import { createFakeStockGateway, stockMovement } from '../application/testing/fakeStockGateway'
import { renderStockScreen, STOCK_ADJUST, VARIANT_ID } from './testing/renderStockScreen'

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

describe('VariantStockScreen — sessão', () => {
  it('401 com renovação recusada encerra a sessão, sem mensagem e sem repetir o POST', async () => {
    let end = () => {}
    const stockGateway = createFakeStockGateway({
      getBalance: okResult({ variantId: VARIANT_ID, quantity: 5 }),
      listMovements: okResult([stockMovement({ variantId: VARIANT_ID })]),
      record: () => {
        end()
        return failResult('unauthorized')
      },
    })
    const { user, store } = await renderStockScreen({ stockGateway, permissions: STOCK_ADJUST })
    end = () => store.dispatch(sessionEnded({ reason: 'expired' }))
    await user.click(await screen.findByRole('button', { name: 'Registrar movimento' }))
    await user.type(screen.getByRole('textbox', { name: 'Quantidade' }), '3')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Motivo' }), 'opening_stock')
    await user.click(screen.getByRole('button', { name: 'Registrar' }))
    await waitFor(() => expect(store.getState().session.status).toBe('anonymous'))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(stockGateway.calls.record).toHaveLength(1)
    expect(store.getState().stock.balances).toEqual({})
  })

  it('401 com a sessão ainda ativa pede para enviar de novo, com os mesmos dados', async () => {
    const stockGateway = createFakeStockGateway({
      getBalance: okResult({ variantId: VARIANT_ID, quantity: 5 }),
      record: failResult('unauthorized'),
    })
    const { user } = await renderStockScreen({ stockGateway, permissions: STOCK_ADJUST })
    await user.click(await screen.findByRole('button', { name: 'Registrar movimento' }))
    await user.type(screen.getByRole('textbox', { name: 'Quantidade' }), '3')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Motivo' }), 'opening_stock')
    await user.click(screen.getByRole('button', { name: 'Registrar' }))
    expect(
      await screen.findByText('Não foi possível confirmar sua sessão. Envie novamente.'),
    ).toBeTruthy()
    expect((screen.getByRole('textbox', { name: 'Quantidade' }) as HTMLInputElement).value).toBe(
      '3',
    )
    expect(stockGateway.calls.record).toHaveLength(1)
  })
})
