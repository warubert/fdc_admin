// @vitest-environment jsdom
// Visibilidade do estoque de materiais por perfil (ADR-003, ADR-007). As listas espelham as
// permissões entregues a cada papel; o painel decide só pelas permissões da sessão. O
// `production_manager` segue a premissa D1 (decisoes-autonomas.md): `materials.read` e
// `inventory.stock.read`, sem `inventory.stock.adjust`.
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import {
  createFakeMaterialGateway,
  MATERIAL_ID,
} from '../../materials/application/testing/fakeMaterialGateway'
import { MaterialDetailScreen } from '../../materials/ui/MaterialDetailScreen'
import {
  renderMaterials,
  resetNavigation,
  type MaterialsNavigation,
} from '../../materials/ui/testing/renderMaterials'
import {
  createFakeMaterialStockGateway,
  materialMovement,
} from '../application/testing/fakeMaterialStockGateway'
import { MaterialStockScreen } from './MaterialStockScreen'
import { withCm } from './testing/renderMaterialStock'

const PROFILES = {
  owner: {
    permissions: [
      'materials.read',
      'materials.manage',
      'inventory.stock.read',
      'inventory.stock.adjust',
      'inventory.costs.read',
    ],
    link: true,
    page: true,
    register: true,
  },
  inventory_manager: {
    permissions: [
      'materials.read',
      'inventory.stock.read',
      'inventory.stock.adjust',
      'inventory.costs.read',
    ],
    link: true,
    page: true,
    register: true,
  },
  auditor: {
    permissions: ['materials.read', 'inventory.stock.read', 'inventory.costs.read'],
    link: true,
    page: true,
    register: false,
  },
  production_manager: {
    permissions: ['materials.read', 'inventory.stock.read'],
    link: true,
    page: true,
    register: false,
  },
  materials_manager: {
    permissions: ['materials.read', 'materials.manage'],
    link: false,
    page: false,
    register: false,
  },
  procurement_manager: {
    permissions: ['materials.read', 'inventory.stock.adjust', 'inventory.costs.read'],
    link: false,
    page: false,
    register: false,
  },
} as const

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

const materialGateway = () => createFakeMaterialGateway({ get: okResult(withCm()) })

describe.each(Object.entries(PROFILES))('perfil %s', (_role, profile) => {
  const permissions = [...profile.permissions]

  it(
    profile.link ? 'vê a ação "Estoque" na página do material' : 'não vê a ação "Estoque"',
    async () => {
      await renderMaterials(<MaterialDetailScreen />, {
        permissions,
        materialGateway: materialGateway(),
      })
      await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })
      expect(!!screen.queryByRole('link', { name: 'Estoque' })).toBe(profile.link)
    },
  )

  it(
    profile.page ? 'acessa a página de estoque' : 'tem a página de estoque negada, sem consultas',
    async () => {
      const stock = createFakeMaterialStockGateway({
        getBalance: okResult({ materialId: MATERIAL_ID, quantity: '5', unit: 'm' as const }),
        listMovements: okResult([materialMovement()]),
      })
      await renderMaterials(<MaterialStockScreen />, {
        permissions,
        materialGateway: materialGateway(),
        materialStockGateway: stock,
      })
      if (profile.page) {
        await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })
        await waitFor(() => expect(stock.calls.getBalance).toHaveLength(1))
        await screen.findByText('Disponibilidade')
        await waitFor(() =>
          expect(!!screen.queryByRole('button', { name: 'Registrar movimento' })).toBe(
            profile.register,
          ),
        )
      } else {
        expect(
          await screen.findByRole('heading', {
            name: 'Você não tem permissão para acessar esta área.',
          }),
        ).toBeTruthy()
        expect(stock.calls.getBalance).toHaveLength(0)
        expect(stock.calls.listMovements).toHaveLength(0)
        expect(stock.calls.getAvailability).toHaveLength(0)
      }
    },
  )
})
