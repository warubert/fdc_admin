// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeActualCostGateway } from '../application/testing/fakeActualCostGateway'
import { OrderCostReportScreen } from './OrderCostReportScreen'
import { renderCosting, resetNavigation, type CostingNavigation } from './testing/renderCosting'

const navigation = vi.hoisted((): CostingNavigation => ({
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

beforeEach(() => resetNavigation(navigation, { pathname: '/custos/relatorios/ordens' }))
afterEach(cleanup)

describe('relatório por ordem — permissões', () => {
  it.each([[['costing.read']], [['production.read']], [['catalog.products.read']]])(
    '%j: acesso negado e nenhuma chamada',
    async (permissions) => {
      const actualCostGateway = createFakeActualCostGateway()
      await renderCosting(<OrderCostReportScreen />, { permissions, actualCostGateway })
      expect(
        screen.getByRole('heading', { name: 'Você não tem permissão para acessar esta área.' }),
      ).toBeTruthy()
      expect(actualCostGateway.calls.listOrderCostReport).toHaveLength(0)
    },
  )
})
