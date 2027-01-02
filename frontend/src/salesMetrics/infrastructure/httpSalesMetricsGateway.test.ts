import { afterEach, describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import { createHttpSalesMetricsGateway } from './httpSalesMetricsGateway'

const BASE = 'http://localhost:3000'
const PRODUCT = '6f1c3f0e-6a0a-4a52-9d4a-0f3c3a1d2b10'
const QUERY = { from: '2026-12-01', to: '2026-12-02', top: 10 }

const costs = {
  units_with_cost: 2,
  units_without_cost: 1,
  revenue_with_cost: '100.00',
  cost: '120.00',
  profit: '-20.00',
  margin_percent: '-20.00',
}
const COSTS = {
  unitsWithCost: 2,
  unitsWithoutCost: 1,
  revenueWithCost: '100.00',
  cost: '120.00',
  profit: '-20.00',
  marginPercent: '-20.00',
}

const dto = {
  from: '2026-12-01',
  to: '2026-12-02',
  timezone: 'America/Sao_Paulo',
  currency: 'BRL',
  orders: 2,
  total: '300.00',
  subtotal: '290.00',
  discount: '10.00',
  shipping_fee: '20.00',
  average_order_value: '150.00',
  units: 3,
  costs,
  by_status: [
    { status: 'awaiting_payment', orders: 1, total: '50.00' },
    { status: 'confirmed', orders: 2, total: '300.00' },
    { status: 'cancelled', orders: 0, total: '0.00' },
    { status: 'expired', orders: 0, total: '0.00' },
  ],
  daily: [
    { date: '2026-12-01', orders: 2, total: '300.00', costs },
    { date: '2026-12-02', orders: 0, total: '0.00', costs: null },
  ],
  top_products: [
    { product_id: PRODUCT, product_name: 'Camiseta', units: 3, revenue: '150.00', costs },
  ],
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })

function setup(respond: () => Response | Promise<Response>) {
  const credentials = createCredentialStore()
  credentials.set('token-de-teste')
  const requests: Request[] = []
  const fetch = vi.fn(async (input: Request) => {
    requests.push(input)
    return respond()
  })
  const onUnauthorized = vi.fn(async () => false)
  const gateway = createHttpSalesMetricsGateway({
    baseUrl: BASE,
    credentials,
    onUnauthorized,
    fetch: fetch as never,
  })
  return { gateway, requests, onUnauthorized }
}

afterEach(() => vi.restoreAllMocks())

