import { describe, expect, it, vi } from 'vitest'
import type { CatalogErrorKind } from '../../catalog/domain/category'
import { createCredentialStore } from '../../identity/application/credentials'
import { createHttpMaterialStockGateway } from './httpMaterialStockGateway'

type Responder = (request: Request) => Response | Promise<Response>

const MATERIAL_ID = '11111111-1111-4111-8111-111111111111'
const BASE = `http://api.test/api/v1/admin/inventory/materials/${MATERIAL_ID}`
const errorBody = { error: { code: 'code', message: 'mensagem do servidor' } }

const movementDto = {
  id: '22222222-2222-4222-8222-222222222222',
  material_id: MATERIAL_ID,
  location_id: '33333333-3333-4333-8333-333333333333',
  movement_type: 'inbound',
  quantity_delta: '1.5',
  input_quantity: '150',
  input_unit: 'cm',
  base_unit: 'm',
  reason: 'opening_stock',
  note: null,
  balance_after: '12.5',
  actor_user_id: '44444444-4444-4444-8444-444444444444',
  occurred_at: '2026-12-18T17:05:00Z',
}
const balanceDto = {
  material_id: MATERIAL_ID,
  location_id: '33333333-3333-4333-8333-333333333333',
  location_name: 'Principal',
  quantity: '12.5',
  unit: 'm',
}
const movement = {
  id: movementDto.id,
  materialId: MATERIAL_ID,
  type: 'inbound',
  quantityDelta: '1.5',
  inputQuantity: '150',
  inputUnit: 'cm',
  baseUnit: 'm',
  reason: 'opening_stock',
  note: null,
  balanceAfter: '12.5',
  occurredAt: '2026-12-18T17:05:00Z',
}

function setup(responder: Responder, onUnauthorized = vi.fn(async () => false)) {
  const requests: Request[] = []
  const credentials = createCredentialStore()
  credentials.set('secret-token')
  const fetcher = vi.fn(async (request: Request) => {
    requests.push(request.clone())
    return responder(request)
  }) as unknown as typeof fetch
  const gateway = createHttpMaterialStockGateway({
    baseUrl: 'http://api.test/',
    credentials,
    onUnauthorized,
    fetch: fetcher,
  })
  return { gateway, requests, onUnauthorized }
}

const status = (code: number) => () => Response.json(errorBody, { status: code })

const CODES = [401, 403, 404, 409, 422, 429, 500, 502, 503]
const unexpected = { ok: false, error: { kind: 'unexpected' } }

describe('getBalance', () => {
  it('consulta o saldo do material na unidade-base', async () => {
    const { gateway, requests } = setup(() => Response.json(balanceDto))
    expect(await gateway.getBalance(MATERIAL_ID)).toEqual({
      ok: true,
      value: { materialId: MATERIAL_ID, quantity: '12.5', unit: 'm' },
    })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(`${BASE}/stock`)
    expect(requests[0].headers.get('Authorization')).toBe('Bearer secret-token')
  })

  const MAP: Partial<Record<number, CatalogErrorKind>> = {
    401: 'unauthorized',
    403: 'forbidden',
    404: 'not_found',
  }
  it.each(CODES.map((code) => [code, MAP[code] ?? 'unexpected'] as const))(
    '%i → %s',
    async (code, kind) => {
      const { gateway } = setup(status(code))
      expect(await gateway.getBalance(MATERIAL_ID)).toEqual({ ok: false, error: { kind } })
    },
  )

  it.each([
    ['material diferente', { ...balanceDto, material_id: 'outro' }],
    ['quantidade com sete casas', { ...balanceDto, quantity: '1.1234567' }],
    ['quantidade negativa', { ...balanceDto, quantity: '-1' }],
    ['quantidade numérica', { ...balanceDto, quantity: 12.5 }],
    ['unidade fora do catálogo', { ...balanceDto, unit: 'km' }],
    ['sem corpo objeto', null],
  ])('200 fora do formato (%s) → unexpected', async (_name, body) => {
    const { gateway } = setup(() => Response.json(body))
    expect(await gateway.getBalance(MATERIAL_ID)).toEqual(unexpected)
  })

  it('falha de transporte → network', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.getBalance(MATERIAL_ID)).toEqual({
      ok: false,
      error: { kind: 'network' },
    })
  })
})

