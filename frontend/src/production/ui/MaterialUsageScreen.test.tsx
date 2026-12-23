// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeProductionGateway,
  failResult,
  okResult,
} from '../application/testing/fakeProductionGateway'
import {
  inProgressOrder,
  usageLine,
  OTHER_MATERIAL_ID,
  ORDER_ID,
} from '../application/testing/productionFixtures'
import { MaterialUsageScreen } from './MaterialUsageScreen'
import {
  MANAGE,
  renderProduction,
  resetNavigation,
  type ProductionNavigation,
} from './testing/renderProduction'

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

const gateway = (overrides = {}) =>
  createFakeProductionGateway({ getOrder: okResult(inProgressOrder()), ...overrides })

describe('MaterialUsageScreen', () => {
  it('mostra o uso por material, com linha fora da ficha, sem ids', async () => {
    await renderProduction(<MaterialUsageScreen />, {
      productionGateway: gateway({
        getMaterialUsage: okResult([
          usageLine(),
          usageLine({
            materialId: OTHER_MATERIAL_ID,
            inSnapshot: false,
            requiredQuantity: '0',
            reservedQuantity: '0',
            consumedFromReservation: '0',
            remainingReserved: '0',
            overPlannedConsumed: '3.25',
            lostQuantity: '0',
          }),
        ]),
      }),
      permissions: MANAGE,
    })
    const table = await screen.findByRole('table', { name: 'Uso de materiais' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText('Sim')).toBeTruthy()
    expect(within(rows[0]).getAllByText('15,75', { exact: false }).length).toBe(2)
    expect(within(rows[0]).getByText('14,75', { exact: false })).toBeTruthy()
    expect(within(rows[1]).getByText('Não')).toBeTruthy()
    expect(within(rows[1]).getByText('3,25', { exact: false })).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/)
  })

  it('estado vazio', async () => {
    await renderProduction(<MaterialUsageScreen />, {
      productionGateway: gateway({ getMaterialUsage: okResult([]) }),
      permissions: MANAGE,
    })
    expect(await screen.findByText('Nenhum material planejado ou apontado.')).toBeTruthy()
  })

  it('erro oferece tentar de novo e a consulta é refeita', async () => {
    const productionGateway = gateway({ getMaterialUsage: failResult('unavailable') })
    const { user } = await renderProduction(<MaterialUsageScreen />, {
      productionGateway,
      permissions: MANAGE,
    })
    expect(await screen.findByRole('alert')).toBeTruthy()
    productionGateway.respond('getMaterialUsage', okResult([usageLine()]))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('table', { name: 'Uso de materiais' })).toBeTruthy()
    expect(productionGateway.calls.getMaterialUsage).toHaveLength(2)
  })

  it('não consulta o uso sem production.read', async () => {
    const productionGateway = gateway()
    await renderProduction(<MaterialUsageScreen />, { productionGateway, permissions: [] })
    expect(productionGateway.calls.getMaterialUsage).toHaveLength(0)
  })
})
