// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { okResult as catalogOk } from '../../catalog/application/testing/fakeCategoryGateway'
import {
  createFakeVariantGateway,
  variant,
} from '../../catalog/application/testing/fakeVariantGateway'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import {
  PRODUCT_ID,
  standardCost,
  STANDARD_COST_ID,
  VARIANT_ID,
} from '../application/testing/costingFixtures'
import {
  createFakeVariantCostGateway,
  failResult,
  okResult,
} from '../application/testing/fakeVariantCostGateway'
import type { StandardCost } from '../domain/variantCost'
import { StandardCostScreen } from './StandardCostScreen'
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

beforeEach(() => resetNavigation(navigation, { padraoId: STANDARD_COST_ID }))
afterEach(cleanup)

const UNAVAILABLE = 'Este custo padrão não está disponível.'

const render = (standard: StandardCost, options: Parameters<typeof renderCosting>[1] = {}) =>
  renderCosting(<StandardCostScreen />, {
    permissions: COSTING_READ,
    variantCostGateway: createFakeVariantCostGateway({ getStandardCost: okResult(standard) }),
    ...options,
  })

describe('StandardCostScreen', () => {
  it('mostra título, instante, ficha, situação, data das taxas e a composição congelada', async () => {
    await render(standardCost({ id: STANDARD_COST_ID }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Custo padrão de CAM-AZUL-M' }),
    ).toBeTruthy()
    expect(screen.getByText(`Fixado em ${formatOccurredAt('2026-12-19T10:00:00Z')}`)).toBeTruthy()
    expect(screen.getByText('Ficha versão 3')).toBeTruthy()
    expect(screen.getByText('Vigente')).toBeTruthy()
    expect(screen.getByText('Taxas de 19/12/2026')).toBeTruthy()
    expect(screen.getByText('Custo padrão: R$ 19,100000')).toBeTruthy()
    expect(screen.getByRole('table', { name: 'Materiais e embalagens' })).toBeTruthy()
    const operations = screen.getByRole('table', { name: 'Operações' })
    const [row] = within(operations).getAllByRole('row').slice(1)
    const cells = within(row)
      .getAllByRole('cell')
      .map((cell) => cell.textContent)
    // taxas aplicadas: início da vigência e composição da máquina
    expect(cells[8]).toContain('desde 01/01/2026')
    expect(cells[8]).toContain('depreciação 1,000000')
    expect(cells[8]).toContain('energia 2,000000')
    expect(cells[8]).toContain('manutenção 0,500000')
    expect(screen.queryByText('Pendências')).toBeNull()
    expect(screen.getByRole('link', { name: /Voltar ao custo/ }).getAttribute('href')).toBe(
      `/produtos/${PRODUCT_ID}/variantes/${VARIANT_ID}/custo`,
    )
  })

  it('padrão substituído e ficha que não é mais a vigente', async () => {
    await render(
      standardCost({
        isCurrent: false,
        specificationVersionIsCurrent: false,
        specificationVersionNumber: 2,
      }),
    )
    expect(await screen.findByText('Substituído')).toBeTruthy()
    expect(screen.queryByText('Vigente')).toBeNull()
    expect(screen.getByText('Ficha versão 2 (não é mais a vigente)')).toBeTruthy()
  })

  it('padrão de outra variante: indisponível', async () => {
    await render(standardCost({ variantId: '99999999-9999-4999-8999-999999999999' }))
    expect(await screen.findByRole('heading', { name: UNAVAILABLE })).toBeTruthy()
    expect(screen.queryByText(/Custo padrão: /)).toBeNull()
  })

  it('404: indisponível', async () => {
    await renderCosting(<StandardCostScreen />, {
      permissions: COSTING_READ,
      variantCostGateway: createFakeVariantCostGateway({
        getStandardCost: failResult('not_found'),
      }),
    })
    expect(await screen.findByRole('heading', { name: UNAVAILABLE })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar aos produtos' })).toBeTruthy()
  })

  it('falha: mensagem própria e nova tentativa', async () => {
    const variantCostGateway = createFakeVariantCostGateway({
      getStandardCost: failResult('unexpected'),
    })
    const { user } = await renderCosting(<StandardCostScreen />, {
      permissions: COSTING_READ,
      variantCostGateway,
    })
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Não foi possível carregar. Tente novamente.',
    )
    variantCostGateway.respond('getStandardCost', okResult(standardCost()))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Custo padrão: R$ 19,100000')).toBeTruthy()
  })

  it('sem costing.read: acesso negado e nenhuma consulta de custeio', async () => {
    const variantCostGateway = createFakeVariantCostGateway()
    await renderCosting(<StandardCostScreen />, {
      permissions: ['catalog.products.read'],
      variantCostGateway,
    })
    expect(await screen.findByText(/Você não tem permissão para acessar esta área/)).toBeTruthy()
    for (const calls of Object.values(variantCostGateway.calls)) expect(calls).toHaveLength(0)
  })

  it.each([
    ['padrão fora do formato', { padraoId: 'abc' }],
    ['variante fora do formato', { varianteId: 'abc', padraoId: STANDARD_COST_ID }],
  ])('%s: indisponível, sem consulta', async (_name, ids) => {
    resetNavigation(navigation, ids)
    const variantCostGateway = createFakeVariantCostGateway()
    await renderCosting(<StandardCostScreen />, { permissions: COSTING_READ, variantCostGateway })
    expect(await screen.findByRole('heading', { name: UNAVAILABLE })).toBeTruthy()
    for (const calls of Object.values(variantCostGateway.calls)) expect(calls).toHaveLength(0)
  })

  it('variante de outro produto: indisponível, sem consulta do padrão', async () => {
    const variantCostGateway = createFakeVariantCostGateway()
    await renderCosting(<StandardCostScreen />, {
      permissions: COSTING_READ,
      variantCostGateway,
      variantGateway: createFakeVariantGateway({
        list: catalogOk([variant({ id: '99999999-9999-4999-8999-999999999999' })]),
      }),
    })
    expect(await screen.findByRole('heading', { name: UNAVAILABLE })).toBeTruthy()
    expect(variantCostGateway.calls.getStandardCost).toHaveLength(0)
  })
})
