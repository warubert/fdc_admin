// @vitest-environment jsdom
// Perfis no custo real e nos relatórios (ADR-003, ADR-022, ADR-023). A lista espelha as permissões
// que o backend entrega a cada papel; sem a permissão nada é consultado (SC-003).
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeOutputReportGateway } from '../../production/application/testing/fakeOutputReportGateway'
import {
  createFakeProductionGateway,
  okResult as productionOk,
} from '../../production/application/testing/fakeProductionGateway'
import { inProgressOrder, ORDER_ID } from '../../production/application/testing/productionFixtures'
import { OrdersScreen } from '../../production/ui/OrdersScreen'
import { OrderScreen } from '../../production/ui/OrderScreen'
import { OutputReportScreen } from '../../production/ui/OutputReportScreen'
import {
  PRODUCT_ID,
  renderProduction,
  resetNavigation,
  VARIANT_ID,
  type ProductionNavigation,
} from '../../production/ui/testing/renderProduction'
import { VariantOrdersScreen } from '../../production/ui/VariantOrdersScreen'
import { actualCost, reportPage, variance } from '../application/testing/actualCostFixtures'
import { createFakeActualCostGateway, okResult } from '../application/testing/fakeActualCostGateway'
import { CostsHomeScreen } from './CostsHomeScreen'
import { OrderCostReportScreen } from './OrderCostReportScreen'
import { OrderCostScreen } from './OrderCostScreen'
import { VariantCostReportScreen } from './VariantCostReportScreen'

/** `owner`, `administrator` e `production_manager`: custo e produção. */
const WRITER = [
  'catalog.products.read',
  'costing.read',
  'costing.manage',
  'production.read',
  'production.manage',
  'materials.read',
  'resources.read',
  'inventory.stock.read',
  'inventory.costs.read',
]
const AUDITOR = WRITER.filter((permission) => !permission.endsWith('.manage'))
const WITHOUT_COST = [
  ['catalog_manager', ['catalog.products.read', 'catalog.products.write']],
  [
    'inventory_manager',
    ['catalog.products.read', 'materials.read', 'inventory.stock.read', 'inventory.costs.read'],
  ],
  ['materials_manager', ['materials.read', 'materials.manage']],
  ['procurement_manager', ['materials.read', 'inventory.stock.adjust', 'inventory.costs.read']],
] as const
/** Combinação que nenhum papel padrão tem: produção sem custo. */
const PRODUCTION_ONLY = ['production.read', 'catalog.products.read']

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

beforeEach(() =>
  resetNavigation(navigation, {
    ordemId: ORDER_ID,
    produtoId: PRODUCT_ID,
    varianteId: VARIANT_ID,
  }),
)
afterEach(cleanup)

const NO_PERMISSION = { name: 'Você não tem permissão para acessar esta área.' }

const gateways = () => ({
  productionGateway: createFakeProductionGateway({ getOrder: productionOk(inProgressOrder()) }),
  actualCostGateway: createFakeActualCostGateway({
    getActualCost: okResult(actualCost()),
    getVariance: okResult(variance()),
    listOrderCostReport: okResult(reportPage([])),
    listVariantCostReport: okResult(reportPage([])),
  }),
  outputReportGateway: createFakeOutputReportGateway({
    listOutputReport: { ok: true, value: reportPage([]) },
  }),
})

const link = (name: string | RegExp) => screen.queryByRole('link', { name })
const costCalls = (gateway: ReturnType<typeof createFakeActualCostGateway>) =>
  Object.values(gateway.calls).flat()

describe.each([
  ['owner', WRITER],
  ['administrator', WRITER],
  ['production_manager', WRITER],
  ['auditor', AUDITOR],
])('%s', (_, permissions) => {
  it('vê a aba "Custo" e o custo da ordem', async () => {
    const all = gateways()
    await renderProduction(<OrderCostScreen />, { permissions, ...all })
    expect(await screen.findByRole('link', { name: 'Custo' })).toBeTruthy()
    await waitFor(() => expect(all.actualCostGateway.calls.getActualCost).toHaveLength(1))
  })

  it('vê os cartões, os links e os três relatórios', async () => {
    await renderProduction(<CostsHomeScreen />, { permissions })
    expect(link(/Custo por ordem encerrada/)).toBeTruthy()
    expect(link(/Custo por variante/)).toBeTruthy()
    cleanup()
    await renderProduction(<VariantOrdersScreen />, { permissions, ...gateways() })
    expect(await screen.findByRole('link', { name: 'Custo das ordens encerradas' })).toBeTruthy()
    for (const ui of [
      <OrderCostReportScreen key="o" />,
      <VariantCostReportScreen key="v" />,
      <OutputReportScreen key="p" />,
    ]) {
      cleanup()
      const all = gateways()
      await renderProduction(ui, { permissions, ...all })
      expect(screen.queryByRole('heading', NO_PERMISSION)).toBeNull()
      await waitFor(() =>
        expect(
          costCalls(all.actualCostGateway).length +
            all.outputReportGateway.calls.listOutputReport.length,
        ).toBe(1),
      )
    }
  })
})

describe.each(WITHOUT_COST)('%s', (_, permissions) => {
  it('não vê custo, produção nem relatórios e nada é consultado', async () => {
    for (const ui of [
      <OrderCostScreen key="c" />,
      <OrderCostReportScreen key="o" />,
      <VariantCostReportScreen key="v" />,
      <OutputReportScreen key="p" />,
    ]) {
      cleanup()
      const all = gateways()
      await renderProduction(ui, { permissions: [...permissions], ...all })
      expect(screen.getByRole('heading', NO_PERMISSION)).toBeTruthy()
      expect(costCalls(all.actualCostGateway)).toHaveLength(0)
      expect(all.outputReportGateway.calls.listOutputReport).toHaveLength(0)
    }
    cleanup()
    await renderProduction(<CostsHomeScreen />, { permissions: [...permissions] })
    expect(link(/Custo por ordem encerrada/)).toBeNull()
    expect(link(/Custo por variante/)).toBeNull()
  })
})

describe('perfil só com production.read', () => {
  it('não vê custo, mas vê o relatório de produção', async () => {
    const all = gateways()
    await renderProduction(<OrderScreen />, { permissions: PRODUCTION_ONLY, ...all })
    await screen.findByRole('heading', { name: /Ordem 7/ })
    expect(link('Custo')).toBeNull()
    cleanup()
    await renderProduction(<OrdersScreen />, { permissions: PRODUCTION_ONLY, ...all })
    expect(link('Relatório de produção')).toBeTruthy()
    cleanup()
    await renderProduction(<VariantOrdersScreen />, { permissions: PRODUCTION_ONLY, ...all })
    expect(await screen.findByRole('link', { name: 'Produção desta variante' })).toBeTruthy()
    expect(link('Custo das ordens encerradas')).toBeNull()
    cleanup()
    await renderProduction(<OutputReportScreen />, { permissions: PRODUCTION_ONLY, ...all })
    await waitFor(() => expect(all.outputReportGateway.calls.listOutputReport).toHaveLength(1))
    expect(costCalls(all.actualCostGateway)).toHaveLength(0)
  })
})