describe('httpSalesMetricsGateway', () => {
  it('consulta com from, to e top, bearer e sem tenant_id', async () => {
    const { gateway, requests } = setup(() => json(dto))
    await gateway.getSalesMetrics(QUERY)
    expect(requests).toHaveLength(1)
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(
      `${BASE}/api/v1/admin/sales/metrics?from=2026-12-01&to=2026-12-02&top=10`,
    )
    expect(requests[0].headers.get('Authorization')).toBe('Bearer token-de-teste')
  })

  it('converte a resposta do contrato em camelCase', async () => {
    const { gateway } = setup(() => json(dto))
    expect(await gateway.getSalesMetrics(QUERY)).toEqual({
      ok: true,
      value: {
        from: '2026-12-01',
        to: '2026-12-02',
        timeZone: 'America/Sao_Paulo',
        currency: 'BRL',
        orders: 2,
        total: '300.00',
        subtotal: '290.00',
        discount: '10.00',
        shippingFee: '20.00',
        averageOrderValue: '150.00',
        units: 3,
        costs: COSTS,
        byStatus: dto.by_status,
        daily: [
          { date: '2026-12-01', orders: 2, total: '300.00', costs: COSTS },
          { date: '2026-12-02', orders: 0, total: '0.00', costs: null },
        ],
        topProducts: [
          {
            productId: PRODUCT,
            productName: 'Camiseta',
            units: 3,
            revenue: '150.00',
            costs: COSTS,
          },
        ],
      },
    })
  })

  it('aceita ticket médio e produto nulos', async () => {
    const { gateway } = setup(() =>
      json({
        ...dto,
        average_order_value: null,
        top_products: [{ ...dto.top_products[0], product_id: null }],
      }),
    )
    const result = await gateway.getSalesMetrics(QUERY)
    expect(result.ok && result.value.averageOrderValue).toBeNull()
    expect(result.ok && result.value.topProducts[0].productId).toBeNull()
  })

  it('aceita custos ausentes e lucro desconhecido', async () => {
    const unknown = { ...costs, units_with_cost: 0, profit: null, margin_percent: null }
    const { gateway } = setup(() => json({ ...dto, costs: unknown }))
    const result = await gateway.getSalesMetrics(QUERY)
    expect(result.ok && result.value.costs).toMatchObject({ profit: null, marginPercent: null })
    const hidden = setup(() => json({ ...dto, costs: null }))
    const second = await hidden.gateway.getSalesMetrics(QUERY)
    expect(second.ok && second.value.costs).toBeNull()
  })

  const [first, second, third, fourth] = dto.by_status
  const withoutTotal: Partial<typeof dto> = { ...dto }
  delete withoutTotal.total

  it.each<[string, unknown]>([
    ['campo ausente', withoutTotal],
    ['moeda', { ...dto, currency: 'USD' }],
    ['dinheiro sem duas casas', { ...dto, total: '300' }],
    ['dinheiro numérico', { ...dto, shipping_fee: 20 }],
    ['ticket médio fora do formato', { ...dto, average_order_value: '1.5' }],
    ['orders negativo', { ...dto, orders: -1 }],
    ['orders fracionário', { ...dto, orders: 1.5 }],
    ['fuso não textual', { ...dto, timezone: null }],
    ['data inválida', { ...dto, from: '2026-02-30' }],
    [
      'estado desconhecido',
      { ...dto, by_status: [first, second, third, { ...fourth, status: 'x' }] },
    ],
    ['estado repetido', { ...dto, by_status: [first, second, third, third] }],
    ['estado faltando', { ...dto, by_status: [first, second, third] }],
    ['estado a mais', { ...dto, by_status: [...dto.by_status, first] }],
    ['dia com data inválida', { ...dto, daily: [{ ...dto.daily[0], date: 'ontem' }] }],
    ['dia sem total', { ...dto, daily: [{ date: '2026-12-01', orders: 0 }] }],
    [
      'product_id não UUID',
      { ...dto, top_products: [{ ...dto.top_products[0], product_id: 'x' }] },
    ],
    ['nome ausente', { ...dto, top_products: [{ ...dto.top_products[0], product_name: null }] }],
    ['unidades negativas', { ...dto, top_products: [{ ...dto.top_products[0], units: -1 }] }],
    ['custos sem o campo', { ...dto, costs: undefined }],
    ['custo negativo', { ...dto, costs: { ...costs, cost: '-1.00' } }],
    ['lucro fora do formato', { ...dto, costs: { ...costs, profit: '1' } }],
    ['lista que não é lista', { ...dto, daily: null }],
    ['corpo que não é objeto', 'ok'],
  ])('recusa a resposta inteira: %s', async (_, body) => {
    const { gateway } = setup(() => json(body))
    expect(await gateway.getSalesMetrics(QUERY)).toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })

  it.each([
    [403, 'forbidden'],
    [422, 'validation'],
    [503, 'unavailable'],
    [500, 'unexpected'],
    [404, 'unexpected'],
  ])('%s → %s', async (status, kind) => {
    const { gateway } = setup(() => json({ error: { code: 'x', message: 'x' } }, status))
    expect(await gateway.getSalesMetrics(QUERY)).toEqual({ ok: false, error: { kind } })
  })

  it('429 informa a espera do Retry-After', async () => {
    const { gateway, requests } = setup(() => json({}, 429, { 'Retry-After': '17' }))
    expect(await gateway.getSalesMetrics(QUERY)).toEqual({
      ok: false,
      error: { kind: 'unavailable', retryAfterSeconds: 17 },
    })
    expect(requests).toHaveLength(1)
  })

  it('falha de rede → network', async () => {
    const { gateway } = setup(() => Promise.reject(new TypeError('falha')))
    expect(await gateway.getSalesMetrics(QUERY)).toEqual({
      ok: false,
      error: { kind: 'network' },
    })
  })

  it('consulta abortada → network', async () => {
    const controller = new AbortController()
    controller.abort()
    const { gateway } = setup(() => Promise.reject(new DOMException('abortada', 'AbortError')))
    expect(await gateway.getSalesMetrics(QUERY, controller.signal)).toEqual({
      ok: false,
      error: { kind: 'network' },
    })
  })

  it('401 passa pelo fluxo de sessão', async () => {
    const { gateway, onUnauthorized } = setup(() => json({}, 401))
    expect(await gateway.getSalesMetrics(QUERY)).toEqual({
      ok: false,
      error: { kind: 'unauthorized' },
    })
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })
})
