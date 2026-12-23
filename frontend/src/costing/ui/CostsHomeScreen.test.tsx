// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CostsHomeScreen } from './CostsHomeScreen'
import {
  COSTING_READ,
  renderCosting,
  resetNavigation,
  type CostingNavigation,
} from './testing/renderCosting'

const navigation = vi.hoisted((): CostingNavigation => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
  routeParams: {},
  pathname: '/custos',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  useParams: () => navigation.routeParams,
  usePathname: () => navigation.pathname,
}))

beforeEach(() => resetNavigation(navigation, { pathname: '/custos' }))
afterEach(cleanup)

const VALUATION = ['inventory.stock.read', 'inventory.costs.read']

async function render(permissions: string[]) {
  return renderCosting(<CostsHomeScreen />, { permissions })
}

describe('CostsHomeScreen', () => {
  it('com costing.read mostra só "Taxa de overhead"', async () => {
    const { gateway } = await render(COSTING_READ)
    const link = await screen.findByRole('link', { name: /Taxa de overhead/ })
    expect(link.getAttribute('href')).toBe('/custos/overhead')
    expect(screen.queryByRole('link', { name: /Estoque valorizado/ })).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Custos' })).toBeTruthy()
    expect(gateway.calls.getIdentity.length).toBeGreaterThan(0)
  })

  it('com as permissões de valorização mostra só "Estoque valorizado"', async () => {
    await render(VALUATION)
    const link = await screen.findByRole('link', { name: /Estoque valorizado/ })
    expect(link.getAttribute('href')).toBe('/custos/estoque')
    expect(screen.queryByRole('link', { name: /Taxa de overhead/ })).toBeNull()
  })

  it('só inventory.costs.read não basta para o estoque valorizado', async () => {
    await render(['inventory.costs.read'])
    expect(await screen.findByText('Você não tem permissão para acessar esta área.')).toBeTruthy()
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('com as duas áreas mostra os dois cartões', async () => {
    await render([...COSTING_READ, ...VALUATION])
    expect(await screen.findByRole('link', { name: /Estoque valorizado/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Taxa de overhead/ })).toBeTruthy()
  })

  it('sem nenhuma permissão: acesso negado', async () => {
    await render([])
    expect(await screen.findByText('Você não tem permissão para acessar esta área.')).toBeTruthy()
  })

  it('não consulta nada de custo', async () => {
    const { overheadRateGateway, variantCostGateway } = await render([
      ...COSTING_READ,
      ...VALUATION,
    ])
    await screen.findByRole('link', { name: /Taxa de overhead/ })
    expect(overheadRateGateway.calls.listOverheadRates).toHaveLength(0)
    expect(overheadRateGateway.calls.getEffectiveOverheadRate).toHaveLength(0)
    expect(variantCostGateway.calls.getVariantCost).toHaveLength(0)
  })
})

describe('CostsHomeScreen — relatórios', () => {
  const REPORTS = ['costing.read', 'production.read']

  it('com custo e produção mostra os dois cartões dos relatórios', async () => {
    await render(REPORTS)
    const orders = await screen.findByRole('link', { name: /Custo por ordem encerrada/ })
    expect(orders.getAttribute('href')).toBe('/custos/relatorios/ordens')
    expect(screen.getByRole('link', { name: /Custo por variante/ }).getAttribute('href')).toBe(
      '/custos/relatorios/variantes',
    )
  })

  it.each([[['costing.read']], [VALUATION]])(
    '%j: sem cartões de relatório',
    async (permissions) => {
      await render(permissions)
      expect(screen.queryByRole('link', { name: /Custo por ordem encerrada/ })).toBeNull()
      expect(screen.queryByRole('link', { name: /Custo por variante/ })).toBeNull()
    },
  )
})
