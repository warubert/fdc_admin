// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  orderReportRow,
  OTHER_ORDER,
  PRODUCT,
  reportPage,
  VARIANT,
} from '../application/testing/actualCostFixtures'
import {
  createFakeActualCostGateway,
  failResult,
  okResult,
} from '../application/testing/fakeActualCostGateway'
import { OrderCostReportScreen } from './OrderCostReportScreen'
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

const PATH = '/custos/relatorios/ordens'
const PERMISSIONS = ['catalog.products.read', 'costing.read', 'production.read']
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

const gatewayWith = (...args: Parameters<typeof reportPage<ReturnType<typeof orderReportRow>>>) =>
  createFakeActualCostGateway({ listOrderCostReport: okResult(reportPage(...args)) })

async function render(
  actualCostGateway = gatewayWith([orderReportRow()]),
  permissions = PERMISSIONS,
) {
  return renderCosting(<OrderCostReportScreen />, { actualCostGateway, permissions })
}

const table = async () =>
  within(await screen.findByRole('table', { name: 'Custo por ordem encerrada' }))
const rowCells = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent)

describe('relatório de custo por ordem', () => {
  it('consulta os últimos 30 dias e mostra as colunas com valores exatos', async () => {
    const actualCostGateway = gatewayWith([
      orderReportRow(),
      orderReportRow({
        orderId: OTHER_ORDER,
        orderNumber: 6,
        isComplete: false,
        actualTotal: null,
        unitCost: null,
        varianceTotal: null,
      }),
    ])
    await render(actualCostGateway)
    const rows = (await table()).getAllByRole('row').slice(1)
    expect(actualCostGateway.calls.listOrderCostReport[0][0]).toEqual({
      from: '2026-11-24',
      to: '2026-12-23',
      variantId: null,
      page: 1,
    })
    expect(rowCells(rows[0])).toEqual([
      'Ordem 7',
      'Camiseta básicaCAM-P-AZUL',
      '20/12/2026, 12:00',
      '8',
      '1',
      'R$ 87,087500',
      'R$ 10,885938',
      'R$ 80,000000',
      'R$ 7,087500',
      'Completo',
    ])
    expect(rowCells(rows[1]).slice(5)).toEqual([
      'Indisponível',
      'Indisponível',
      'R$ 80,000000',
      'Indisponível',
      'Incompleto',
    ])
    // O link da ordem leva o produto e a variante da própria linha.
    expect(screen.getByRole('link', { name: 'Ordem 6' }).getAttribute('href')).toBe(
      `/producao/${OTHER_ORDER}?produto=${PRODUCT}&variante=${VARIANT}`,
    )
    expect(navigation.router.replace).not.toHaveBeenCalled()
  })

  it('com contexto, filtra pela variante, mostra o SKU e leva o contexto no link', async () => {
    go(`variante=${VARIANT_ID}&produto=${PRODUCT_ID}`)
    const actualCostGateway = gatewayWith([
      orderReportRow({ variantId: VARIANT_ID, productId: PRODUCT_ID }),
    ])
    await render(actualCostGateway)
    expect(await screen.findByText('Filtrado pela variante CAM-AZUL-M')).toBeTruthy()
    expect(actualCostGateway.calls.listOrderCostReport[0][0]).toMatchObject({
      variantId: VARIANT_ID,
    })
    const link = await screen.findByRole('link', { name: 'Ordem 7' })
    expect(link.getAttribute('href')).toBe(
      `/producao/0a1b2c3d-0000-4000-8000-000000000001?produto=${PRODUCT_ID}&variante=${VARIANT_ID}`,
    )
    expect(screen.getByRole('link', { name: 'Remover filtro' }).getAttribute('href')).toBe(
      `${PATH}?de=2026-11-24&ate=2026-12-23`,
    )
  })

  it('sem produto, o filtro fica sem identificação', async () => {
    go(`variante=${VARIANT_ID}`)
    await render()
    expect(await screen.findByText('Filtrado por uma variante sem identificação')).toBeTruthy()
  })

  it('enviar o formulário atualiza o endereço e volta à página 1', async () => {
    go('de=2026-12-01&ate=2026-12-10&pagina=2')
    const { user } = await render(gatewayWith([orderReportRow()], { total: 60 }))
    await table()
    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-11-01' } })
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(navigation.router.push).toHaveBeenCalledWith(`${PATH}?de=2026-11-01&ate=2026-12-10`)
    expect(screen.getByText('Datas de encerramento em UTC; período de até 366 dias')).toBeTruthy()
  })

  it.each([
    ['367 dias', '2025-12-01', '2026-12-02'],
    ['invertido', '2026-12-10', '2026-12-01'],
  ])('período %s não gera requisição', async (_, from, to) => {
    go(`de=${from}&ate=${to}`)
    const actualCostGateway = gatewayWith([orderReportRow()])
    const { user } = await render(actualCostGateway)
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(screen.getByLabelText('Até').getAttribute('aria-invalid')).toBe('true')
    expect(actualCostGateway.calls.listOrderCostReport).toHaveLength(0)
    expect(navigation.router.push).not.toHaveBeenCalled()
  })

  it('pagina com o total da API', async () => {
    go('pagina=2')
    const actualCostGateway = gatewayWith([orderReportRow()], { total: 120, offset: 50 })
    const { user } = await render(actualCostGateway)
    expect(await screen.findByText('Página 2 de 3 · 120 ordens')).toBeTruthy()
    expect(actualCostGateway.calls.listOrderCostReport[0][0]).toMatchObject({ page: 2 })
    await user.click(screen.getByRole('button', { name: 'Próxima' }))
    expect(navigation.router.push).toHaveBeenCalledWith(
      `${PATH}?de=2026-11-24&ate=2026-12-23&pagina=3`,
    )
  })

  it('página além do total é substituída uma vez pela última, sem laço', async () => {
    go('pagina=9')
    const actualCostGateway = gatewayWith([], { total: 60 })
    await render(actualCostGateway)
    await waitFor(() =>
      expect(navigation.router.replace).toHaveBeenCalledWith(
        `${PATH}?de=2026-11-24&ate=2026-12-23&pagina=2`,
      ),
    )
    expect(navigation.router.replace).toHaveBeenCalledTimes(1)
    expect(actualCostGateway.calls.listOrderCostReport).toHaveLength(1)
    expect(screen.queryByText('Nenhuma ordem encerrada neste período.')).toBeNull()
  })

  it('corrige um endereço inválido', async () => {
    go('de=ontem&ate=2026-12-10')
    await render()
    await waitFor(() =>
      expect(navigation.router.replace).toHaveBeenCalledWith(
        `${PATH}?de=2026-11-24&ate=2026-12-23`,
      ),
    )
  })

  it('mostra o vazio', async () => {
    await render(gatewayWith([]))
    expect(await screen.findByText('Nenhuma ordem encerrada neste período.')).toBeTruthy()
  })

  it('422 mostra o erro no formulário e mantém os valores', async () => {
    await render(createFakeActualCostGateway({ listOrderCostReport: failResult('validation') }))
    expect((await screen.findByRole('alert')).textContent).toBe('Período inválido para a API.')
    expect((screen.getByLabelText('De') as HTMLInputElement).value).toBe('2026-11-24')
  })

  it('403 mostra acesso negado', async () => {
    await render(createFakeActualCostGateway({ listOrderCostReport: failResult('forbidden') }))
    expect(
      await screen.findByRole('heading', {
        name: 'Você não tem permissão para acessar esta área.',
      }),
    ).toBeTruthy()
  })

  it.each([
    ['unavailable', /indisponível/],
    ['unexpected', /Não foi possível carregar/],
    ['network', /Não foi possível carregar/],
  ] as const)('%s: mensagem e "Tentar de novo" sem repetir sozinho', async (kind, text) => {
    const actualCostGateway = createFakeActualCostGateway({
      listOrderCostReport: failResult(kind),
    })
    const { user } = await render(actualCostGateway)
    expect((await screen.findByRole('alert')).textContent).toMatch(text)
    expect(actualCostGateway.calls.listOrderCostReport).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(actualCostGateway.calls.listOrderCostReport).toHaveLength(2))
  })
})
