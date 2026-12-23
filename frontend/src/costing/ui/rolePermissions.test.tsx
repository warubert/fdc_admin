// @vitest-environment jsdom
// Visibilidade por permissão dos perfis nas telas de custeio (ADR-003, ADR-022). A lista espelha as
// permissões que o backend entrega a cada papel; o painel decide só pelas permissões da sessão.
import { cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeOverheadRateGateway,
  okResult as overheadOk,
} from '../application/testing/fakeOverheadRateGateway'
import {
  createFakeVariantCostGateway,
  okResult,
} from '../application/testing/fakeVariantCostGateway'
import { variantCost } from '../application/testing/costingFixtures'
import { CostsHomeScreen } from './CostsHomeScreen'
import { OverheadScreen } from './OverheadScreen'
import { renderCosting, resetNavigation, type CostingNavigation } from './testing/renderCosting'
import { VariantCostScreen } from './VariantCostScreen'

/** `owner` e `production_manager`: leitura e escrita de custeio; todo papel com `costing.read` lê custos e recursos. */
const OWNER = [
  'catalog.products.read',
  'costing.read',
  'costing.manage',
  'inventory.costs.read',
  'inventory.stock.read',
  'resources.read',
  'materials.read',
]
const PRODUCTION_MANAGER = OWNER
const AUDITOR = OWNER.filter((permission) => permission !== 'costing.manage')
const INVENTORY_MANAGER = [
  'catalog.products.read',
  'materials.read',
  'inventory.stock.read',
  'inventory.stock.adjust',
  'inventory.costs.read',
]
const CATALOG_MANAGER = ['catalog.products.read', 'catalog.products.write']
const MATERIALS_MANAGER = ['materials.read', 'materials.manage']
const PROCUREMENT_MANAGER = ['materials.read', 'inventory.stock.adjust', 'inventory.costs.read']

const navigation = vi.hoisted((): CostingNavigation => ({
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

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

const NO_PERMISSION = { name: 'Você não tem permissão para acessar esta área.' }

describe('custo da variante', () => {
  it.each([
    ['owner', OWNER],
    ['production_manager', PRODUCTION_MANAGER],
  ])('%s vê o custo e a ação de fixar', async (_, permissions) => {
    const variantCostGateway = createFakeVariantCostGateway({
      getVariantCost: okResult(variantCost()),
    })
    await renderCosting(<VariantCostScreen />, { permissions, variantCostGateway })
    expect(await screen.findByRole('button', { name: 'Fixar custo padrão' })).toBeTruthy()
  })

  it('auditor lê o custo sem nenhuma ação de escrita', async () => {
    const variantCostGateway = createFakeVariantCostGateway({
      getVariantCost: okResult(variantCost()),
    })
    await renderCosting(<VariantCostScreen />, { permissions: AUDITOR, variantCostGateway })
    await screen.findByRole('region', { name: 'Preço e margem' })
    expect(screen.queryByRole('button', { name: 'Fixar custo padrão' })).toBeNull()
  })

  it.each([
    ['inventory_manager', INVENTORY_MANAGER],
    ['catalog_manager', CATALOG_MANAGER],
    ['materials_manager', MATERIALS_MANAGER],
    ['procurement_manager', PROCUREMENT_MANAGER],
  ])('%s: acesso negado e nenhuma consulta de custeio', async (_, permissions) => {
    const variantCostGateway = createFakeVariantCostGateway()
    await renderCosting(<VariantCostScreen />, { permissions, variantCostGateway })
    expect(await screen.findByRole('heading', NO_PERMISSION)).toBeTruthy()
    expect(variantCostGateway.calls.getVariantCost).toHaveLength(0)
    expect(variantCostGateway.calls.listStandardCosts).toHaveLength(0)
  })
})

describe('taxa de overhead', () => {
  it.each([
    ['owner', OWNER],
    ['production_manager', PRODUCTION_MANAGER],
  ])('%s vê "Incluir taxa"', async (_, permissions) => {
    await renderCosting(<OverheadScreen />, {
      permissions,
      overheadRateGateway: createFakeOverheadRateGateway({
        getEffectiveOverheadRate: overheadOk({ date: '2026-12-19', rate: null }),
      }),
    })
    expect(await screen.findByRole('button', { name: 'Incluir taxa' })).toBeTruthy()
  })

  it('auditor lê a taxa sem ações de escrita', async () => {
    await renderCosting(<OverheadScreen />, {
      permissions: AUDITOR,
      overheadRateGateway: createFakeOverheadRateGateway({
        getEffectiveOverheadRate: overheadOk({ date: '2026-12-19', rate: null }),
      }),
    })
    await screen.findByText('Nenhuma taxa de overhead vigente.')
    expect(screen.queryByRole('button', { name: 'Incluir taxa' })).toBeNull()
  })

  it.each([
    ['inventory_manager', INVENTORY_MANAGER],
    ['catalog_manager', CATALOG_MANAGER],
    ['materials_manager', MATERIALS_MANAGER],
    ['procurement_manager', PROCUREMENT_MANAGER],
  ])('%s: acesso negado e nenhuma consulta de overhead', async (_, permissions) => {
    const overheadRateGateway = createFakeOverheadRateGateway()
    await renderCosting(<OverheadScreen />, { permissions, overheadRateGateway })
    expect(await screen.findByRole('heading', NO_PERMISSION)).toBeTruthy()
    expect(overheadRateGateway.calls.listOverheadRates).toHaveLength(0)
    expect(overheadRateGateway.calls.getEffectiveOverheadRate).toHaveLength(0)
  })
})

describe('página inicial da área "Custos"', () => {
  it('owner e auditor veem estoque valorizado e taxa de overhead', async () => {
    for (const permissions of [OWNER, AUDITOR]) {
      cleanup()
      await renderCosting(<CostsHomeScreen />, { permissions })
      expect(await screen.findByRole('link', { name: /Taxa de overhead/ })).toBeTruthy()
      expect(screen.getByRole('link', { name: /Estoque valorizado/ })).toBeTruthy()
    }
  })

  it('inventory_manager vê só o estoque valorizado', async () => {
    await renderCosting(<CostsHomeScreen />, { permissions: INVENTORY_MANAGER })
    expect(await screen.findByRole('link', { name: /Estoque valorizado/ })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Taxa de overhead/ })).toBeNull()
  })

  it.each([
    ['catalog_manager', CATALOG_MANAGER],
    ['materials_manager', MATERIALS_MANAGER],
    ['procurement_manager', PROCUREMENT_MANAGER],
  ])('%s: acesso negado', async (_, permissions) => {
    await renderCosting(<CostsHomeScreen />, { permissions })
    expect(await screen.findByRole('heading', NO_PERMISSION)).toBeTruthy()
  })
})
