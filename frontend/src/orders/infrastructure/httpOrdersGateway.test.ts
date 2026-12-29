import { afterEach, describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import { createHttpOrdersGateway } from './httpOrdersGateway'

const ID = '0b7a1f2e-2f0c-4a53-9f55-0a2d7a3b6c11'
const BASE = 'http://localhost:3000'

const summaryDto = {
  id: ID,
  number: 42,
  status: 'awaiting_payment',
  payment_status: 'pending',
  fulfillment_status: 'unfulfilled',
  contact_name: 'Maria',
  customer_id: null,
  item_count: 2,
  total: '115.90',
  currency: 'BRL',
  created_at: '2026-12-28T13:00:00.123456Z',
  expires_at: '2026-12-31T13:00:00Z',
}

const shipmentDto = {
  id: '5c1f3c0e-9e43-4a40-8f7b-7d9c5f0a2b11',
  status: 'in_transit',
  carrier: 'Correios',
  tracking_code: null,
  shipped_at: '2026-12-29T11:00:00Z',
  events: [
    {
      position: 1,
      kind: 'shipped',
      occurred_at: '2026-12-29T11:00:00Z',
      recorded_at: '2026-12-29T11:00:01Z',
      description: null,
      carrier: 'Correios',
      tracking_code: null,
      actor_user_id: ID,
    },
  ],
}

const detailDto = {
  id: ID,
  number: 42,
  status: 'cancelled',
  payment_status: 'cancelled',
  fulfillment_status: 'unfulfilled',
  created_at: '2026-12-28T13:00:00Z',
  expires_at: null,
  cancelled_at: '2026-12-29T13:00:00Z',
  cancel_reason: 'other',
  cancel_note: 'observação',
  confirmed_at: null,
  customer_id: ID,
  currency: 'BRL',
  items: [
    {
      product_id: null,
      variant_id: null,
      product_name: 'Camiseta',
      variant_name: 'Azul',
      sku: 'CAM',
      options: [{ name: 'Cor', value: 'Azul' }],
      quantity: 2,
      unit_price: '50.00',
      line_subtotal: '100.00',
      discount: '10.00',
      line_total: '90.00',
      requires_height: true,
      height_cm: 170,
    },
  ],
  subtotal: '100.00',
  discount: '10.00',
  shipping_fee: '15.90',
  total: '105.90',
  coupon: { code: 'BEMVINDA', discount_type: 'percentage', discount_value: '10.00' },
  shipping: {
    method_name: 'Padrão',
    fee: '15.90',
    earliest_date: '2027-01-02',
    latest_date: '2027-01-06',
    estimate_only: true,
  },
  contact: { name: 'Maria', email: 'maria@example.test', phone: null },
  shipping_address: {
    recipient_name: 'Maria',
    postal_code: '01310100',
    street: 'Avenida',
    number: '100',
    complement: null,
    district: 'Centro',
    city: 'São Paulo',
    state: 'SP',
    country: 'BR',
  },
  shipment: shipmentDto,
}

const errorBody = (code: string) => ({ error: { code, message: 'x' } })

function setup(status: number, body: unknown = {}, headers: Record<string, string> = {}) {
  const requests: Request[] = []
  const fetcher = vi.fn(async (input: Request) => {
    requests.push(input.clone())
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', ...headers },
    })
  })
  const onUnauthorized = vi.fn(async () => true)
  const credentials = createCredentialStore()
  credentials.set('token')
  const gateway = createHttpOrdersGateway({
    baseUrl: BASE,
    credentials,
    onUnauthorized,
    fetch: fetcher as unknown as typeof fetch,
  })
  return { gateway, requests, fetcher, onUnauthorized }
}

const QUERY = { limit: 25, offset: 0 }
const shipBody = { carrier: 'Correios', tracking_code: null, shipped_at: 1798542000 }
const eventBody = { kind: 'delivered', occurred_at: 1798542000, description: null } as const

afterEach(() => vi.restoreAllMocks())

