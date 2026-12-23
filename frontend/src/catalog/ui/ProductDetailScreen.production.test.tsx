// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeProductionGateway } from '../../production/application/testing/fakeProductionGateway'
import {
  PRODUCT_ID,
  renderProduction,
  resetNavigation,
  VARIANT_ID,
  type ProductionNavigation,
} from '../../production/ui/testing/renderProduction'
import { ProductDetailScreen } from './ProductDetailScreen'

const navigation = vi.hoisted((): ProductionNavigation => ({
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

beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID, pathname: '/produtos' }))
afterEach(cleanup)

const section = () => screen.getByRole('region', { name: 'Variantes' })

describe('ProductDetailScreen — coluna Produção', () => {
  it('com production.read mostra "Produção de {SKU}", sem consulta de produção', async () => {
    const productionGateway = createFakeProductionGateway()
    await renderProduction(<ProductDetailScreen />, {
      productionGateway,
      permissions: ['catalog.products.read', 'production.read'],
    })
    const table = await within(await screen.findByRole('region', { name: 'Variantes' })).findByRole(
      'table',
    )
    expect(within(table).getByRole('columnheader', { name: 'Produção' })).toBeTruthy()
    const link = within(table).getByRole('link', { name: 'Produção de CAM-AZUL-M' })
    expect(link.getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/producao`,
    )
    for (const calls of Object.values(productionGateway.calls)) expect(calls).toHaveLength(0)
  })

  it('sem production.read não há coluna, link nem consulta', async () => {
    const productionGateway = createFakeProductionGateway()
    await renderProduction(<ProductDetailScreen />, {
      productionGateway,
      permissions: ['catalog.products.read', 'production.manage'],
    })
    await screen.findByText('CAM-AZUL-M')
    expect(within(section()).queryByRole('columnheader', { name: 'Produção' })).toBeNull()
    expect(screen.queryByRole('link', { name: /^Produção de/ })).toBeNull()
    for (const calls of Object.values(productionGateway.calls)) expect(calls).toHaveLength(0)
  })

  it('a coluna vem depois de Custo e antes de Estado, sem keys duplicadas', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      await renderProduction(<ProductDetailScreen />, {
        permissions: [
          'catalog.products.read',
          'production.read',
          'costing.read',
          'engineering.read',
          'inventory.stock.read',
        ],
      })
      await screen.findByText('CAM-AZUL-M')
      const headers = within(section())
        .getAllByRole('columnheader')
        .map((header) => header.textContent)
      expect(headers).toEqual([
        'SKU',
        'Opções',
        'Preço',
        'Estoque',
        'Ficha técnica',
        'Custo',
        'Produção',
        'Estado',
      ])
      const keyWarnings = consoleError.mock.calls.filter((call) =>
        String(call[0]).includes('same key'),
      )
      expect(keyWarnings).toEqual([])
    } finally {
      consoleError.mockRestore()
    }
  })
})
