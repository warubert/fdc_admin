// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { deferred, ok } from '../../identity/application/testing/fakeIdentityGateway'
import { MATERIAL_ID } from '../../materials/application/testing/fakeMaterialGateway'
import {
  resetNavigation,
  type MaterialsNavigation,
} from '../../materials/ui/testing/renderMaterials'
import { renderWithTwoStores, switchToBeta, twoStores } from '../../materials/ui/testing/twoStores'
import type { Result } from '../application/ports'
import {
  createFakeMaterialStockGateway,
  materialAvailability,
  materialMovement,
} from '../application/testing/fakeMaterialStockGateway'
import type { MaterialBalance, MaterialMovement } from '../domain/materialStock'
import { initialMaterialStockState } from '../state/materialStockSlice'
import { MaterialStockScreen } from './MaterialStockScreen'
import { STOCK_ADJUST, STOCK_READ } from './testing/renderMaterialStock'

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

const render = (
  materialStockGateway: ReturnType<typeof createFakeMaterialStockGateway>,
  betaPermissions?: string[],
) =>
  renderWithTwoStores(<MaterialStockScreen />, {
    materialStockGateway,
    permissions: STOCK_ADJUST,
    ...(betaPermissions ? { betaPermissions } : {}),
  })

describe('MaterialStockScreen — troca de loja', () => {
  it('consultas pendentes da loja anterior são descartadas e a página volta à lista', async () => {
    const balance = deferred<Result<MaterialBalance>>()
    const list = deferred<Result<MaterialMovement[]>>()
    const stock = createFakeMaterialStockGateway({
      getBalance: () => balance.promise,
      listMovements: () => list.promise,
    })
    const { user, store } = await render(stock)
    await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })
    await waitFor(() => expect(stock.calls.listMovements).toHaveLength(1))
    const balanceCalls = stock.calls.getBalance.length

    await switchToBeta(user)
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/materiais'))
    await act(async () => {
      balance.resolve(okResult({ materialId: MATERIAL_ID, quantity: '99', unit: 'm' as const }))
      list.resolve(okResult([materialMovement({ note: 'Da loja Alfa' })]))
    })
    expect(screen.queryByText('Tecido algodão')).toBeNull()
    expect(screen.queryByText('99 m')).toBeNull()
    expect(screen.queryByText('Da loja Alfa')).toBeNull()
    expect(store.getState().materialStock).toEqual(initialMaterialStockState)
    expect(stock.calls.getBalance.length).toBe(balanceCalls)
    expect(stock.calls.listMovements).toHaveLength(1)
  })

  it('volta à lista quando a nova loja não dá leitura de estoque', async () => {
    const stock = createFakeMaterialStockGateway({
      getBalance: okResult({ materialId: MATERIAL_ID, quantity: '5', unit: 'm' as const }),
    })
    const { user, store, gateway } = await render(stock, ['materials.read'])
    await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })
    gateway.respond('getIdentity', () =>
      ok(twoStores('tenant-b', STOCK_ADJUST, ['materials.read'])),
    )

    await switchToBeta(user)
    await waitFor(() => expect(store.getState().identity.identity?.activeTenantId).toBe('tenant-b'))
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/materiais'))
    expect(screen.queryByText('Tecido algodão')).toBeNull()
  })

  it('volta à lista quando a nova loja só dá leitura de estoque sem materiais', async () => {
    const stock = createFakeMaterialStockGateway()
    const { user, gateway, store } = await render(stock, STOCK_READ.slice(1))
    await screen.findByRole('heading', { level: 1, name: 'Tecido algodão' })
    gateway.respond('getIdentity', () =>
      ok(twoStores('tenant-b', STOCK_ADJUST, STOCK_READ.slice(1))),
    )
    await switchToBeta(user)
    await waitFor(() => expect(store.getState().identity.identity?.activeTenantId).toBe('tenant-b'))
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/materiais'))
  })

  it('diálogo aberto com dados pede confirmação antes de trocar; registro em andamento não aparece depois', async () => {
    const record = deferred<Result<MaterialMovement>>()
    const stock = createFakeMaterialStockGateway({
      getBalance: okResult({ materialId: MATERIAL_ID, quantity: '5', unit: 'm' as const }),
      getAvailability: okResult(materialAvailability()),
      record: () => record.promise,
    })
    const { user, store } = await render(stock)
    await user.click(await screen.findByRole('button', { name: 'Registrar movimento' }))
    await user.type(screen.getByRole('textbox', { name: 'Quantidade' }), '3')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Motivo' }), 'opening_stock')
    await user.click(screen.getByRole('button', { name: 'Registrar' }))
    await waitFor(() => expect(stock.calls.record).toHaveLength(1))

    await switchToBeta(user)
    await user.click(await screen.findByRole('button', { name: 'Descartar alterações' }))
    await act(async () => record.resolve(okResult(materialMovement({ balanceAfter: '8' }))))
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith('/materiais'))
    expect(screen.queryByText('Movimento registrado.')).toBeNull()
    expect(store.getState().materialStock).toEqual(initialMaterialStockState)
  })
})
