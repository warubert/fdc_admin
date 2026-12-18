import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCredentialStore } from '../../identity/application/credentials'
import type { CatalogErrorKind } from '../../catalog/domain/category'
import type { MovementRequest } from '../domain/stock'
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
        },
        expect.objectContaining({ id: 'm2', type: 'outbound', delta: -3 }),
      ],
    })
  })

  it('preserva motivo desconhecido e de produção', async () => {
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

describe('record', () => {
  const request: MovementRequest = {
    type: 'inbound',
    quantity: 10,
    reason: 'opening_stock',
    note: null,
    unitCost: null,
  }

  it('envia a chave e o corpo mínimo', async () => {
    const { gateway, requests } = setup(() => Response.json(movementDto, { status: 201 }))
    const result = await gateway.record(VARIANT_ID, request, KEY)
    expect(result).toMatchObject({ ok: true, value: { id: movementDto.id, balanceAfter: 10 } })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(`${BASE}/movements`)
    expect(requests[0].headers.get('Idempotency-Key')).toBe(KEY)
    expect(await requests[0].json()).toEqual({
      movement_type: 'inbound',
      quantity: 10,
      reason: 'opening_stock',
    })
  })

  it('inclui observação e custo (texto exato) quando presentes', async () => {
    const { gateway, requests } = setup(() => Response.json(movementDto, { status: 201 }))
    await gateway.record(
      VARIANT_ID,
      { type: 'adjustment', quantity: -2, reason: 'other', note: 'conferi', unitCost: '12.345678' },
      KEY,
    )
    const text = await requests[0].text()
    expect(JSON.parse(text)).toEqual({
      movement_type: 'adjustment',
      quantity: -2,
      reason: 'other',
      note: 'conferi',
      unit_cost: '12.345678',
    })
    expect(text).toContain('"unit_cost":"12.345678"')
  })

  it('aceita 200 (repetição idempotente)', async () => {
    const { gateway } = setup(() => Response.json(movementDto, { status: 200 }))
    expect(await gateway.record(VARIANT_ID, request, KEY)).toMatchObject({ ok: true })
  })

  it.each([
    ['variante diferente', { ...movementDto, variant_id: 'outra' }],
    ['delta zero', { ...movementDto, quantity_delta: 0 }],
    ['saldo negativo', { ...movementDto, balance_after: -3 }],
    ['sem corpo', null],
  ])('201 fora do formato (%s) → unexpected', async (_name, body) => {
    const { gateway } = setup(() => Response.json(body, { status: 201 }))
    expect(await gateway.record(VARIANT_ID, request, KEY)).toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })

  it.each([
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
    expect(await gateway.record(VARIANT_ID, request, KEY)).toEqual({
      ok: false,
      error: { kind },
    })
  })

  it('falha de transporte → network', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.record(VARIANT_ID, request, KEY)).toEqual({
      ok: false,
      error: { kind: 'network' },
    })
  })

  it('401 não gera segunda requisição do POST', async () => {
    const onUnauthorized = vi.fn(async () => true)
    const { gateway, requests } = setup(status(401), onUnauthorized)
    expect(await gateway.record(VARIANT_ID, request, KEY)).toEqual({
      ok: false,
      error: { kind: 'unauthorized' },
    })
    expect(requests).toHaveLength(1)
  })
})
