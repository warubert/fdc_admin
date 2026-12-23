// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  PRODUCT_ID,
  productCostSummary,
  VARIANT_ID,
  variantCostRow,
} from '../application/testing/costingFixtures'
import {
  createFakeVariantCostGateway,
  failResult,
  okResult,
} from '../application/testing/fakeVariantCostGateway'
import type { ProductCostSummary } from '../domain/variantCost'
import { ProductCostSummarySection } from './ProductCostSummarySection'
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

const render = (summary: ProductCostSummary) =>
  renderCosting(<ProductCostSummarySection productId={PRODUCT_ID} />, {
    permissions: COSTING_READ,
    variantCostGateway: createFakeVariantCostGateway({
      getProductCostSummary: okResult(summary),
    }),
  })

const section = () => screen.findByRole('region', { name: 'Custo do produto' })

describe('ProductCostSummarySection', () => {
  it('mostra as faixas com seis casas e a tabela por variante', async () => {
    await render(
      productCostSummary({
        minEstimatedCost: '10.000000',
        maxEstimatedCost: '19.100000',
        minStandardCost: '9.500000',
        maxStandardCost: '18.000000',
        variants: [
          variantCostRow(),
          variantCostRow({
            variantId: '22222222-2222-4222-8222-aaaaaaaaaaaa',
            sku: 'CAM-G',
            variantStatus: 'archived',
            estimateStatus: 'incomplete',
            estimatedCost: null,
            standardCost: null,
            price: null,
            estimatedMargin: { amount: null, percent: null },
            standardMargin: { amount: null, percent: null },
          }),
        ],
        incompleteCount: 1,
      }),
    )
    const region = await section()
    expect(within(region).getByText('Custo estimado: de R$ 10,000000 a R$ 19,100000')).toBeTruthy()
    expect(within(region).getByText('Custo padrão: de R$ 9,500000 a R$ 18,000000')).toBeTruthy()
    expect(within(region).getByText('1 com custo incompleto')).toBeTruthy()
    const table = within(region).getByRole('table', { name: 'Custo por variante' })
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual([
      'SKU',
      'Situação',
      'Custo estimado',
      'Custo padrão',
      'Preço',
      'Margem estimada',
      'Margem padrão',
    ])
    const [first, second] = within(table).getAllByRole('row').slice(1)
    expect(
      within(first)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual([
      'CAM-P',
      'Completo',
      'R$ 19,100000',
      'R$ 19,100000',
      'R$ 50,00',
      'R$ 30,90 · 61,80 %',
      'R$ 30,90 · 61,80 %',
    ])
    expect(within(first).getByRole('link', { name: 'CAM-P' }).getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/custo`,
    )
    expect(
      within(second)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual([
      'CAM-G (arquivada)',
      'Incompleto',
      'Indisponível',
      'Sem padrão',
      'Sem preço',
      'Indisponível',
      'Indisponível',
    ])
    for (const cell of within(table).getAllByRole('cell')) {
      expect(cell.getAttribute('data-label')).toBeTruthy()
    }
  })

  it('faixas ausentes mostram "Indisponível", nunca zero', async () => {
    await render(
      productCostSummary({
        minEstimatedCost: null,
        maxEstimatedCost: null,
        minStandardCost: null,
        maxStandardCost: null,
        variants: [],
      }),
    )
    const region = await section()
    expect(within(region).getByText('Custo estimado: Indisponível')).toBeTruthy()
    expect(within(region).getByText('Custo padrão: Indisponível')).toBeTruthy()
  })

  it('mostra as contagens de sem ficha e sem padrão e a situação "Sem ficha vigente"', async () => {
    await render(
      productCostSummary({
        withoutSpecificationCount: 2,
        withoutStandardCount: 3,
        variants: [
          variantCostRow({
            estimateStatus: 'no_current_specification',
            estimatedCost: null,
            estimatedMargin: { amount: null, percent: null },
          }),
        ],
      }),
    )
    const region = await section()
    expect(within(region).getByText('2 sem ficha vigente')).toBeTruthy()
    expect(within(region).getByText('3 sem custo padrão')).toBeTruthy()
    expect(within(region).queryByText(/com custo incompleto/)).toBeNull()
    expect(within(region).getByText('Sem ficha vigente')).toBeTruthy()
  })

  it('margem só com valor mostra o percentual indisponível', async () => {
    await render(
      productCostSummary({
        variants: [variantCostRow({ estimatedMargin: { amount: '-19.10', percent: null } })],
      }),
    )
    const region = await section()
    expect(within(region).getByText('−R$ 19,10 · Indisponível')).toBeTruthy()
  })

  it('resumo truncado avisa que considera só as 100 primeiras variantes', async () => {
    await render(productCostSummary({ truncated: true }))
    const region = await section()
    expect(
      within(region).getByText('O resumo considera só as 100 primeiras variantes.'),
    ).toBeTruthy()
  })

  it('sem variantes e não truncado não mostra aviso', async () => {
    await render(productCostSummary({ variants: [] }))
    const region = await section()
    expect(within(region).queryByText(/100 primeiras/)).toBeNull()
  })

  it('mostra "Carregando custo do produto…" enquanto consulta', async () => {
    const pending = deferred<Result<ProductCostSummary>>()
    await renderCosting(<ProductCostSummarySection productId={PRODUCT_ID} />, {
      permissions: COSTING_READ,
      variantCostGateway: createFakeVariantCostGateway({
        getProductCostSummary: () => pending.promise,
      }),
    })
    expect(await screen.findByText('Carregando custo do produto…')).toBeTruthy()
  })

  it('na falha mostra mensagem própria e "Tentar de novo" refaz a consulta', async () => {
    const variantCostGateway = createFakeVariantCostGateway({
      getProductCostSummary: failResult('unexpected'),
    })
    const { user } = await renderCosting(<ProductCostSummarySection productId={PRODUCT_ID} />, {
      permissions: COSTING_READ,
      variantCostGateway,
    })
    expect((await screen.findByRole('alert')).textContent).toBe('Custo do produto indisponível.')
    variantCostGateway.respond('getProductCostSummary', okResult(productCostSummary()))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(await screen.findByRole('table', { name: 'Custo por variante' })).toBeTruthy()
    expect(variantCostGateway.calls.getProductCostSummary).toHaveLength(2)
  })
})
