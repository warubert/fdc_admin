// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ORDER_ID } from '../../production/application/testing/productionFixtures'
import {
  renderProduction,
  resetNavigation,
  type ProductionNavigation,
} from '../../production/ui/testing/renderProduction'
import { createFakeActualCostGateway } from '../application/testing/fakeActualCostGateway'
import { OrderCostScreen } from './OrderCostScreen'

const navigation = vi.hoisted((): ProductionNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/producao',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { ordemId: ORDER_ID }))
afterEach(cleanup)

describe('OrderCostScreen — permissões', () => {
  it.each([['production.read'], ['costing.read'], []])(
    'só com %j: acesso negado e nenhuma consulta de custo',
    async (...permissions) => {
      const actualCostGateway = createFakeActualCostGateway()
      await renderProduction(<OrderCostScreen />, {
        permissions: permissions.filter(Boolean) as string[],
        actualCostGateway,
      })
      expect(
        await screen.findByRole('heading', {
          name: 'Você não tem permissão para acessar esta área.',
        }),
      ).toBeTruthy()
      expect(actualCostGateway.calls.getActualCost).toHaveLength(0)
      expect(actualCostGateway.calls.getVariance).toHaveLength(0)
    },
  )
})
