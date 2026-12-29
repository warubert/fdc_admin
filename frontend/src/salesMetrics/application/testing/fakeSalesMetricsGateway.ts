// Apenas para testes: gateway de indicadores programável, que registra as consultas.
import { createFake, type FakeControls } from '../../../test/fakeGateway'
import type { SalesMetrics, SalesMetricsError } from '../../domain/salesMetrics'
import type { SalesMetricsGateway } from '../ports'

export type FakeSalesMetricsGateway = SalesMetricsGateway & FakeControls<SalesMetricsGateway>

/** Números do servidor que não batem com um recálculo no navegador (de propósito). */
export const salesMetrics = (overrides: Partial<SalesMetrics> = {}): SalesMetrics => ({
  from: '2026-11-30',
  to: '2026-12-29',
  timeZone: 'America/Sao_Paulo',
  currency: 'BRL',
  orders: 3,
  total: '1300.00',
  subtotal: '1290.00',
  discount: '10.00',
  shippingFee: '20.01',
  averageOrderValue: '433.34',
  byStatus: [
    { status: 'awaiting_payment', orders: 1, total: '50.00' },
    { status: 'confirmed', orders: 3, total: '1300.00' },
    { status: 'cancelled', orders: 2, total: '70.00' },
    { status: 'expired', orders: 0, total: '0.00' },
  ],
  daily: [
    { date: '2026-12-27', orders: 2, total: '900.00' },
    { date: '2026-12-28', orders: 1, total: '450.00' },
    { date: '2026-12-29', orders: 0, total: '0.00' },
  ],
  topProducts: [
    {
      productId: '6f1c3f0e-6a0a-4a52-9d4a-0f3c3a1d2b10',
      productName: 'Camiseta',
      units: 5,
      revenue: '250.00',
    },
    { productId: null, productName: 'Boné antigo', units: 2, revenue: '80.00' },
  ],
  ...overrides,
})

export const emptySalesMetrics = (overrides: Partial<SalesMetrics> = {}): SalesMetrics =>
  salesMetrics({
    orders: 0,
    total: '0.00',
    subtotal: '0.00',
    discount: '0.00',
    shippingFee: '0.00',
    averageOrderValue: null,
    byStatus: (['awaiting_payment', 'confirmed', 'cancelled', 'expired'] as const).map(
      (status) => ({ status, orders: 0, total: '0.00' }),
    ),
    daily: ['2026-12-27', '2026-12-28', '2026-12-29'].map((date) => ({
      date,
      orders: 0,
      total: '0.00',
    })),
    topProducts: [],
    ...overrides,
  })

export const metricsOk = (value: SalesMetrics = salesMetrics()) => ({ ok: true, value }) as const

export const metricsFail = (
  kind: SalesMetricsError['kind'],
  extra: Partial<SalesMetricsError> = {},
) => ({ ok: false, error: { kind, ...extra } }) as const

export const createFakeSalesMetricsGateway = (
  overrides: { getSalesMetrics?: unknown } = {},
): FakeSalesMetricsGateway =>
  createFake<SalesMetricsGateway>({ getSalesMetrics: metricsOk(), ...overrides })
