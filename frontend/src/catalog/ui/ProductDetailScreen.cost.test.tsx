// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { productCostSummary } from '../../costing/application/testing/costingFixtures'
import {
  createFakeVariantCostGateway,
  okResult,
} from '../../costing/application/testing/fakeVariantCostGateway'
import {
  ALL,
  COSTING_READ,
  PRODUCT_ID,
  renderCosting,
  resetNavigation,
  VARIANT_ID,
  type CostingNavigation,
} from '../../costing/ui/testing/renderCosting'
import { ProductDetailScreen } from './ProductDetailScreen'

const navigation = vi.hoisted((): CostingNavigation => ({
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

beforeEach(() => resetNavigation(navigation, { produtoId: PRODUCT_ID, varianteId: '' }))
afterEach(cleanup)

const section = () => screen.getByRole('region', { name: 'Variantes' })

describe('ProductDetailScreen — coluna Custo', () => {
  it('com costing.read mostra o link "Custo de {SKU}" de cada variante, sem consulta por variante', async () => {
    const variantCostGateway = createFakeVariantCostGateway()
    await renderCosting(<ProductDetailScreen />, {
      variantCostGateway,
      permissions: COSTING_READ,
    })
    const table = await within(await screen.findByRole('region', { name: 'Variantes' })).findByRole(
      'table',
    )
    expect(within(table).getByRole('columnheader', { name: 'Custo' })).toBeTruthy()
    const link = within(table).getByRole('link', { name: 'Custo de CAM-AZUL-M' })
    expect(link.getAttribute('href')).toBe(`/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/custo`)
    expect(variantCostGateway.calls.getVariantCost).toHaveLength(0)
    expect(variantCostGateway.calls.listStandardCosts).toHaveLength(0)
  })

  it('sem costing.read não há coluna, link nem consulta de custeio', async () => {
    const variantCostGateway = createFakeVariantCostGateway()
    await renderCosting(<ProductDetailScreen />, {
      variantCostGateway,
      permissions: ['catalog.products.read'],
    })
    await screen.findByText('CAM-AZUL-M')
    expect(within(section()).queryByRole('columnheader', { name: 'Custo' })).toBeNull()
    expect(screen.queryByRole('link', { name: /^Custo de/ })).toBeNull()
    for (const calls of Object.values(variantCostGateway.calls)) expect(calls).toHaveLength(0)
  })

  it('a coluna Custo vem depois de Ficha técnica e antes de Estado', async () => {
    await renderCosting(<ProductDetailScreen />, {
      permissions: [...ALL, 'inventory.stock.read', 'engineering.read'],
      variantCostGateway: createFakeVariantCostGateway({
        getProductCostSummary: okResult(
          // resumo vazio: só interessa a ordem das colunas
          {
            productId: PRODUCT_ID,
            referenceDate: '2026-12-19',
            variants: [],
            minEstimatedCost: null,
            maxEstimatedCost: null,
            minStandardCost: null,
            maxStandardCost: null,
            incompleteCount: 0,
            withoutSpecificationCount: 0,
            withoutStandardCount: 0,
            truncated: false,
          },
        ),
      }),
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
      'Estado',
      'Ações',
    ])
  })
  it('com todas as colunas, as células da linha não repetem a key do React', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      await renderCosting(<ProductDetailScreen />, {
        permissions: [...ALL, 'inventory.stock.read', 'engineering.read'],
      })
      await screen.findByText('CAM-AZUL-M')
      const duplicateKeyErrors = consoleError.mock.calls.filter((args) =>
        String(args[0]).includes('two children with the same key'),
      )
      expect(duplicateKeyErrors).toHaveLength(0)
    } finally {
      consoleError.mockRestore()
    }
  })
})

describe('ProductDetailScreen — seção "Custo do produto"', () => {
  it('com costing.read monta a seção e consulta o resumo uma vez', async () => {
    const variantCostGateway = createFakeVariantCostGateway({
      getProductCostSummary: okResult(productCostSummary()),
    })
    await renderCosting(<ProductDetailScreen />, {
      variantCostGateway,
      permissions: COSTING_READ,
    })
    const region = await screen.findByRole('region', { name: 'Custo do produto' })
    expect(await within(region).findByRole('table', { name: 'Custo por variante' })).toBeTruthy()
    expect(variantCostGateway.calls.getProductCostSummary).toHaveLength(1)
    expect(variantCostGateway.calls.getProductCostSummary[0][0]).toBe(PRODUCT_ID)
  })

  it('sem costing.read não monta a seção e não consulta o resumo', async () => {
    const variantCostGateway = createFakeVariantCostGateway()
    await renderCosting(<ProductDetailScreen />, {
      variantCostGateway,
      permissions: ['catalog.products.read'],
    })
    await screen.findByText('CAM-AZUL-M')
    expect(screen.queryByRole('region', { name: 'Custo do produto' })).toBeNull()
    expect(variantCostGateway.calls.getProductCostSummary).toHaveLength(0)
  })
})