describe('httpOrdersGateway', () => {
  it('lista com os filtros e converte o resumo', async () => {
    const { gateway, requests } = setup(200, { items: [summaryDto], limit: 25, offset: 0 })
    const result = await gateway.listOrders({ ...QUERY, status: 'confirmed', number: 3 })
    const url = new URL(requests[0].url)
    expect(requests[0].method).toBe('GET')
    expect(url.pathname).toBe('/api/v1/admin/orders')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      limit: '25',
      offset: '0',
      status: 'confirmed',
      number: '3',
    })
    expect(result).toEqual({
      ok: true,
      value: {
        items: [
          {
            id: ID,
            number: 42,
            status: 'awaiting_payment',
            paymentStatus: 'pending',
            fulfillmentStatus: 'unfulfilled',
            contactName: 'Maria',
            customerId: null,
            itemCount: 2,
            total: '115.90',
            createdAt: summaryDto.created_at,
            expiresAt: summaryDto.expires_at,
          },
        ],
      },
    })
  })

  it('converte o detalhe preservando o dinheiro como texto', async () => {
    const { gateway, requests } = setup(200, detailDto)
    const result = await gateway.getOrder(ID)
    expect(new URL(requests[0].url).pathname).toBe(`/api/v1/admin/orders/${ID}`)
    expect(result).toMatchObject({
      ok: true,
      value: {
        cancelReason: 'other',
        cancelNote: 'observação',
        customerId: ID,
        subtotal: '100.00',
        shippingFee: '15.90',
        items: [{ unitPrice: '50.00', lineTotal: '90.00', heightCm: 170, variantId: null }],
        coupon: { code: 'BEMVINDA', discountType: 'percentage', discountValue: '10.00' },
        shipping: { methodName: 'Padrão', earliestDate: '2027-01-02', estimateOnly: true },
        shippingAddress: { recipientName: 'Maria', postalCode: '01310100' },
        shipment: {
          status: 'in_transit',
          trackingCode: null,
          events: [{ position: 1, kind: 'shipped', recordedAt: '2026-12-29T11:00:01Z' }],
        },
      },
    })
    expect(JSON.stringify(result)).not.toContain('actor')
  })

  it.each([
    ['enum desconhecido', { ...detailDto, status: 'paid' }],
    ['dinheiro fora do padrão', { ...detailDto, total: '10' }],
    ['dinheiro numérico', { ...detailDto, subtotal: 100 }],
    ['instante inválido', { ...detailDto, created_at: 'ontem' }],
    ['motivo desconhecido', { ...detailDto, cancel_reason: 'x' }],
    [
      'evento desconhecido',
      {
        ...detailDto,
        shipment: { ...shipmentDto, events: [{ ...shipmentDto.events[0], kind: 'x' }] },
      },
    ],
    ['sem itens', { ...detailDto, items: undefined }],
  ])('corpo fora do contrato (%s) → unexpected', async (_name, body) => {
    const { gateway } = setup(200, body)
    expect(await gateway.getOrder(ID)).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })

  it('confirmar não envia corpo', async () => {
    const { gateway, requests } = setup(200, detailDto)
    expect((await gateway.confirmOrder(ID)).ok).toBe(true)
    expect(requests[0].method).toBe('POST')
    expect(new URL(requests[0].url).pathname).toBe(`/api/v1/admin/orders/${ID}/confirm`)
    expect(await requests[0].text()).toBe('')
  })

  it('cancelar envia motivo e observação', async () => {
    const { gateway, requests } = setup(200, detailDto)
    await gateway.cancelOrder(ID, { reason: 'other', note: 'x' })
    expect(new URL(requests[0].url).pathname).toBe(`/api/v1/admin/orders/${ID}/cancel`)
    expect(await requests[0].json()).toEqual({ reason: 'other', note: 'x' })
  })

  it.each([200, 201])('expedir com %i envia a chave e devolve a expedição', async (status) => {
    const { gateway, requests } = setup(status, shipmentDto)
    const result = await gateway.shipOrder(ID, shipBody, 'chave-1')
    expect(new URL(requests[0].url).pathname).toBe(`/api/v1/admin/orders/${ID}/shipment`)
    expect(requests[0].headers.get('Idempotency-Key')).toBe('chave-1')
    expect(await requests[0].json()).toEqual(shipBody)
    expect(result).toMatchObject({ ok: true, value: { id: shipmentDto.id } })
  })

  it('evento envia a chave no caminho de eventos', async () => {
    const { gateway, requests } = setup(201, shipmentDto)
    await gateway.appendShipmentEvent(ID, eventBody, 'chave-2')
    expect(new URL(requests[0].url).pathname).toBe(`/api/v1/admin/orders/${ID}/shipment/events`)
    expect(requests[0].headers.get('Idempotency-Key')).toBe('chave-2')
    expect(await requests[0].json()).toEqual(eventBody)
  })

  type Gateway = ReturnType<typeof createHttpOrdersGateway>
  const operations: [string, (gateway: Gateway) => Promise<unknown>, string[]][] = [
    ['confirmar', (g) => g.confirmOrder(ID), ['order_transition_not_allowed']],
    [
      'cancelar',
      (g) => g.cancelOrder(ID, { reason: 'other', note: 'x' }),
      ['order_transition_not_allowed'],
    ],
    [
      'expedir',
      (g) => g.shipOrder(ID, shipBody, 'k'),
      ['order_transition_not_allowed', 'insufficient_stock', 'idempotency_key_conflict'],
    ],
    [
      'evento',
      (g) => g.appendShipmentEvent(ID, eventBody, 'k'),
      ['shipment_closed', 'order_transition_not_allowed', 'idempotency_key_conflict'],
    ],
  ]

  it.each(operations)('409 de %s: código conhecido vira reason', async (_name, call, codes) => {
    for (const code of codes) {
      const { gateway } = setup(409, errorBody(code))
      expect(await call(gateway)).toEqual({
        ok: false,
        error: { kind: 'conflict', reason: code },
      })
    }
    const { gateway } = setup(409, errorBody('outro_codigo'))
    expect(await call(gateway)).toEqual({ ok: false, error: { kind: 'conflict' } })
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not_found'],
    [413, 'validation'],
    [422, 'validation'],
    [503, 'unavailable'],
    [500, 'unexpected'],
  ])('status %i → %s', async (status, kind) => {
    const { gateway } = setup(status, errorBody('x'))
    expect(await gateway.shipOrder(ID, shipBody, 'k')).toEqual({ ok: false, error: { kind } })
  })

  it('429 → unavailable com Retry-After', async () => {
    const { gateway } = setup(429, errorBody('x'), { 'Retry-After': '30' })
    expect(await gateway.confirmOrder(ID)).toEqual({
      ok: false,
      error: { kind: 'unavailable', retryAfterSeconds: 30 },
    })
  })

  it('falha de transporte → network', async () => {
    const gateway = createHttpOrdersGateway({
      baseUrl: BASE,
      credentials: createCredentialStore(),
      onUnauthorized: async () => false,
      fetch: (async () => {
        throw new TypeError('rede')
      }) as unknown as typeof fetch,
    })
    expect(await gateway.getOrder(ID)).toEqual({ ok: false, error: { kind: 'network' } })
  })

  it('consultas usam o sinal', async () => {
    const { gateway, requests } = setup(200, detailDto)
    const controller = new AbortController()
    await gateway.getOrder(ID, controller.signal)
    controller.abort()
    expect(requests[0].signal).toBeDefined()
  })

  it('após renovar a sessão só a consulta é repetida', async () => {
    const read = setup(401, errorBody('unauthenticated'))
    await read.gateway.getOrder(ID)
    expect(read.fetcher).toHaveBeenCalledTimes(2)
    const write = setup(401, errorBody('unauthenticated'))
    await write.gateway.shipOrder(ID, shipBody, 'k')
    expect(write.fetcher).toHaveBeenCalledTimes(1)
  })

  it('nada é registrado no console', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      vi.spyOn(console, method),
    )
    await setup(200, detailDto).gateway.getOrder(ID)
    await setup(500, {}).gateway.shipOrder(ID, shipBody, 'k')
    for (const spy of spies) expect(spy).not.toHaveBeenCalled()
  })
})
