// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reportPage, variantReportRow } from '../application/testing/actualCostFixtures'
import {
  createFakeActualCostGateway,
  failResult,
  okResult,
} from '../application/testing/fakeActualCostGateway'
import { VariantCostReportScreen } from './VariantCostReportScreen'
import {
  PRODUCT_ID,
  renderCosting,
  resetNavigation,
  VARIANT_ID,
  type CostingNavigation,
} from './testing/renderCosting'

const navigation = vi.hoisted((): CostingNavigation => ({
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

const PATH = '/custos/relatorios/variantes'
const PERMISSIONS = ['catalog.products.read', 'costing.read', 'production.read']
const OTHER = '77777777-7777-4777-8777-000000000001'
const OTHER_PRODUCT = '77777777-7777-4777-8777-0000000000a1'
const PERIOD = 'de=2026-11-24&ate=2026-12-23'
const go = (query = '') => resetNavigation(navigation, { query, pathname: PATH })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-23T12:00:00Z'))
  go()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const rows = () => [
  variantReportRow({
    variantId: VARIANT_ID,
    sku: 'CAM-AZUL-M',
    productId: PRODUCT_ID,
    productName: 'Camiseta básica',
  }),
  variantReportRow({
    variantId: OTHER,
    sku: 'CAL-PRETA-40',
    productId: OTHER_PRODUCT,
    productName: 'Calça reta',
    orders: 1,
    incompleteOrders: 0,
    actualTotal: null,
    averageUnitCost: null,
    currentStandardUnitCost: '9.000000',
    varianceTotal: null,
  }),
]
const gateway = (items = rows(), total = items.length) =>
  createFakeActualCostGateway({
    listVariantCostReport: okResult(reportPage(items, { total })),
  })

const render = (actualCostGateway = gateway(), permissions = PERMISSIONS) =>
  renderCosting(<VariantCostReportScreen />, { actualCostGateway, permissions })

const bodyRows = async () =>
  within(await screen.findByRole('table', { name: 'Custo por variante' }))
    .getAllByRole('row')
    .slice(1)
const cells = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent)

describe('relatório de custo por variante', () => {
  it('mostra produto e SKU de cada linha, contagens e valores exatos', async () => {
    await render()
    const [first, second] = await bodyRows()
    expect(cells(first)).toEqual([
      'Camiseta básicaCAM-AZUL-M',
      '3',
      '1 (fora das médias)',
      '20',
      'R$ 200,000000',
      'R$ 10,000000',
      'Indisponível',
      '−R$ 4,000000',
      'Ver ordens',
    ])
    expect(cells(second)).toEqual([
      'Calça retaCAL-PRETA-40',
      '1',
      '0',
      '20',
      'Indisponível',
      'Indisponível',
      'R$ 9,000000',
      'Indisponível',
      'Ver ordens',
    ])
  })

  it('não envia variant_id e destaca a variante do contexto', async () => {
    go(`variante=${VARIANT_ID}&produto=${PRODUCT_ID}`)
    const actualCostGateway = gateway()
    await render(actualCostGateway)
    expect(await screen.findByText('Variante desta página')).toBeTruthy()
    const [first, second] = await bodyRows()
    expect(cells(first)[0]).toBe('Camiseta básicaCAM-AZUL-MVariante desta página')
    expect(cells(second)[0]).toBe('Calça retaCAL-PRETA-40')
    // Cada linha leva o próprio produto ao relatório por ordem.
    const links = screen.getAllByRole('link', { name: 'Ver ordens' })
    expect(links[0].getAttribute('href')).toBe(
      `/custos/relatorios/ordens?${PERIOD}&variante=${VARIANT_ID}&produto=${PRODUCT_ID}`,
    )
    expect(links[1].getAttribute('href')).toBe(
      `/custos/relatorios/ordens?${PERIOD}&variante=${OTHER}&produto=${OTHER_PRODUCT}`,
    )
    // O filtro é do contexto: o gateway recebe a consulta sem filtrar.
    expect(actualCostGateway.calls.listVariantCostReport[0][0]).toEqual({
      from: '2026-11-24',
      to: '2026-12-23',
      variantId: null,
      page: 1,
    })
  })

  it('período inválido não consulta; envio válido preserva o contexto', async () => {
    go(`de=2026-12-10&ate=2026-12-01&variante=${VARIANT_ID}&produto=${PRODUCT_ID}`)
    const actualCostGateway = gateway()
    const { user } = await render(actualCostGateway)
    expect(actualCostGateway.calls.listVariantCostReport).toHaveLength(0)
    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-11-01' } })
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(navigation.router.push).toHaveBeenCalledWith(
      `${PATH}?de=2026-11-01&ate=2026-12-01&variante=${VARIANT_ID}&produto=${PRODUCT_ID}`,
    )
  })

  it('pagina e corrige a página além do total', async () => {
    go('pagina=9')
    await render(gateway([], 60))
    await waitFor(() =>
      expect(navigation.router.replace).toHaveBeenCalledWith(`${PATH}?${PERIOD}&pagina=2`),
    )
    expect(navigation.router.replace).toHaveBeenCalledTimes(1)
  })

  it('mostra o total de variantes e o vazio', async () => {
    await render(gateway(rows(), 2))
    expect(await screen.findByText('Página 1 de 1 · 2 variantes')).toBeTruthy()
    cleanup()
    await render(gateway([]))
    expect(
      await screen.findByText('Nenhuma variante com ordens encerradas neste período.'),
    ).toBeTruthy()
  })

  it('422 e falha', async () => {
    await render(createFakeActualCostGateway({ listVariantCostReport: failResult('validation') }))
    expect((await screen.findByRole('alert')).textContent).toBe('Período inválido para a API.')
    cleanup()
    await render(createFakeActualCostGateway({ listVariantCostReport: failResult('network') }))
    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeTruthy()
  })

  it.each([[['costing.read']], [['production.read']]])(
    '%j: acesso negado e nenhuma chamada',
    async (permissions) => {
      const actualCostGateway = createFakeActualCostGateway()
      await render(actualCostGateway, permissions)
      expect(
        screen.getByRole('heading', { name: 'Você não tem permissão para acessar esta área.' }),
      ).toBeTruthy()
      expect(actualCostGateway.calls.listVariantCostReport).toHaveLength(0)
    },
  )
})
