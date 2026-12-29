// @vitest-environment jsdom
// Indicadores por papel (docs/frontend_simplificacao.md): o painel decide só pelas permissões.
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdminShell } from '../../identity/ui/AdminShell'
import { SalesMetricsScreen } from './SalesMetricsScreen'
import { renderSalesMetrics } from './testing/renderSalesMetrics'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/indicadores',
}))

afterEach(cleanup)

const READ = 'sales.orders.read'
const MANAGE = 'sales.orders.manage'
const CATALOG = 'catalog.products.read'

const ROLES = [
  { role: 'owner', permissions: [READ, MANAGE, CATALOG], read: true },
  { role: 'administrator', permissions: [READ, MANAGE, CATALOG], read: true },
  { role: 'customer_manager', permissions: [READ, MANAGE], read: true },
  { role: 'auditor', permissions: [READ, CATALOG], read: true },
  { role: 'catalog_manager', permissions: [CATALOG], read: false },
  { role: 'inventory_manager', permissions: [CATALOG], read: false },
]

describe.each(ROLES)('$role', ({ permissions, read }) => {
  it('menu e página', async () => {
    const { salesMetricsGateway } = await renderSalesMetrics(
      <AdminShell>
        <SalesMetricsScreen />
      </AdminShell>,
      { permissions },
    )
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
    expect(within(nav).queryByRole('link', { name: 'Indicadores' }) !== null).toBe(read)
    if (read) {
      expect(await screen.findByRole('region', { name: 'Resumo' })).toBeTruthy()
    } else {
      expect(
        screen.getByRole('heading', { name: 'Você não tem permissão para acessar esta área.' }),
      ).toBeTruthy()
      expect(salesMetricsGateway.calls.getSalesMetrics).toEqual([])
    }
  })
})
