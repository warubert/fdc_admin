// @vitest-environment jsdom
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import {
  createFakeSalesMetricsGateway,
  emptySalesMetrics,
  metricsFail,
  metricsOk,
} from '../application/testing/fakeSalesMetricsGateway'
import { renderWithStore } from '../../test/renderWithStore'
import { SalesMetricsScreen } from './SalesMetricsScreen'
import { renderSalesMetrics } from './testing/renderSalesMetrics'

const navigation = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  params: new URLSearchParams(),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
  usePathname: () => '/indicadores',
}))

beforeEach(() => {
  navigation.router.push.mockReset()
  navigation.router.replace.mockReset()
  navigation.params = new URLSearchParams()
})
afterEach(cleanup)

const NOTICE = /não indicam dinheiro recebido/

const gatewayWith = (response: unknown = metricsOk()) =>
  createFakeSalesMetricsGateway({ getSalesMetrics: response })
const render = (salesMetricsGateway = gatewayWith()) =>
  renderSalesMetrics(<SalesMetricsScreen />, { salesMetricsGateway })
const summary = () => screen.findByRole('region', { name: 'Resumo' })
const value = (region: HTMLElement, label: string) =>
  within(region).getByText(label, { selector: 'dt' }).nextElementSibling?.textContent
const fill = (label: string, date: string) => {
  const input = screen.getByLabelText(label)
  fireEvent.change(input, { target: { value: date } })
}

