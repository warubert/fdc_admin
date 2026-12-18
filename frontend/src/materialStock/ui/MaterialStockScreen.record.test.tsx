// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failResult, okResult } from '../../catalog/application/testing/fakeCategoryGateway'
import {
  createFakeMaterialGateway,
  MATERIAL_ID,
  materialDetails,
} from '../../materials/application/testing/fakeMaterialGateway'
import {
  resetNavigation,
  type MaterialsNavigation,
} from '../../materials/ui/testing/renderMaterials'
import {
  createFakeMaterialStockGateway,
  materialMovement,
  type FakeMaterialStockResponses,
} from '../application/testing/fakeMaterialStockGateway'
import {
  renderMaterialStockScreen,
  STOCK_ADJUST,
  STOCK_READ,
  withCm,
} from './testing/renderMaterialStock'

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

const gateway = (record?: FakeMaterialStockResponses['record']) =>
  createFakeMaterialStockGateway({
    getBalance: (materialId) => okResult({ materialId, quantity: '12.5', unit: 'm' as const }),
    listMovements: okResult([materialMovement()]),
    ...(record ? { record } : {}),
  })

async function open(options: Parameters<typeof renderMaterialStockScreen>[0] = {}) {
  const rendered = await renderMaterialStockScreen({ permissions: STOCK_ADJUST, ...options })
  await rendered.user.click(await screen.findByRole('button', { name: 'Registrar movimento' }))
  return rendered
}

async function submitValid(user: Awaited<ReturnType<typeof open>>['user']) {
  await user.type(screen.getByRole('textbox', { name: 'Quantidade' }), '1,5')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Motivo' }), 'opening_stock')
  await user.click(screen.getByRole('button', { name: 'Registrar' }))
}

describe('MaterialStockScreen — ação de registrar', () => {
  it('só com inventory.stock.adjust', async () => {
    await renderMaterialStockScreen({
      permissions: STOCK_READ,
      materialStockGateway: gateway(),
    })
    await waitFor(() =>
      expect(
        within(screen.getByText('Saldo atual').parentElement!).getByText('12,5 m'),
      ).toBeTruthy(),
    )
    expect(screen.queryByRole('button', { name: 'Registrar movimento' })).toBeNull()
  })

  it('material inativo mostra o aviso e não a ação', async () => {
    await renderMaterialStockScreen({
      permissions: STOCK_ADJUST,
      materialStockGateway: gateway(),
      materialGateway: createFakeMaterialGateway({
        get: okResult(materialDetails({ status: 'inactive' })),
      }),
    })
    await waitFor(() =>
      expect(
        within(screen.getByText('Saldo atual').parentElement!).getByText('12,5 m'),
      ).toBeTruthy(),
    )
    expect(screen.getByText('Material inativo: reative-o para registrar movimentos.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Registrar movimento' })).toBeNull()
  })

  it('sem saldo pronto a ação não aparece', async () => {
    await renderMaterialStockScreen({
      permissions: STOCK_ADJUST,
      materialStockGateway: createFakeMaterialStockGateway({ getBalance: failResult('network') }),
    })
    await screen.findByText('Saldo indisponível.')
    expect(screen.queryByRole('button', { name: 'Registrar movimento' })).toBeNull()
  })
})

describe('MaterialStockScreen — registro', () => {
  it('sucesso: fecha, anuncia, usa balance_after, recarrega histórico e disponibilidade e devolve o foco', async () => {
    const stock = gateway(
      okResult(materialMovement({ balanceAfter: '14', baseUnit: 'm', inputUnit: 'm' })),
    )
    const { user } = await open({ materialStockGateway: stock })
    const movementCalls = stock.calls.listMovements.length
    const availabilityCalls = stock.calls.getAvailability.length
    await submitValid(user)
    expect(await screen.findByText('Movimento registrado.')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('14 m')).toBeTruthy()
    await waitFor(() => expect(stock.calls.listMovements.length).toBe(movementCalls + 1))
    expect(stock.calls.listMovements.at(-1)?.page).toEqual({ limit: 25, offset: 0 })
    expect(stock.calls.getBalance).toHaveLength(1)
    await waitFor(() => expect(stock.calls.getAvailability.length).toBe(availabilityCalls + 1))
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Registrar movimento' }),
      ),
    )
  })

  it('resultado incerto recarrega saldo, histórico e disponibilidade e mantém o diálogo', async () => {
    const stock = gateway(failResult('network'))
    const { user } = await open({ materialStockGateway: stock })
    await submitValid(user)
    await screen.findByRole('alert')
    await waitFor(() => expect(stock.calls.getBalance).toHaveLength(2))
    expect(stock.calls.listMovements).toHaveLength(2)
    expect(stock.calls.getAvailability).toHaveLength(2)
    expect(screen.getByRole('dialog', { name: 'Registrar movimento' })).toBeTruthy()
  })

  it('validation reconsulta o material', async () => {
    const materialGateway = createFakeMaterialGateway({ get: okResult(withCm()) })
    const { user } = await open({
      materialStockGateway: gateway(failResult('validation')),
      materialGateway,
    })
    expect(materialGateway.calls.get).toHaveLength(1)
    await submitValid(user)
    await screen.findByRole('alert')
    await waitFor(() => expect(materialGateway.calls.get).toHaveLength(2))
  })

  it('not_found fecha o diálogo e anuncia a indisponibilidade', async () => {
    const { user } = await open({ materialStockGateway: gateway(failResult('not_found')) })
    await submitValid(user)
    expect(await screen.findByText('Este material não está mais disponível.')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
