// @vitest-environment jsdom
// Telas de pedido por papel, conforme a tabela de permissões de docs/frontend_simplificacao.md. O
// painel decide só pelas permissões da sessão, nunca pelo nome do papel.
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { PRODUCT_ID } from '../../catalog/application/testing/fakeProductGateway'
import { AdminShell } from '../../identity/ui/AdminShell'
import {
  createFakeStockGateway,
  stockMovement,
} from '../../inventory/application/testing/fakeStockGateway'
import {
  renderStockScreen,
  STOCK_READ,
  VARIANT_ID,
} from '../../inventory/ui/testing/renderStockScreen'
import { createFakeOrdersGateway, orderDetail } from '../application/testing/fakeOrdersGateway'
import { OrderDetailScreen } from './OrderDetailScreen'
import { renderOrders } from './testing/renderOrders'

const navigation = vi.hoisted(() => ({
  params: {} as Record<string, string>,
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => navigation.params,
  usePathname: () => '/pedidos',
}))

afterEach(cleanup)

const READ = 'sales.orders.read'
const MANAGE = 'sales.orders.manage'
const NOTICES = 'notifications.read'

const ROLES = [
  { role: 'owner', permissions: [READ, MANAGE, NOTICES], read: true, manage: true },
  { role: 'administrator', permissions: [READ, MANAGE, NOTICES], read: true, manage: true },
  { role: 'customer_manager', permissions: [READ, MANAGE, NOTICES], read: true, manage: true },
  { role: 'auditor', permissions: [READ, NOTICES], read: true, manage: false },
  { role: 'catalog_manager', permissions: [NOTICES], read: false, manage: false },
  { role: 'inventory_manager', permissions: [NOTICES], read: false, manage: false },
]

describe.each(ROLES)('$role', ({ permissions, read, manage }) => {
  it('menu, detalhe, ações e sino', async () => {
    navigation.params = { pedidoId: orderDetail().id }
    const ordersGateway = createFakeOrdersGateway()
    await renderOrders(
      <AdminShell>
        <OrderDetailScreen />
      </AdminShell>,
      { permissions, ordersGateway },
    )
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
    expect(within(nav).queryByRole('link', { name: 'Pedidos' }) !== null).toBe(read)
    expect(screen.getByRole('button', { name: 'Avisos de pedidos' })).toBeTruthy()
    if (read) await screen.findByRole('heading', { level: 1, name: 'Pedido nº 42' })
    else expect(ordersGateway.calls.getOrder).toEqual([])
    for (const name of ['Confirmar pedido', 'Cancelar pedido']) {
      expect(screen.queryByRole('button', { name }) !== null).toBe(manage)
    }
  })

  it('a venda no estoque só liga ao pedido para quem lê pedidos', async () => {
    navigation.params = { produtoId: PRODUCT_ID, varianteId: VARIANT_ID }
    await renderStockScreen({
      permissions: [...STOCK_READ, ...permissions],
      stockGateway: createFakeStockGateway({
        getBalance: okResult({ variantId: VARIANT_ID, quantity: 1 }),
        listMovements: okResult([
          stockMovement({
            variantId: VARIANT_ID,
            type: 'outbound',
            delta: -1,
            reason: 'sale',
            orderId: orderDetail().id,
          }),
        ]),
      }),
    })
    await screen.findByRole('cell', { name: read ? 'Venda, ver pedido' : 'Venda' })
    expect(screen.queryByRole('link', { name: 'Venda, ver pedido' }) !== null).toBe(read)
  })
})
