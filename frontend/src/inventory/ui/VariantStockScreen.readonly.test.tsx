// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failResult, okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { PRODUCT_ID } from '../../catalog/application/testing/fakeProductGateway'
import { createFakeVariantGateway } from '../../catalog/application/testing/fakeVariantGateway'
import { resetNavigation, type ProductsNavigation } from '../../catalog/ui/testing/renderProducts'
import {
  buildIdentity,
  membership,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import { createFakeStockGateway, stockMovement } from '../application/testing/fakeStockGateway'
import {
  renderStockScreen,
  stockVariant,
  STOCK_ADJUST,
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

const gateway = (overrides: Parameters<typeof createFakeStockGateway>[0] = {}) =>
  createFakeStockGateway({
    getBalance: okResult({ variantId: VARIANT_ID, quantity: 12 }),
    listMovements: okResult([stockMovement({ variantId: VARIANT_ID, note: 'Contagem' })]),
    ...overrides,
  })

describe('VariantStockScreen — somente leitura', () => {
  it('perfil de auditoria vê saldo e histórico, sem "Registrar movimento"', async () => {
    await renderStockScreen({ stockGateway: gateway(), permissions: STOCK_READ })
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy()
    await screen.findByText('Contagem')
    await waitFor(() => expect(screen.getAllByText('12 un.').length).toBeGreaterThan(0))
    expect(screen.queryByRole('button', { name: 'Registrar movimento' })).toBeNull()
  })

  it('variante arquivada não oferece a ação, mesmo com permissão de ajuste', async () => {
    await renderStockScreen({
      stockGateway: gateway(),
      permissions: STOCK_ADJUST,
      variantGateway: createFakeVariantGateway({
        list: okResult([stockVariant({ status: 'archived' })]),
      }),
    })
    await screen.findByText('Arquivada')
    await screen.findByText('Contagem')
    expect(screen.queryByRole('button', { name: 'Registrar movimento' })).toBeNull()
  })

  it('403 no registro mantém os dados e a mensagem de permissão', async () => {
    const stockGateway = gateway({ record: failResult('forbidden') })
    const { user, gateway: identityGateway } = await renderStockScreen({
      stockGateway,
      permissions: STOCK_ADJUST,
    })
    await user.click(await screen.findByRole('button', { name: 'Registrar movimento' }))
    await user.type(screen.getByRole('textbox', { name: 'Quantidade' }), '4')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Motivo' }), 'damage')
    // O perfil perde a permissão de ajuste antes da recusa do servidor.
    identityGateway.respond(
      'getIdentity',
      ok(
        buildIdentity({
          activeTenantId: 'tenant-a',
          memberships: [membership({ permissions: STOCK_READ })],
        }),
      ),
    )
    await user.click(screen.getByRole('button', { name: 'Registrar' }))
    expect(await screen.findByText('Você não tem permissão para esta ação.')).toBeTruthy()
    expect((screen.getByRole('textbox', { name: 'Quantidade' }) as HTMLInputElement).value).toBe(
      '4',
    )
    expect((screen.getByRole('combobox', { name: 'Motivo' }) as HTMLSelectElement).value).toBe(
      'damage',
    )
    await waitFor(() =>
      expect(
        (screen.getByRole('button', { name: 'Registrar' }) as HTMLButtonElement).disabled,
      ).toBe(true),
    )
    expect(stockGateway.calls.record).toHaveLength(1)
  })
})
