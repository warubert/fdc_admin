// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { createFakeValuationGateway } from '../../valuation/application/testing/fakeValuationGateway'
import {
  MATERIAL_ID,
  MATERIAL_READ,
  MATERIAL_WRITE,
  renderValuation,
  resetNavigation,
  type ValuationNavigation,
} from '../../valuation/ui/testing/renderValuation'
import { createFakeMaterialStockGateway } from '../application/testing/fakeMaterialStockGateway'
import { MaterialStockScreen } from './MaterialStockScreen'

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

beforeEach(() => resetNavigation(navigation, { page: 'material' }))
afterEach(cleanup)

async function record(user: Awaited<ReturnType<typeof renderValuation>>['user']) {
  await user.click(await screen.findByRole('button', { name: 'Registrar movimento' }))
  await user.type(screen.getByRole('textbox', { name: 'Quantidade' }), '1,5')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Motivo' }), 'opening_stock')
  await user.click(screen.getByRole('button', { name: 'Registrar' }))
}

describe('MaterialStockScreen — seção "Valorização"', () => {
  it('monta a seção abaixo do histórico com estoque + custo', async () => {
    const gw = createFakeValuationGateway()
    await renderValuation(<MaterialStockScreen />, {
      permissions: MATERIAL_READ,
      valuationGateway: gw,
    })
    const section = await screen.findByRole('region', { name: 'Valorização' })
    const movements = await screen.findByRole('heading', { name: 'Movimentos' })
    expect(
      movements.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(await within(section).findByText('R$ 31,25')).toBeTruthy()
    expect(gw.calls.getItemValuation[0].slice(0, 2)).toEqual(['material', MATERIAL_ID])
  })

  it('sem inventory.costs.read: sem seção e sem consulta de valorização', async () => {
    const gw = createFakeValuationGateway()
    await renderValuation(<MaterialStockScreen />, {
      permissions: ['materials.read', 'inventory.stock.read'],
      valuationGateway: gw,
    })
    await screen.findByRole('heading', { name: 'Movimentos' })
    expect(screen.queryByRole('region', { name: 'Valorização' })).toBeNull()
    expect(gw.calls.getItemValuation).toHaveLength(0)
    expect(gw.calls.listValuationEntries).toHaveLength(0)
  })

  it('só com custo, sem inventory.stock.read: acesso negado e sem consulta', async () => {
    const gw = createFakeValuationGateway()
    await renderValuation(<MaterialStockScreen />, {
      permissions: ['materials.read', 'inventory.costs.read'],
      valuationGateway: gw,
    })
    expect(screen.queryByRole('region', { name: 'Valorização' })).toBeNull()
    expect(gw.calls.getItemValuation).toHaveLength(0)
    expect(gw.calls.listValuationEntries).toHaveLength(0)
  })

  it('recarrega a valorização e o histórico após "Movimento registrado."', async () => {
    const gw = createFakeValuationGateway()
    const { user } = await renderValuation(<MaterialStockScreen />, {
      permissions: MATERIAL_WRITE,
      valuationGateway: gw,
    })
    await screen.findByText('R$ 31,25')
    expect(gw.calls.getItemValuation).toHaveLength(1)

    await record(user)
    expect(await screen.findByText('Movimento registrado.')).toBeTruthy()
    await waitFor(() => expect(gw.calls.getItemValuation).toHaveLength(2))
    expect(gw.calls.listValuationEntries).toHaveLength(2)
    expect(gw.calls.listValuationEntries[1][2]).toEqual({ limit: 25, offset: 0 })
  })

  it('resultado incerto do movimento também confere a valorização', async () => {
    const gw = createFakeValuationGateway()
    const { user } = await renderValuation(<MaterialStockScreen />, {
      permissions: MATERIAL_WRITE,
      valuationGateway: gw,
      materialStockGateway: createFakeMaterialStockGateway({ record: failResult('network') }),
    })
    await screen.findByText('R$ 31,25')
    await record(user)
    await waitFor(() => expect(gw.calls.getItemValuation).toHaveLength(2))
  })
})