describe('SalesMetricsScreen', () => {
  it('sem parâmetros: consulta os últimos 30 dias e põe o período no endereço', async () => {
    const { salesMetricsGateway } = await render()
    await summary()
    expect(salesMetricsGateway.calls.getSalesMetrics).toHaveLength(1)
    expect(salesMetricsGateway.calls.getSalesMetrics[0][0]).toEqual({
      from: '2026-11-30',
      to: '2026-12-29',
      top: 10,
    })
    expect(navigation.router.replace).toHaveBeenCalledWith(
      '/indicadores?de=2026-11-30&ate=2026-12-29',
      { scroll: false },
    )
    expect(screen.getByLabelText('De')).toHaveProperty('value', '2026-11-30')
    expect(screen.getByLabelText('Até')).toHaveProperty('value', '2026-12-29')
  })

  it('com o período no endereço, não o substitui', async () => {
    navigation.params = new URLSearchParams('de=2026-12-01&ate=2026-12-29')
    await render()
    await summary()
    expect(navigation.router.replace).not.toHaveBeenCalled()
  })

  it('substitui valores inválidos pelos padrões, com uma só consulta', async () => {
    navigation.params = new URLSearchParams('de=x&ate=2026-12-29&produtos=07')
    const { salesMetricsGateway } = await render()
    await summary()
    expect(navigation.router.replace).toHaveBeenCalledWith(
      '/indicadores?de=2026-11-30&ate=2026-12-29',
      { scroll: false },
    )
    expect(salesMetricsGateway.calls.getSalesMetrics).toHaveLength(1)
  })

  it('mostra o resumo exatamente como o servidor informou', async () => {
    await render()
    const region = await summary()
    expect(value(region, 'Vendas (pedidos confirmados)')).toBe('3')
    expect(value(region, 'Total das vendas')).toBe('R$ 1.300,00')
    expect(value(region, 'Subtotal dos itens')).toBe('R$ 1.290,00')
    expect(value(region, 'Descontos')).toBe('R$ 10,00')
    expect(value(region, 'Frete dos pedidos')).toBe('R$ 20,01')
    expect(value(region, 'Ticket médio')).toBe('R$ 433,34')
    expect(screen.getByText(NOTICE)).toBeTruthy()
    expect(
      screen.getByText('Período: 30/11/2026 a 29/12/2026 · Fuso: America/Sao_Paulo'),
    ).toBeTruthy()
    expect(screen.queryByText('Nenhuma venda no período.')).toBeNull()
  })

  it('período invertido no endereço: erro no formulário, sem consulta', async () => {
    navigation.params = new URLSearchParams('de=2026-12-10&ate=2026-12-01')
    const { salesMetricsGateway } = await render()
    expect(screen.getByLabelText('De')).toHaveProperty('value', '2026-12-10')
    expect(screen.getByLabelText('Até')).toHaveProperty('value', '2026-12-01')
    expect(screen.getByText('A data inicial deve ser anterior ou igual à final.')).toBeTruthy()
    expect(salesMetricsGateway.calls.getSalesMetrics).toEqual([])
    expect(navigation.router.replace).not.toHaveBeenCalled()
    expect(screen.queryByRole('region', { name: 'Resumo' })).toBeNull()
    expect(screen.queryByText('Carregando indicadores…')).toBeNull()
  })

  it('consultar novas datas atualiza o endereço e consulta o novo período', async () => {
    navigation.params = new URLSearchParams('de=2026-12-01&ate=2026-12-29')
    const { user, salesMetricsGateway, rerender } = await render()
    await summary()
    fill('De', '2026-11-01')
    fill('Até', '2026-11-30')
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(navigation.router.push).toHaveBeenCalledWith(
      '/indicadores?de=2026-11-01&ate=2026-11-30',
      { scroll: false },
    )
    navigation.params = new URLSearchParams('de=2026-11-01&ate=2026-11-30')
    rerender(<SalesMetricsScreen />)
    await summary()
    expect(salesMetricsGateway.calls.getSalesMetrics.at(-1)?.[0]).toEqual({
      from: '2026-11-01',
      to: '2026-11-30',
      top: 10,
    })
  })

  it.each([
    ['2026-12-10', '2026-12-01', 'A data inicial deve ser anterior ou igual à final.'],
    ['2024-01-01', '2025-01-01', 'O período pode ter no máximo 366 dias.'],
  ])('%s a %s: erro no campo, sem consultar', async (from, to, message) => {
    const { user, salesMetricsGateway } = await render()
    await summary()
    fill('De', from)
    fill('Até', to)
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(screen.getByText(message)).toBeTruthy()
    expect(screen.getByLabelText('Até').getAttribute('aria-invalid')).toBe('true')
    expect(navigation.router.push).not.toHaveBeenCalled()
    expect(salesMetricsGateway.calls.getSalesMetrics).toHaveLength(1)
  })

  it('422: mensagem no formulário, datas mantidas e sem números', async () => {
    navigation.params = new URLSearchParams('de=2026-12-01&ate=2027-01-31')
    await render(gatewayWith(metricsFail('validation')))
    expect((await screen.findByRole('alert')).textContent).toBe(
      'O período foi recusado pelo servidor. Confira as datas.',
    )
    expect(screen.getByRole('alert').closest('form')).toBeTruthy()
    expect(screen.getByLabelText('Até')).toHaveProperty('value', '2027-01-31')
    expect(screen.queryByRole('region', { name: 'Resumo' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull()
  })

  it('período sem vendas não é erro', async () => {
    await render(gatewayWith(metricsOk(emptySalesMetrics())))
    const region = await summary()
    expect(value(region, 'Vendas (pedidos confirmados)')).toBe('0')
    expect(value(region, 'Total das vendas')).toBe('R$ 0,00')
    expect(value(region, 'Ticket médio')).toBe('Sem vendas no período')
    expect(screen.getByText('Nenhuma venda no período.')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('mostra os estados, a evolução diária e os produtos com link', async () => {
    await renderSalesMetrics(<SalesMetricsScreen />, {
      permissions: ['sales.orders.read', 'catalog.products.read'],
    })
    await summary()
    for (const name of ['Pedidos por estado', 'Evolução diária', 'Produtos mais vendidos']) {
      expect(screen.getByRole('table', { name })).toBeTruthy()
    }
    expect(screen.getByRole('link', { name: 'Camiseta' })).toBeTruthy()
  })

  it('sem catalog.products.read os produtos não têm link', async () => {
    await render()
    await summary()
    expect(screen.getByRole('cell', { name: 'Camiseta' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Camiseta' })).toBeNull()
  })

  it('período vazio mostra os quatro estados e todos os dias com zero', async () => {
    await render(gatewayWith(metricsOk(emptySalesMetrics())))
    await summary()
    const rowsOf = (name: string) =>
      within(screen.getByRole('table', { name })).getAllByRole('row').slice(1)
    expect(rowsOf('Pedidos por estado')).toHaveLength(4)
    expect(rowsOf('Evolução diária')).toHaveLength(3)
    for (const row of rowsOf('Evolução diária')) expect(row.textContent).toContain('R$ 0,00')
    expect(screen.getByText('Nenhum produto vendido no período.')).toBeTruthy()
  })

  it.each([
    ['', ['5', '10', '20', '50'], '10'],
    ['de=2026-12-01&ate=2026-12-29&produtos=7', ['5', '7', '10', '20', '50'], '7'],
  ])('"Produtos na lista" com o endereço %j', async (search, options, selected) => {
    navigation.params = new URLSearchParams(search)
    await render()
    const select = screen.getByLabelText('Produtos na lista') as HTMLSelectElement
    expect([...select.options].map((option) => option.value)).toEqual(options)
    expect(select.value).toBe(selected)
  })

  it('escolher 5 produtos grava no endereço, mantém o período e consulta com top=5', async () => {
    navigation.params = new URLSearchParams('de=2026-12-01&ate=2026-12-29')
    const { user, rerender, salesMetricsGateway } = await render()
    await summary()
    await user.selectOptions(screen.getByLabelText('Produtos na lista'), '5')
    expect(navigation.router.push).toHaveBeenCalledWith(
      '/indicadores?de=2026-12-01&ate=2026-12-29&produtos=5',
      { scroll: false },
    )
    navigation.params = new URLSearchParams('de=2026-12-01&ate=2026-12-29&produtos=5')
    rerender(<SalesMetricsScreen />)
    await summary()
    expect(salesMetricsGateway.calls.getSalesMetrics.at(-1)?.[0]).toEqual({
      from: '2026-12-01',
      to: '2026-12-29',
      top: 5,
    })
  })

  it('carregando: sem números', async () => {
    const pending = deferred<unknown>()
    await render(gatewayWith(() => pending.promise))
    expect(screen.getByRole('status').textContent).toBe('Carregando indicadores…')
    expect(screen.queryByRole('region', { name: 'Resumo' })).toBeNull()
    expect(document.body.textContent).not.toContain('R$')
  })

  it('ao voltar a um período já visto, não mostra os números antigos como atuais', async () => {
    navigation.params = new URLSearchParams('de=2026-12-01&ate=2026-12-29')
    const gateway = gatewayWith()
    const { store, unmount } = await render(gateway)
    await summary()
    unmount()
    gateway.respond('getSalesMetrics', () => deferred<unknown>().promise)
    renderWithStore(<SalesMetricsScreen />, { store })
    expect(screen.getByRole('status').textContent).toBe('Carregando indicadores…')
    expect(screen.queryByRole('region', { name: 'Resumo' })).toBeNull()
  })
})
