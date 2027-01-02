import { describe, expect, it } from 'vitest'
import { noCosts, salesCosts } from '../application/testing/fakeSalesMetricsGateway'
import type { DailyMetrics, SalesCosts } from './salesMetrics'
import { groupSales, salesByWeekday } from './salesSeries'

const day = (
  date: string,
  orders = 0,
  total = '0.00',
  costs: SalesCosts | null = null,
): DailyMetrics => ({ date, orders, total, costs })
const range = (count: number, start = Date.UTC(2026, 0, 1)) =>
  Array.from({ length: count }, (_, index) =>
    day(new Date(start + index * 86_400_000).toISOString().slice(0, 10), 1, '0.10'),
  )

describe('groupSales', () => {
  it('num só mês, um ponto por dia com o número do dia', () => {
    expect(groupSales([day('2026-12-01', 2, '900.00'), day('2026-12-02')])).toEqual([
      {
        key: '2026-12-01',
        label: '1',
        title: '01/12/2026',
        orders: 2,
        total: '900.00',
        costs: null,
      },
      { key: '2026-12-02', label: '2', title: '02/12/2026', orders: 0, total: '0.00', costs: null },
    ])
  })

  it('entre meses, o rótulo leva o mês', () => {
    expect(groupSales([day('2026-11-30'), day('2026-12-01')]).map(({ label }) => label)).toEqual([
      '30/11',
      '01/12',
    ])
  })

  it('até 92 dias fica por dia; acima disso soma por mês sem ponto flutuante', () => {
    expect(groupSales(range(92))).toHaveLength(92)
    const months = groupSales(range(365))
    expect(months).toHaveLength(12)
    expect(months[0]).toEqual({
      key: '2026-01',
      label: 'jan',
      title: 'janeiro de 2026',
      orders: 31,
      total: '3.10',
      costs: null,
    })
  })

  it('o mesmo mês de dois anos não se mistura', () => {
    const months = groupSales(range(366))
    expect(months).toHaveLength(13)
    expect(months.map(({ key }) => key)).toContain('2027-01')
    expect(months[0].label).toBe('jan/26')
    expect(months[12].label).toBe('jan/27')
  })
})

describe('custos por grupo', () => {
  const daily = (first: SalesCosts, second: SalesCosts) => [
    ...range(91).map((value) => ({ ...value, costs: noCosts() })),
    day('2026-04-02', 1, '1.00', first),
    day('2026-04-03', 1, '1.00', second),
  ]

  it('por mês, soma custo, lucro e peças, com prejuízo negativo', () => {
    const loss = salesCosts({ cost: '300.05', profit: '-200.05', unitsWithoutCost: 1 })
    expect(groupSales(daily(salesCosts(), loss)).at(-1)?.costs).toEqual({
      cost: '400.05',
      profit: '-50.05',
      unitsWithCost: 10,
      unitsWithoutCost: 3,
    })
  })

  it('o lucro é desconhecido só quando nenhuma peça do grupo tem custo', () => {
    expect(groupSales(daily(noCosts(1), noCosts(2))).at(-1)?.costs).toMatchObject({
      profit: null,
      unitsWithoutCost: 3,
    })
    expect(groupSales(daily(salesCosts(), noCosts(2))).at(-1)?.costs?.profit).toBe('150.00')
  })
})

describe('salesByWeekday', () => {
  it('soma de segunda a domingo', () => {
    // 28/12/2026 é segunda-feira.
    const days = salesByWeekday([
      day('2026-12-27', 1, '5.00'),
      day('2026-12-28', 2, '10.10'),
      day('2027-01-04', 1, '0.90'),
    ])
    expect(days.map(({ label }) => label)).toEqual([
      'seg',
      'ter',
      'qua',
      'qui',
      'sex',
      'sáb',
      'dom',
    ])
    expect(days[0]).toMatchObject({ title: 'segunda-feira', orders: 3, total: '11.00' })
    expect(days[6]).toMatchObject({ orders: 1, total: '5.00' })
  })
})