describe('listMovements', () => {
  it('envia limit e offset e mapeia os campos', async () => {
    const { gateway, requests } = setup(() => Response.json([movementDto]))
    expect(await gateway.listMovements(MATERIAL_ID, { limit: 25, offset: 50 })).toEqual({
      ok: true,
      value: [movement],
    })
    const url = new URL(requests[0].url)
    expect(url.origin + url.pathname).toBe(`${BASE}/movements`)
    expect(url.searchParams.get('limit')).toBe('25')
    expect(url.searchParams.get('offset')).toBe('50')
  })

  it('não expõe o autor do movimento', async () => {
    const { gateway } = setup(() => Response.json([movementDto]))
    const result = await gateway.listMovements(MATERIAL_ID, { limit: 25, offset: 0 })
    expect(JSON.stringify(result)).not.toContain(movementDto.actor_user_id)
  })

  it('lista vazia e motivo desconhecido preservado', async () => {
    const empty = setup(() => Response.json([]))
    expect(await empty.gateway.listMovements(MATERIAL_ID, { limit: 25, offset: 0 })).toEqual({
      ok: true,
      value: [],
    })
    const odd = setup(() => Response.json([{ ...movementDto, reason: 'algo_novo' }]))
    const result = await odd.gateway.listMovements(MATERIAL_ID, { limit: 25, offset: 0 })
    expect(result).toMatchObject({ ok: true, value: [{ reason: 'algo_novo' }] })
  })

  const MAP: Partial<Record<number, CatalogErrorKind>> = {
    401: 'unauthorized',
    403: 'forbidden',
    404: 'not_found',
    422: 'validation',
  }
  it.each(CODES.map((code) => [code, MAP[code] ?? 'unexpected'] as const))(
    '%i → %s',
    async (code, kind) => {
      const { gateway } = setup(status(code))
      expect(await gateway.listMovements(MATERIAL_ID, { limit: 25, offset: 0 })).toEqual({
        ok: false,
        error: { kind },
      })
    },
  )

  it.each([
    ['lista que não é array', { items: [] }],
    ['material diferente', [{ ...movementDto, material_id: 'outro' }]],
    ['tipo desconhecido', [{ ...movementDto, movement_type: 'transfer' }]],
    ['quantidade com sete casas', [{ ...movementDto, input_quantity: '1.1234567' }]],
    ['delta numérico', [{ ...movementDto, quantity_delta: 1.5 }]],
    ['unidade fora do catálogo', [{ ...movementDto, input_unit: 'km' }]],
    ['unidade-base fora do catálogo', [{ ...movementDto, base_unit: 'km' }]],
    ['saldo negativo', [{ ...movementDto, balance_after: '-1' }]],
    ['observação inválida', [{ ...movementDto, note: 3 }]],
    ['data inválida', [{ ...movementDto, occurred_at: 'ontem' }]],
    ['um item inválido', [movementDto, { ...movementDto, id: '' }]],
  ])('200 fora do formato (%s) → unexpected', async (_name, body) => {
    const { gateway } = setup(() => Response.json(body))
    expect(await gateway.listMovements(MATERIAL_ID, { limit: 25, offset: 0 })).toEqual(unexpected)
  })

  it('falha de transporte → network', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.listMovements(MATERIAL_ID, { limit: 25, offset: 0 })).toEqual({
      ok: false,
      error: { kind: 'network' },
    })
  })
})

const KEY = '55555555-5555-4555-8555-555555555555'
const request = {
  type: 'inbound',
  unitCode: 'cm',
  quantity: '150',
  reason: 'opening_stock',
  note: null,
  unitCost: null,
} as const

describe('record', () => {
  it('envia a chave e o corpo exato, sem note nem unit_cost quando nulos', async () => {
    const { gateway, requests } = setup(() => Response.json(movementDto, { status: 201 }))
    expect(await gateway.record(MATERIAL_ID, request, KEY)).toEqual({ ok: true, value: movement })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(`${BASE}/movements`)
    expect(requests[0].headers.get('Idempotency-Key')).toBe(KEY)
    expect(await requests[0].json()).toEqual({
      movement_type: 'inbound',
      quantity: '150',
      unit_code: 'cm',
      reason: 'opening_stock',
    })
  })

  it('inclui note e unit_cost como texto exato quando presentes', async () => {
    const { gateway, requests } = setup(() => Response.json(movementDto, { status: 201 }))
    await gateway.record(MATERIAL_ID, { ...request, note: 'Lote 7', unitCost: '12.345678' }, KEY)
    expect(await requests[0].json()).toEqual({
      movement_type: 'inbound',
      quantity: '150',
      unit_code: 'cm',
      reason: 'opening_stock',
      note: 'Lote 7',
      unit_cost: '12.345678',
    })
  })

  it('201 e 200 (repetição idempotente) são sucesso', async () => {
    const created = setup(() => Response.json(movementDto, { status: 201 }))
    const repeated = setup(() => Response.json(movementDto, { status: 200 }))
    expect((await created.gateway.record(MATERIAL_ID, request, KEY)).ok).toBe(true)
    expect((await repeated.gateway.record(MATERIAL_ID, request, KEY)).ok).toBe(true)
  })

  const MAP: Partial<Record<number, CatalogErrorKind>> = {
    401: 'unauthorized',
    403: 'forbidden',
    404: 'not_found',
    409: 'conflict',
    422: 'validation',
  }
  it.each(CODES.map((code) => [code, MAP[code] ?? 'unexpected'] as const))(
    '%i → %s, sem repetir a chamada',
    async (code, kind) => {
      const { gateway, requests } = setup(
        status(code),
        vi.fn(async () => true),
      )
      expect(await gateway.record(MATERIAL_ID, request, KEY)).toEqual({
        ok: false,
        error: { kind },
      })
      expect(requests).toHaveLength(1)
    },
  )

  it('201 fora do formato → unexpected', async () => {
    const { gateway } = setup(() =>
      Response.json({ ...movementDto, material_id: 'outro' }, { status: 201 }),
    )
    expect(await gateway.record(MATERIAL_ID, request, KEY)).toEqual(unexpected)
  })

  it('falha de transporte → network, sem repetir', async () => {
    const { gateway, requests } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await gateway.record(MATERIAL_ID, request, KEY)).toEqual({
      ok: false,
      error: { kind: 'network' },
    })
    expect(requests).toHaveLength(1)
  })
})

