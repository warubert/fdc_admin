// @vitest-environment jsdom
// Visibilidade por permissão dos perfis na área "Materiais" (ADR-003, ADR-007). A lista espelha
// as permissões que o backend entrega a cada papel; o painel decide só pelas permissões da
// sessão, nunca pelo nome do papel.
import { cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { navigationAreas } from '../../identity/domain/navigation'
import type { Membership } from '../../identity/domain/types'
import {
  createFakeMaterialGateway,
  materialDetails,
  MATERIAL_ID,
  okResult,
} from '../application/testing/fakeMaterialGateway'
import { selectCanManageMaterials, selectCanReadMaterials } from '../state/materialSelectors'
import { MaterialDetailScreen } from './MaterialDetailScreen'
import { MaterialsScreen } from './MaterialsScreen'
import {
  renderMaterials,
  resetNavigation,
  type MaterialsNavigation,
} from './testing/renderMaterials'

const MATERIALS_MANAGER = ['materials.read', 'materials.manage', 'inventory.stock.read']
const INVENTORY_MANAGER = [
  'materials.read',
  'inventory.stock.read',
  'inventory.stock.adjust',
  'inventory.costs.read',
  'catalog.products.read',
]
const AUDITOR = ['materials.read', 'catalog.products.read', 'inventory.stock.read']
const PROCUREMENT_MANAGER = ['materials.read', 'inventory.stock.adjust', 'procurement.orders.read']
const PRODUCTION_MANAGER = ['materials.read', 'catalog.products.read', 'production.read']
const CATALOG_MANAGER = ['catalog.products.read', 'catalog.products.write']

const navigation = vi.hoisted((): MaterialsNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/materiais',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { materialId: MATERIAL_ID }))
afterEach(cleanup)

const membership = (role: Membership['role'], permissions: string[]): Membership => ({
  tenantId: 'a',
  name: 'Loja a',
  slug: 'loja-a',
  isOwner: false,
  role,
  permissions,
})

describe('navegação por perfil', () => {
  it.each([
    ['materials_manager', MATERIALS_MANAGER],
    ['inventory_manager', INVENTORY_MANAGER],
    ['auditor', AUDITOR],
    ['procurement_manager', PROCUREMENT_MANAGER],
    ['production_manager', PRODUCTION_MANAGER],
  ] as const)('%s vê "Materiais"', (role, permissions) => {
    const ids = navigationAreas(membership(role, [...permissions])).map((area) => area.id)
    expect(ids).toContain('materials')
  })

  it('catalog_manager não vê "Materiais"', () => {
    const ids = navigationAreas(membership('catalog_manager', CATALOG_MANAGER)).map(
      (area) => area.id,
    )
    expect(ids).not.toContain('materials')
  })
})

describe('permissões por perfil', () => {
  it('materials_manager lê e gere', async () => {
    const { store } = await renderMaterials(<p>painel</p>, { permissions: MATERIALS_MANAGER })
    expect(selectCanReadMaterials(store.getState())).toBe(true)
    expect(selectCanManageMaterials(store.getState())).toBe(true)
  })

  it.each([
    ['inventory_manager', INVENTORY_MANAGER],
    ['auditor', AUDITOR],
    ['procurement_manager', PROCUREMENT_MANAGER],
    ['production_manager', PRODUCTION_MANAGER],
  ])('%s só lê', async (_role, permissions) => {
    const { store } = await renderMaterials(<p>painel</p>, { permissions })
    expect(selectCanReadMaterials(store.getState())).toBe(true)
    expect(selectCanManageMaterials(store.getState())).toBe(false)
  })

  it('catalog_manager não lê nem gere', async () => {
    const { store } = await renderMaterials(<p>painel</p>, { permissions: CATALOG_MANAGER })
    expect(selectCanReadMaterials(store.getState())).toBe(false)
    expect(selectCanManageMaterials(store.getState())).toBe(false)
  })
})

describe('telas por perfil', () => {
  it('auditor vê a página do material sem ações de escrita', async () => {
    await renderMaterials(<MaterialDetailScreen />, {
      permissions: AUDITOR,
      materialGateway: createFakeMaterialGateway({ get: okResult(materialDetails()) }),
    })
    await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Habilitar unidade' })).toBeNull()
  })

  it('catalog_manager não acessa a lista e nada é consultado', async () => {
    const materialGateway = createFakeMaterialGateway()
    await renderMaterials(<MaterialsScreen />, { permissions: CATALOG_MANAGER, materialGateway })
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(materialGateway.calls.list).toHaveLength(0)
  })
})
