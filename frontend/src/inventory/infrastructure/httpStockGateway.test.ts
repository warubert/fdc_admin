import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import type { CatalogErrorKind } from '../../catalog/domain/category'
import type { StockSetRequest } from '../domain/stock'
import { createHttpStockGateway } from './httpStockGateway'

type Responder = (request: Request) => Response | Promise<Response>

const VARIANT_ID = '00000000-0000-0000-0000-0000000000v1'
const BASE = `http://api.test/api/v1/admin/inventory/variants/${VARIANT_ID}`
const errorBody = { error: { code: 'code', message: 'mensagem do servidor' } }
const KEY = '11111111-1111-4111-8111-111111111111'

const movementDto = {
  id: '00000000-0000-0000-0000-0000000000m1',
  variant_id: VARIANT_ID,
  location_id: '00000000-0000-0000-0000-0000000000l1',
  movement_type: 'inbound',
  quantity_delta: 10,
  reason: 'opening_stock',
  note: null,
  balance_after: 10,
  actor_user_id: '00000000-0000-0000-0000-0000000000u1',
  occurred_at: '2026-12-18T17:05:00Z',
}
const balanceDto = {
  variant_id: VARIANT_ID,
  location_id: 'l',
  location_name: 'Principal',
  quantity: 12,
  unit: 'unit',
}

function setup(responder: Responder, onUnauthorized = vi.fn(async () => false)) {
  const requests: Request[] = []
  const credentials = createCredentialStore()
  credentials.set('secret-token')
  const fetcher = vi.fn(async (request: Request) => {
    requests.push(request.clone())
    return responder(request)
  }) as unknown as typeof fetch
  const gateway = createHttpStockGateway({
    baseUrl: 'http://api.test/',
    credentials,
    onUnauthorized,
    fetch: fetcher,
  })
  return { gateway, requests, onUnauthorized }
}

const status = (code: number) => () => Response.json(errorBody, { status: code })

let consoleSpies: ReturnType<typeof vi.spyOn>[] = []
beforeEach(() => {
  consoleSpies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation(() => {}),
  )
})
afterEach(() => {
  for (const spy of consoleSpies) {
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  }
})

const READ_MAP: Partial<Record<number, CatalogErrorKind>> = {
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not_found',
  503: 'unavailable',
}
const CODES = [401, 403, 404, 409, 422, 429, 500, 503]

describe('getBalance', () => {
  it('consulta o saldo da variante', async () => {
    const { gateway, requests } = setup(() => Response.json(balanceDto))
    expect(await gateway.getBalance(VARIANT_ID)).toEqual({
      ok: true,
      value: { variantId: VARIANT_ID, quantity: 12 },
    })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(`${BASE}/stock`)
    expect(requests[0].headers.get('Authorization')).toBe('Bearer secret-token')
  })

  it.each(CODES.map((code) => [code, READ_MAP[code] ?? 'unexpected'] as const))(
    '%i → %s',
    async (code, kind) => {
      const { gateway } = setup(status(code))
      expect(await gateway.getBalance(VARIANT_ID)).toEqual({ ok: false, error: { kind } })
    },
  )

  it.each([
    ['variante diferente', { ...balanceDto, variant_id: 'outra' }],
    ['quantidade negativa', { ...balanceDto, quantity: -1 }],
    ['quantidade decimal', { ...balanceDto, quantity: 1.5 }],
    ['quantidade em texto', { ...balanceDto, quantity: '12' }],
    ['sem corpo objeto', null],
  ])('200 fora do formato (%s) → unexpected', async (_name, body) => {
    const { gateway } = setup(() => Response.json(body))
    expect(await gateway.getBalance(VARIANT_ID)).toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })

  it('falha de transporte → network', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.getBalance(VARIANT_ID)).toEqual({ ok: false, error: { kind: 'network' } })
  })
})

describe('listMovements', () => {
  it('pede a página e devolve os movimentos na ordem recebida', async () => {
    const second = { ...movementDto, id: 'm2', movement_type: 'outbound', quantity_delta: -3 }
    const { gateway, requests } = setup(() => Response.json([movementDto, second]))
    const result = await gateway.listMovements(VARIANT_ID, { limit: 25, offset: 50 })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(`${BASE}/movements?limit=25&offset=50`)
    expect(result).toEqual({
      ok: true,
      value: [
        {
          id: movementDto.id,
          variantId: VARIANT_ID,
          type: 'inbound',
          delta: 10,
          reason: 'opening_stock',
          note: null,
          balanceAfter: 10,
          occurredAt: '2026-12-18T17:05:00Z',
          orderId: null,
        },
        expect.objectContaining({ id: 'm2', type: 'outbound', delta: -3 }),
      ],
    })
  })

  it.each([
    ['venda', { type: 'sales_order', id: 'pedido-1' }, 'pedido-1'],
    ['sem referência', null, null],
    ['ausente', undefined, null],
    ['de outro tipo', { type: 'purchase', id: 'x' }, null],
    ['sem id', { type: 'sales_order' }, null],
  ])('referência (%s) → orderId', async (_name, reference, orderId) => {
    const { gateway } = setup(() => Response.json([{ ...movementDto, reference }]))
    const result = await gateway.listMovements(VARIANT_ID, { limit: 25, offset: 0 })
    expect(result).toMatchObject({ ok: true, value: [{ orderId }] })
  })

  it('preserva motivo desconhecido como texto', async () => {
    const { gateway } = setup(() =>
      Response.json([
        { ...movementDto, reason: 'production_output' },
        { ...movementDto, id: 'm3', reason: 'novo_motivo', note: 'obs' },
      ]),
    )
    const result = await gateway.listMovements(VARIANT_ID, { limit: 25, offset: 0 })
    expect(result).toMatchObject({
      ok: true,
      value: [{ reason: 'production_output' }, { reason: 'novo_motivo', note: 'obs' }],
    })
  })

  it.each(
    CODES.map(
      (code) => [code, code === 422 ? 'validation' : (READ_MAP[code] ?? 'unexpected')] as const,
    ),
  )('%i → %s', async (code, kind) => {
    const { gateway } = setup(status(code))
    expect(await gateway.listMovements(VARIANT_ID, { limit: 25, offset: 0 })).toEqual({
      ok: false,
      error: { kind },
    })
  })

  it.each([
    ['não é array', { items: [] }],
    ['variante diferente', [{ ...movementDto, variant_id: 'outra' }]],
    ['tipo fora do enum', [{ ...movementDto, movement_type: 'transfer' }]],
    ['delta decimal', [{ ...movementDto, quantity_delta: 1.5 }]],
    ['delta zero', [{ ...movementDto, quantity_delta: 0 }]],
    ['saldo negativo', [{ ...movementDto, balance_after: -1 }]],
    ['saldo decimal', [{ ...movementDto, balance_after: 0.5 }]],
    ['data inválida', [{ ...movementDto, occurred_at: 'ontem' }]],
    ['observação número', [{ ...movementDto, note: 5 }]],
    ['sem id', [{ ...movementDto, id: undefined }]],
    ['motivo não texto', [{ ...movementDto, reason: 3 }]],
  ])('200 fora do formato (%s) → unexpected', async (_name, body) => {
    const { gateway } = setup(() => Response.json(body))
    expect(await gateway.listMovements(VARIANT_ID, { limit: 25, offset: 0 })).toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })

  it('falha de transporte → network', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.listMovements(VARIANT_ID, { limit: 25, offset: 0 })).toEqual({
      ok: false,
      error: { kind: 'network' },
    })
  })
})

