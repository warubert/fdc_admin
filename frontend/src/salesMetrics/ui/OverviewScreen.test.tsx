// @vitest-environment jsdom
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import {
  createFakeSalesMetricsGateway,
  emptySalesMetrics,
  metricsFail,
  metricsOk,
  noCosts,
  salesCosts,
  salesMetrics,
} from '../application/testing/fakeSalesMetricsGateway'
import { OverviewScreen } from './OverviewScreen'
import { READ, renderSalesMetrics } from './testing/renderSalesMetrics'

const navigation = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  usePathname: () => '/',
}))

beforeEach(() => {
  navigation.router.push.mockReset()
  navigation.router.replace.mockReset()
  navigation.params = new URLSearchParams()
})
afterEach(cleanup)

const gatewayWith = (response: unknown = metricsOk()) =>
  createFakeSalesMetricsGateway({ getSalesMetrics: response })
const render = (response?: unknown, permissions = [...READ, 'catalog.products.read']) =>
  renderSalesMetrics(<OverviewScreen />, {
    permissions,
    salesMetricsGateway: gatewayWith(response),
  })
const summary = () => screen.findByRole('region', { name: 'Resumo' })
const card = (region: HTMLElement, label: string) =>
  within(region).getByText(label, { selector: 'dt' }).parentElement!.textContent

