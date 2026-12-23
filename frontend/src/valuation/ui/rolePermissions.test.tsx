// @vitest-environment jsdom
// Visibilidade por permissão dos perfis na valorização de estoque (ADR-018, ADR-003).
import { cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createFakeValuationGateway,
  MATERIAL_ID,
} from '../application/testing/fakeValuationGateway'
import { ItemValuationSection } from './ItemValuationSection'
import {
  renderValuation,
  resetNavigation,
  type ValuationNavigation,
} from './testing/renderValuation'
import { StockValuationScreen } from './StockValuationScreen'

const OWNER = [
  'catalog.products.read',
  'materials.read',
  'resources.read',
  'costing.read',
  'costing.manage',
  'inventory.costs.read',
  'inventory.stock.read',
  'inventory.stock.adjust',
]
const PRODUCTION_MANAGER = OWNER
const AUDITOR = OWNER.filter(
  (permission) => permission !== 'costing.manage' && permission !== 'inventory.stock.adjust',
)
const INVENTORY_MANAGER = [
  'catalog.products.read',
  'materials.read',
  'inventory.stock.read',
  'inventory.stock.adjust',
  'inventory.costs.read',
]
const CATALOG_MANAGER = ['catalog.products.read', 'catalog.products.write']
const MATERIALS_MANAGER = ['materials.read', 'materials.manage', 'inventory.stock.read']
const PROCUREMENT_MANAGER = ['materials.read', 'inventory.stock.adjust', 'inventory.costs.read']

const navigation = vi.hoisted((): ValuationNavigation => ({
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

beforeEach(() => resetNavigation(navigation))
afterEach(cleanup)

const NO_PERMISSION = { name: 'Você não tem permissão para acessar esta área.' }
const section = () => <ItemValuationSection itemKind="material" itemId={MATERIAL_ID} />

describe('seção "Valorização"', () => {
  it.each([
    ['owner', OWNER],
    ['production_manager', PRODUCTION_MANAGER],
    ['inventory_manager', INVENTORY_MANAGER],
  ])('%s vê a valorização e a reavaliação', async (_, permissions) => {
    await renderValuation(section(), { permissions })
    expect(await screen.findByRole('button', { name: 'Reavaliar' })).toBeTruthy()
  })

  it('auditor lê sem ações de escrita', async () => {
    await renderValuation(section(), { permissions: AUDITOR })
    await screen.findByText('R$ 31,25')
    expect(screen.queryByRole('button', { name: 'Reavaliar' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Valorizar saldo' })).toBeNull()
  })

  it.each([
    ['catalog_manager', CATALOG_MANAGER],
    ['materials_manager', MATERIALS_MANAGER],
    ['procurement_manager', PROCUREMENT_MANAGER],
  ])('%s: nada é exibido nem consultado', async (_, permissions) => {
    const valuationGateway = createFakeValuationGateway()
    const { container } = await renderValuation(section(), { permissions, valuationGateway })
    expect(container.textContent).toBe('')
    expect(valuationGateway.calls.getItemValuation).toHaveLength(0)
    expect(valuationGateway.calls.listValuationEntries).toHaveLength(0)
  })
})

describe('estoque valorizado da loja', () => {
  it.each([
    ['owner', OWNER],
    ['production_manager', PRODUCTION_MANAGER],
    ['auditor', AUDITOR],
    ['inventory_manager', INVENTORY_MANAGER],
  ])('%s vê os totais', async (_, permissions) => {
    await renderValuation(<StockValuationScreen />, { permissions })
    expect(await screen.findByText(/Valor total em estoque/)).toBeTruthy()
  })

  it.each([
    ['catalog_manager', CATALOG_MANAGER],
    ['materials_manager', MATERIALS_MANAGER],
    ['procurement_manager', PROCUREMENT_MANAGER],
  ])('%s: acesso negado e nenhuma consulta', async (_, permissions) => {
    const valuationGateway = createFakeValuationGateway()
    await renderValuation(<StockValuationScreen />, { permissions, valuationGateway })
    expect(await screen.findByRole('heading', NO_PERMISSION)).toBeTruthy()
    expect(valuationGateway.calls.listValuation).toHaveLength(0)
  })
})
