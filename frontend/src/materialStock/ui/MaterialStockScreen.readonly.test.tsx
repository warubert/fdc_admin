// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { MATERIAL_ID } from '../../materials/application/testing/fakeMaterialGateway'
import {
  resetNavigation,
  type MaterialsNavigation,
} from '../../materials/ui/testing/renderMaterials'
import {
  createFakeMaterialStockGateway,
  materialMovement,
} from '../application/testing/fakeMaterialStockGateway'
import { renderMaterialStockScreen, STOCK_READ } from './testing/renderMaterialStock'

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

const gateway = () =>
  createFakeMaterialStockGateway({
    getBalance: okResult({ materialId: MATERIAL_ID, quantity: '12.5', unit: 'm' as const }),
    listMovements: okResult([materialMovement({ note: 'Contagem' })]),
  })

async function expectReadOnlyView(permissions: string[]) {
  const stock = gateway()
  await renderMaterialStockScreen({ materialStockGateway: stock, permissions })
  expect(await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })).toBeTruthy()
  await screen.findByText('Contagem')
  await waitFor(() =>
    expect(within(screen.getByText('Saldo atual').parentElement!).getByText('12,5 m')).toBeTruthy(),
  )
  expect(screen.queryByRole('button', { name: 'Registrar movimento' })).toBeNull()
  expect(screen.queryByRole('textbox', { name: /Custo unitário/ })).toBeNull()
}

describe('MaterialStockScreen — somente leitura', () => {
  it('auditoria (leitura sem ajuste) vê saldo e histórico, sem registrar nem custo', async () => {
    await expectReadOnlyView(STOCK_READ)
  })
})

describe('MaterialStockScreen — acesso negado', () => {
  it('sem inventory.stock.read: acesso negado e nenhuma chamada de estoque', async () => {
    const stock = gateway()
    const { materialGateway } = await renderMaterialStockScreen({
      materialStockGateway: stock,
      permissions: ['materials.read', 'inventory.stock.adjust'],
    })
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(stock.calls.getBalance).toHaveLength(0)
    expect(stock.calls.listMovements).toHaveLength(0)
    expect(materialGateway.calls.get).toHaveLength(0)
  })

  it('sem materials.read: acesso negado e nenhuma consulta', async () => {
    const stock = gateway()
    const { materialGateway } = await renderMaterialStockScreen({
      materialStockGateway: stock,
      permissions: ['inventory.stock.read'],
    })
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
    expect(stock.calls.getBalance).toHaveLength(0)
    expect(materialGateway.calls.get).toHaveLength(0)
  })
})