const availabilityDto = {
  material_id: MATERIAL_ID,
  base_unit: 'm',
  on_hand: '12.5',
  reserved: '15',
  available: '-2.5',
  reservations: [
    {
      id: '66666666-6666-4666-8666-666666666666',
      origin_kind: 'production_order',
      origin_id: '77777777-7777-4777-8777-777777777777',
      quantity: '15.123456789',
      consumed_quantity: '5',
      created_at: '2026-12-18T17:05:00Z',
    },
  ],
  reservations_truncated: false,
}

describe('getAvailability', () => {
  it('consulta o contrato de estoque e mapeia totais negativos e casas livres', async () => {
    const { gateway, requests } = setup(() => Response.json(availabilityDto))
    expect(await gateway.getAvailability(MATERIAL_ID)).toEqual({
      ok: true,
      value: {
        materialId: MATERIAL_ID,
        baseUnit: 'm',
        onHand: '12.5',
        reserved: '15',
        available: '-2.5',
        reservations: [
          {
            id: '66666666-6666-4666-8666-666666666666',
            originKind: 'production_order',
            originId: '77777777-7777-4777-8777-777777777777',
            quantity: '15.123456789',
            consumedQuantity: '5',
            createdAt: '2026-12-18T17:05:00Z',
          },
        ],
        truncated: false,
      },
    })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(`${BASE}/availability`)
  })

  const MAP: Partial<Record<number, CatalogErrorKind>> = {
    401: 'unauthorized',
    403: 'forbidden',
    404: 'not_found',
    422: 'validation',
    503: 'unavailable',
  }
  it.each(CODES.map((code) => [code, MAP[code] ?? 'unexpected'] as const))(
    '%i → %s',
    async (code, kind) => {
      const { gateway } = setup(status(code))
      expect(await gateway.getAvailability(MATERIAL_ID)).toEqual({ ok: false, error: { kind } })
    },
  )

  it.each([
    ['material diferente', { ...availabilityDto, material_id: 'outro' }],
    ['unidade fora do catálogo', { ...availabilityDto, base_unit: 'km' }],
    ['total numérico', { ...availabilityDto, available: -2.5 }],
    ['total com vírgula', { ...availabilityDto, on_hand: '1,5' }],
    ['reservas que não são lista', { ...availabilityDto, reservations: {} }],
    ['sem indicador de truncamento', { ...availabilityDto, reservations_truncated: undefined }],
    [
      'reserva com quantidade inválida',
      {
        ...availabilityDto,
        reservations: [{ ...availabilityDto.reservations[0], quantity: 'abc' }],
      },
    ],
  ])('200 fora do formato (%s) → unexpected', async (_name, body) => {
    const { gateway } = setup(() => Response.json(body))
    expect(await gateway.getAvailability(MATERIAL_ID)).toEqual(unexpected)
  })

  it('reservas truncadas e outra origem são preservadas', async () => {
    const { gateway } = setup(() =>
      Response.json({
        ...availabilityDto,
        reservations_truncated: true,
        reservations: [{ ...availabilityDto.reservations[0], origin_kind: 'outro' }],
      }),
    )
    expect(await gateway.getAvailability(MATERIAL_ID)).toMatchObject({
      ok: true,
      value: { truncated: true, reservations: [{ originKind: 'outro' }] },
    })
  })
})
