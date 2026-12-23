// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failResult } from '../../catalog/application/testing/fakeCategoryGateway'
import { createFakeValuationGateway } from '../../valuation/application/testing/fakeValuationGateway'
import {
  renderValuation,
  resetNavigation,
  VARIANT_ID,
  VARIANT_READ,
  VARIANT_WRITE,
  type ValuationNavigation,
} from '../../valuation/ui/testing/renderValuation'
import { createFakeStockGateway } from '../application/testing/fakeStockGateway'
import { VariantStockScreen } from './VariantStockScreen'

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

beforeEach(() => resetNavigation(navigation, { page: 'variant' }))
afterEach(cleanup)

async function record(user: Awaited<ReturnType<typeof renderValuation>>['user']) {
  await user.click(await screen.findByRole('button', { name: 'Registrar movimento' }))
  await user.type(screen.getByRole('textbox', { name: 'Quantidade' }), '10')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Motivo' }), 'opening_stock')
  await user.click(screen.getByRole('button', { name: 'Registrar' }))
}

describe('VariantStockScreen — seção "Valorização"', () => {
  it('monta a seção abaixo do histórico com estoque + custo', async () => {
    const gw = createFakeValuationGateway()
    await renderValuation(<VariantStockScreen />, {
      permissions: VARIANT_READ,
      valuationGateway: gw,
    })
    const section = await screen.findByRole('region', { name: 'Valorização' })
    const movements = await screen.findByRole('heading', { name: 'Movimentos' })
    expect(
      movements.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(await within(section).findByText('R$ 120,00')).toBeTruthy()
    expect(gw.calls.getItemValuation[0].slice(0, 2)).toEqual(['variant', VARIANT_ID])
  })

  it('sem inventory.costs.read: sem seção e sem consulta de valorização', async () => {
    const gw = createFakeValuationGateway()
    await renderValuation(<VariantStockScreen />, {
      permissions: ['catalog.products.read', 'inventory.stock.read'],
      valuationGateway: gw,
    })
    await screen.findByText('Saldo atual')
    await screen.findByText('Nenhum movimento registrado.')
    expect(screen.queryByRole('region', { name: 'Valorização' })).toBeNull()
    expect(gw.calls.getItemValuation).toHaveLength(0)
    expect(gw.calls.listValuationEntries).toHaveLength(0)
  })

  it('só com custo, sem inventory.stock.read: acesso negado e sem consulta', async () => {
    const gw = createFakeValuationGateway()
    await renderValuation(<VariantStockScreen />, {
      permissions: ['catalog.products.read', 'inventory.costs.read'],
      valuationGateway: gw,
    })
    expect(screen.queryByRole('region', { name: 'Valorização' })).toBeNull()
    expect(gw.calls.getItemValuation).toHaveLength(0)
    expect(gw.calls.listValuationEntries).toHaveLength(0)
  })

  it('recarrega a valorização e o histórico após "Movimento registrado."', async () => {
    const gw = createFakeValuationGateway()
    const { user } = await renderValuation(<VariantStockScreen />, {
      permissions: VARIANT_WRITE,
      valuationGateway: gw,
    })
    await screen.findByText('R$ 120,00')
    expect(gw.calls.getItemValuation).toHaveLength(1)
    expect(gw.calls.listValuationEntries).toHaveLength(1)

    await record(user)
    expect(await screen.findByText('Movimento registrado.')).toBeTruthy()
    await waitFor(() => expect(gw.calls.getItemValuation).toHaveLength(2))
    expect(gw.calls.listValuationEntries).toHaveLength(2)
    expect(gw.calls.listValuationEntries[1][2]).toEqual({ limit: 25, offset: 0 })
  })

  it('resultado incerto do movimento também confere a valorização', async () => {
    const gw = createFakeValuationGateway()
    const { user } = await renderValuation(<VariantStockScreen />, {
      permissions: VARIANT_WRITE,
      valuationGateway: gw,
      stockGateway: createFakeStockGateway({ record: failResult('network') }),
    })
    await screen.findByText('R$ 120,00')
    await record(user)
    await waitFor(() => expect(gw.calls.getItemValuation).toHaveLength(2))
  })
})