describe('setStock', () => {
  const request: StockSetRequest = { quantity: 25, note: null }
  const adjustmentDto = {
    ...movementDto,
    movement_type: 'adjustment',
    quantity_delta: 13,
    reason: 'inventory_count',
    balance_after: 25,
  }
  const resultDto = {
    variant_id: VARIANT_ID,
    previous_quantity: 12,
    quantity: 25,
    movement: adjustmentDto,
    replayed: false,
  }

  it('envia PUT com a chave e o corpo mínimo e devolve o resultado', async () => {
    const { gateway, requests } = setup(() => Response.json(resultDto))
    const result = await gateway.setStock(VARIANT_ID, request, KEY)
    expect(result).toEqual({
      ok: true,
      value: {
        variantId: VARIANT_ID,
        previousQuantity: 12,
        quantity: 25,
        movement: expect.objectContaining({ type: 'adjustment', delta: 13, balanceAfter: 25 }),
        replayed: false,
      },
    })
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(`${BASE}/stock`)
    expect(requests[0].headers.get('Idempotency-Key')).toBe(KEY)
    expect(await requests[0].json()).toEqual({ quantity: 25 })
  })

  it('inclui a observação quando presente e nunca envia custo', async () => {
    const { gateway, requests } = setup(() => Response.json(resultDto))
    await gateway.setStock(VARIANT_ID, { quantity: 25, note: 'Contagem' }, KEY)
    expect(await requests[0].json()).toEqual({ quantity: 25, note: 'Contagem' })
  })

  it('movimento nulo: o saldo já era o informado', async () => {
    const { gateway } = setup(() =>
      Response.json({ ...resultDto, previous_quantity: 25, movement: null }),
    )
    expect(await gateway.setStock(VARIANT_ID, request, KEY)).toMatchObject({
      ok: true,
      value: { previousQuantity: 25, quantity: 25, movement: null },
    })
  })

  it('repetição idempotente devolve replayed', async () => {
    const { gateway } = setup(() => Response.json({ ...resultDto, replayed: true }))
    expect(await gateway.setStock(VARIANT_ID, request, KEY)).toMatchObject({
      ok: true,
      value: { replayed: true },
    })
  })

  it.each([
    ['variante diferente', { ...resultDto, variant_id: 'outra' }],
    ['quantidade negativa', { ...resultDto, quantity: -1 }],
    ['saldo anterior não inteiro', { ...resultDto, previous_quantity: 1.5 }],
    [
      'movimento fora do formato',
      { ...resultDto, movement: { ...adjustmentDto, quantity_delta: 0 } },
    ],
    ['sem replayed', { ...resultDto, replayed: undefined }],
    ['sem corpo', null],
  ])('200 fora do formato (%s) → unexpected', async (_name, body) => {
    const { gateway } = setup(() => Response.json(body))
    expect(await gateway.setStock(VARIANT_ID, request, KEY)).toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })

  it.each([
    [201, 'unexpected'],
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not_found'],
    [409, 'conflict'],
    [422, 'validation'],
    [429, 'unexpected'],
    [500, 'unexpected'],
    [503, 'unavailable'],
  ])('%i → %s', async (code, kind) => {
    const { gateway } = setup(status(code))
    expect(await gateway.setStock(VARIANT_ID, request, KEY)).toEqual({
      ok: false,
      error: { kind },
    })
  })

  it('falha de transporte → network', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.setStock(VARIANT_ID, request, KEY)).toEqual({
      ok: false,
      error: { kind: 'network' },
    })
  })

  it('401 não gera segunda requisição do PUT', async () => {
    const onUnauthorized = vi.fn(async () => true)
    const { gateway, requests } = setup(status(401), onUnauthorized)
    expect(await gateway.setStock(VARIANT_ID, request, KEY)).toEqual({
      ok: false,
      error: { kind: 'unauthorized' },
    })
    expect(requests).toHaveLength(1)
  })
})