describe('OverviewScreen', () => {
  it('sem datas no endereço, mostra o mês atual', async () => {
    const { salesMetricsGateway } = await render()
    await summary()
    expect(salesMetricsGateway.calls.getSalesMetrics.map(([query]) => query)).toEqual([
      { from: '2026-12-01', to: '2026-12-31', top: 5 },
    ])
    expect(screen.getByRole('button', { name: 'Este mês' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(navigation.router.replace).not.toHaveBeenCalled()
  })

  it('os atalhos e as datas livres mudam o período pelo endereço', async () => {
    const { user } = await render()
    await summary()
    await user.click(screen.getByRole('button', { name: 'Mês passado' }))
    expect(navigation.router.push).toHaveBeenLastCalledWith('/?de=2026-11-01&ate=2026-11-30', {
      scroll: false,
    })
    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-12-05' } })
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-12-09' } })
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(navigation.router.push).toHaveBeenLastCalledWith('/?de=2026-12-05&ate=2026-12-09', {
      scroll: false,
    })
  })

  it('consulta o período do endereço e marca o atalho correspondente', async () => {
    navigation.params = new URLSearchParams('de=2026-11-01&ate=2026-11-30')
    const { salesMetricsGateway } = await render()
    await summary()
    expect(salesMetricsGateway.calls.getSalesMetrics[0][0]).toMatchObject({ from: '2026-11-01' })
    const pressed = screen.getAllByRole('button', { pressed: true })
    expect(pressed.map((button) => button.textContent)).toEqual(['Mês passado'])
  })

  it('resume vendas, faturamento, ticket médio e pedidos a confirmar', async () => {
    await render()
    const region = await summary()
    expect(card(region, 'Faturamento')).toContain('R$ 1.300,00')
    expect(card(region, 'Faturamento')).toContain('R$ 20,01 de frete')
    expect(card(region, 'Faturamento')).toContain('R$ 10,00 de desconto')
    expect(card(region, 'Vendas')).toContain('3')
    expect(card(region, 'Ticket médio')).toContain('R$ 433,34')
    expect(card(region, 'Pedidos a confirmar')).toContain('1')
    expect(
      within(region).getByRole('link', { name: 'Ver pedidos a confirmar' }).getAttribute('href'),
    ).toBe('/pedidos?estado=awaiting_payment&de=2026-11-30&ate=2026-12-29')
    expect(screen.getByText(/não indicam dinheiro recebido/)).toBeTruthy()
  })

  it('desenha vendas e faturamento por dia, com a tabela dos mesmos números', async () => {
    const { user } = await render()
    await summary()
    for (const name of ['Vendas por dia', 'Faturamento por dia', 'Vendas por dia da semana'])
      expect(screen.getByRole('region', { name })).toBeTruthy()
    await user.click(screen.getByText('Ver os números em tabela'))
    const rows = within(screen.getByRole('table', { name: 'Números por dia' })).getAllByRole('row')
    expect(rows[1].textContent).toContain('27/12/2026')
    expect(rows[1].textContent).toContain('R$ 900,00')
  })

  it('lista as peças mais vendidas, com link só para as que existem', async () => {
    await render()
    await summary()
    const table = screen.getByRole('table', { name: 'Peças mais vendidas' })
    const rows = within(table).getAllByRole('row')
    expect(rows[1].textContent).toContain('Camiseta')
    expect(rows[1].textContent).toContain('R$ 250,00')
    expect(within(table).getAllByRole('link')).toHaveLength(1)
  })

  it('mostra custos, lucro e margem, e avisa das peças sem custo', async () => {
    await render()
    const region = await summary()
    expect(card(region, 'Custos')).toContain('R$ 100,00')
    expect(card(region, 'Lucro estimado')).toContain('R$ 150,00')
    expect(card(region, 'Margem')).toContain('60,00 %')
    expect(card(region, 'Peças vendidas')).toContain('7')
    for (const name of ['Custos por dia', 'Lucro estimado por dia'])
      expect(screen.getByRole('region', { name })).toBeTruthy()
    expect(screen.getByText(/2 peças vendidas não têm custo guardado/)).toBeTruthy()
    expect(screen.getByText(/não desconta taxas de pagamento, impostos/)).toBeTruthy()
    const [, first, second] = within(
      screen.getByRole('table', { name: 'Peças mais vendidas' }),
    ).getAllByRole('row')
    expect(first.textContent).toContain('R$ 150,00')
    expect(second.textContent).toContain('Sem custo')
  })

  it('avisa quando o lucro da peça cobre só parte das unidades', async () => {
    const [product] = salesMetrics().topProducts
    const costs = salesCosts({ unitsWithoutCost: 3 })
    await render(metricsOk(salesMetrics({ topProducts: [{ ...product, costs }] })))
    await summary()
    const table = screen.getByRole('table', { name: 'Peças mais vendidas' })
    expect(within(table).getByText('3 sem custo')).toBeTruthy()
  })

  it('sem desconto no período, não fala em desconto', async () => {
    await render(metricsOk(salesMetrics({ discount: '0.00' })))
    expect(card(await summary(), 'Faturamento')).not.toContain('desconto')
  })

  it('o dia sem custo conhecido não vira lucro zero', async () => {
    await render()
    await summary()
    const chart = within(screen.getByRole('region', { name: 'Lucro estimado por dia' }))
    fireEvent.pointerEnter(document.querySelectorAll('[data-column]')[0])
    const columns = chart.getByRole('group').querySelectorAll('[data-column]')
    fireEvent.pointerEnter(columns[1])
    expect(chart.getByTestId('chart-tooltip').textContent).toContain('Sem custo cadastrado')
  })

  it('prejuízo aparece negativo', async () => {
    const costs = salesCosts({ cost: '300.00', profit: '-50.00', marginPercent: '-20.00' })
    await render(metricsOk(salesMetrics({ costs })))
    expect(card(await summary(), 'Lucro estimado')).toContain('−R$ 50,00')
  })

  it('nenhuma peça vendida com custo: explica em vez de mostrar gráficos vazios', async () => {
    await render(metricsOk(salesMetrics({ costs: noCosts(7) })))
    const region = await summary()
    expect(card(region, 'Lucro estimado')).toContain('—')
    expect(card(region, 'Custos')).toContain('—')
    expect(screen.queryByRole('region', { name: 'Custos por dia' })).toBeNull()
    expect(screen.getByText(/7 peças vendidas não têm custo guardado/)).toBeTruthy()
  })

  it('sem acesso aos custos, só os números de venda', async () => {
    const base = salesMetrics()
    await render(
      metricsOk({
        ...base,
        costs: null,
        daily: base.daily.map((day) => ({ ...day, costs: null })),
        topProducts: base.topProducts.map((product) => ({ ...product, costs: null })),
      }),
      READ,
    )
    const region = await summary()
    expect(card(region, 'Faturamento')).toContain('R$ 1.300,00')
    expect(document.body.textContent).not.toMatch(/custo|lucro|margem/i)
  })

  it('período sem vendas: diz isso e mantém os zeros', async () => {
    await render(metricsOk(emptySalesMetrics()))
    const region = await summary()
    expect(screen.getByRole('status').textContent).toBe('Nenhuma venda no período.')
    expect(card(region, 'Ticket médio')).toContain('—')
    expect(screen.getByText('Nenhuma peça vendida no período.')).toBeTruthy()
  })

  it('sem permissão de pedidos, não consulta nem mostra erro', async () => {
    const { salesMetricsGateway } = await render(undefined, ['catalog.products.read'])
    expect(screen.getByRole('heading', { level: 1, name: 'Visão geral' })).toBeTruthy()
    expect(screen.getByText(/Seu acesso não inclui os números de vendas/)).toBeTruthy()
    expect(salesMetricsGateway.calls.getSalesMetrics).toEqual([])
  })

  it('período invertido: erro no formulário, sem consulta', async () => {
    navigation.params = new URLSearchParams('de=2026-12-10&ate=2026-12-01')
    const { salesMetricsGateway } = await render()
    expect(screen.getByText('A data inicial deve ser anterior ou igual à final.')).toBeTruthy()
    expect(salesMetricsGateway.calls.getSalesMetrics).toEqual([])
  })

  it('falha: explica e permite tentar de novo', async () => {
    const { user, salesMetricsGateway } = await render(metricsFail('unavailable'))
    await screen.findByText('Serviço indisponível. Tente de novo.')
    expect(screen.queryByRole('region', { name: 'Resumo' })).toBeNull()
    salesMetricsGateway.respond('getSalesMetrics', metricsOk())
    await user.click(screen.getByRole('button', { name: /Tentar/ }))
    expect(await summary()).toBeTruthy()
  })

  it('ao trocar o período, mantém os números anteriores como desatualizados', async () => {
    const { rerender, salesMetricsGateway } = await render()
    await summary()
    const pending = deferred<unknown>()
    salesMetricsGateway.respond('getSalesMetrics', () => pending.promise)
    navigation.params = new URLSearchParams('de=2026-11-01&ate=2026-11-30')
    rerender(<OverviewScreen />)
    expect(await screen.findByText('Atualizando…')).toBeTruthy()
    expect((await summary()).closest('[aria-busy="true"]')).toBeTruthy()
    pending.resolve(metricsOk(salesMetrics({ orders: 8 })))
    await vi.waitFor(async () => expect(card(await summary(), 'Vendas')).toContain('8'))
    expect((await summary()).closest('[aria-busy="true"]')).toBeNull()
  })
})
