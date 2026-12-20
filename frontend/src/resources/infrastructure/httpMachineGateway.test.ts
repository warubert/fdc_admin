import { describe, expect, it, vi } from 'vitest'
import { createHttpMachineGateway } from './httpMachineGateway'
import { BASE, conflict, expectNoConsole, setupGateway, status } from './testing/gatewayHarness'

expectNoConsole()

const ID = '22222222-2222-4222-8222-222222222222'
const CENTER = '11111111-1111-4111-8111-111111111111'
const RATE_ID = '55555555-5555-4555-8555-555555555555'
const stamps = { created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-01T10:00:00Z' }
const dto = {
  id: ID,
  name: 'Reta 1',
  code: 'RT1',
  work_center_id: CENTER,
  work_center_code: 'COST',
  status: 'active',
  ...stamps,
}
const value = {
  id: ID,
  name: 'Reta 1',
  code: 'RT1',
  workCenterId: CENTER,
  workCenterCode: 'COST',
  status: 'active',
}
const input = { name: 'Reta 1', code: 'RT1', workCenterId: CENTER }
const unexpectedError = { ok: false, error: { kind: 'unexpected' } }

const setup = (
  responder: Parameters<typeof setupGateway>[1],
  onUnauthorized?: () => Promise<boolean>,
) =>
  setupGateway(
    createHttpMachineGateway,
    responder,
    onUnauthorized ? vi.fn(onUnauthorized) : undefined,
  )

type Gateway = ReturnType<typeof createHttpMachineGateway>
const OPERATIONS: Record<string, (gateway: Gateway) => Promise<unknown>> = {
  list: (g) => g.list({ limit: 25, offset: 0, status: null, workCenterId: null }),
  get: (g) => g.get(ID),
  create: (g) => g.create(input),
  update: (g) => g.update(ID, input),
  setStatus: (g) => g.setStatus(ID, 'inactive'),
}

describe('mapa de status por operação', () => {
  const COMMON = { 401: 'unauthorized', 403: 'forbidden', 503: 'unavailable' }
  const MAP: Record<string, Partial<Record<number, string>>> = {
    list: { ...COMMON, 422: 'validation' },
    get: { ...COMMON, 404: 'not_found' },
    create: { ...COMMON, 404: 'not_found', 409: 'conflict', 422: 'validation' },
    update: { ...COMMON, 404: 'not_found', 409: 'conflict', 422: 'validation' },
    setStatus: { ...COMMON, 404: 'not_found', 422: 'validation' },
  }
  const cases = Object.entries(MAP).flatMap(([operation, map]) =>
    [400, 401, 403, 404, 409, 422, 500, 503].map(
      (code) => [operation, code, map[code] ?? 'unexpected'] as const,
    ),
  )

  it.each(cases)('%s: %i → %s', async (operation, code, kind) => {
    const { gateway } = setup(status(code))
    expect(await OPERATIONS[operation](gateway)).toEqual({ ok: false, error: { kind } })
  })

  it.each(Object.keys(OPERATIONS))('%s: falha de transporte vira network', async (operation) => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await OPERATIONS[operation](gateway)).toEqual({ ok: false, error: { kind: 'network' } })
  })
})

describe('cadastro', () => {
  it('list envia página, estado e centro; filtros ausentes são omitidos', async () => {
    const { gateway, requests } = setup(() => Response.json([dto]))
    expect(
      await gateway.list({ limit: 25, offset: 25, status: 'active', workCenterId: CENTER }),
    ).toEqual({ ok: true, value: [value] })
    expect(requests[0].url).toBe(
      `${BASE}/machines?limit=25&offset=25&status=active&work_center_id=${CENTER}`,
    )
    await gateway.list({ limit: 25, offset: 0, status: null, workCenterId: null })
    expect(requests[1].url).toBe(`${BASE}/machines?limit=25&offset=0`)
  })

  it.each([
    ['centro ausente', [{ ...dto, work_center_id: undefined }]],
    ['código do centro ausente', [{ ...dto, work_center_code: undefined }]],
    ['estado fora do enum', [{ ...dto, status: 'x' }]],
  ])('list com corpo inválido (%s) vira unexpected', async (_, body) => {
    const { gateway } = setup(() => Response.json(body))
    expect(await OPERATIONS.list(gateway)).toEqual(unexpectedError)
  })

  it('get devolve a máquina; id diferente vira unexpected', async () => {
    const { gateway, requests } = setup(() => Response.json(dto))
    expect(await gateway.get(ID)).toEqual({ ok: true, value })
    expect(requests[0].url).toBe(`${BASE}/machines/${ID}`)
    const other = setup(() => Response.json({ ...dto, id: 'outro' }))
    expect(await other.gateway.get(ID)).toEqual(unexpectedError)
  })

  it('create envia work_center_id no corpo', async () => {
    const { gateway, requests } = setup(() => Response.json(dto, { status: 201 }))
    expect(await gateway.create(input)).toEqual({ ok: true, value })
    expect(requests[0].method).toBe('POST')
    expect(await requests[0].json()).toEqual({
      name: 'Reta 1',
      code: 'RT1',
      work_center_id: CENTER,
    })
  })

  it('update envia PUT completo e setStatus envia PUT /status', async () => {
    const { gateway, requests } = setup(() => Response.json(dto))
    await gateway.update(ID, input)
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(`${BASE}/machines/${ID}`)
    expect(await requests[0].json()).toEqual({
      name: 'Reta 1',
      code: 'RT1',
      work_center_id: CENTER,
    })
    await gateway.setStatus(ID, 'inactive')
    expect(requests[1].url).toBe(`${BASE}/machines/${ID}/status`)
    expect(await requests[1].json()).toEqual({ status: 'inactive' })
  })

  it.each(['duplicate_code', 'inactive_reference'])(
    'create e update: %s vira conflito refinado',
    async (code) => {
      for (const operation of ['create', 'update']) {
        const { gateway } = setup(conflict(code))
        expect(await OPERATIONS[operation](gateway)).toEqual({
          ok: false,
          error: { kind: 'conflict', reason: code },
        })
      }
    },
  )

  it('código 409 desconhecido ou de outra operação vira conflito genérico', async () => {
    for (const code of ['algo_novo', 'rate_before_today', 'duplicate_name']) {
      const { gateway } = setup(conflict(code))
      expect(await gateway.create(input)).toEqual({ ok: false, error: { kind: 'conflict' } })
    }
  })

  it('404 da referência na criação vira not_found', async () => {
    const { gateway } = setup(status(404))
    expect(await gateway.create(input)).toEqual({ ok: false, error: { kind: 'not_found' } })
  })

  it.each(['create', 'update', 'setStatus'] as const)(
    '%s não é repetida após 401',
    async (operation) => {
      const { gateway, requests } = setup(status(401), async () => true)
      await OPERATIONS[operation](gateway)
      expect(requests).toHaveLength(1)
    },
  )
})

const rateDto = {
  id: RATE_ID,
  machine_id: ID,
  depreciation_per_hour: '1.200000',
  energy_per_hour: '0.350000',
  maintenance_per_hour: '0.450000',
  hourly_rate: '2.000000',
  currency: 'BRL',
  time_unit: 'hour',
  effective_from: '2026-12-01',
  status: 'active',
  created_at: '2026-12-01T10:00:00Z',
  cancelled_at: null,
}
const rateValue = {
  ownerKind: 'machine',
  id: RATE_ID,
  machineId: ID,
  depreciationPerHour: '1.200000',
  energyPerHour: '0.350000',
  maintenancePerHour: '0.450000',
  hourlyRate: '2.000000',
  effectiveFrom: '2026-12-01',
  status: 'active',
  createdAt: '2026-12-01T10:00:00Z',
  cancelledAt: null,
}
const RATES = `${BASE}/machines/${ID}/rates`
const rateRequest = {
  depreciationPerHour: '1.2',
  energyPerHour: '0.35',
  maintenancePerHour: '0.45',
  effectiveFrom: '2026-12-01',
}
const RATE_OPERATIONS: Record<string, (gateway: Gateway) => Promise<unknown>> = {
  listMachineRates: (g) => g.listMachineRates(ID, { limit: 100, offset: 0 }),
  getEffectiveMachineRate: (g) => g.getEffectiveMachineRate(ID, '2026-12-19'),
  addMachineRate: (g) => g.addMachineRate(ID, 'chave-1', rateRequest),
  cancelMachineRate: (g) => g.cancelMachineRate(ID, RATE_ID),
}

describe('taxas — mapa de status por operação', () => {
  const COMMON = { 401: 'unauthorized', 403: 'forbidden', 404: 'not_found', 503: 'unavailable' }
  const MAP: Record<string, Partial<Record<number, string>>> = {
    listMachineRates: { ...COMMON, 422: 'validation' },
    getEffectiveMachineRate: { ...COMMON, 422: 'validation' },
    addMachineRate: { ...COMMON, 409: 'conflict', 422: 'validation' },
    cancelMachineRate: { ...COMMON, 409: 'conflict' },
  }
  const cases = Object.entries(MAP).flatMap(([operation, map]) =>
    [400, 401, 403, 404, 409, 422, 500, 503].map(
      (code) => [operation, code, map[code] ?? 'unexpected'] as const,
    ),
  )

  it.each(cases)('%s: %i → %s', async (operation, code, kind) => {
    const { gateway } = setup(status(code))
    expect(await RATE_OPERATIONS[operation](gateway)).toEqual({ ok: false, error: { kind } })
  })

  it.each(Object.keys(RATE_OPERATIONS))('%s: falha de transporte vira network', async (op) => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await RATE_OPERATIONS[op](gateway)).toEqual({ ok: false, error: { kind: 'network' } })
  })
})

describe('taxas de máquina', () => {
  it('listMachineRates pede 100 por página e devolve o total do servidor', async () => {
    const { gateway, requests } = setup(() => Response.json([rateDto]))
    expect(await gateway.listMachineRates(ID, { limit: 100, offset: 100 })).toEqual({
      ok: true,
      value: [rateValue],
    })
    expect(requests[0].url).toBe(`${RATES}?limit=100&offset=100`)
  })

  it('taxa de outra máquina vira unexpected', async () => {
    const { gateway } = setup(() => Response.json([{ ...rateDto, machine_id: 'outra' }]))
    expect(await gateway.listMachineRates(ID, { limit: 100, offset: 0 })).toEqual(unexpectedError)
  })

  it('getEffectiveMachineRate envia a data; aceita nulo e rejeita data diferente', async () => {
    const { gateway, requests } = setup(() => Response.json({ date: '2026-12-19', rate: rateDto }))
    expect(await gateway.getEffectiveMachineRate(ID, '2026-12-19')).toEqual({
      ok: true,
      value: { date: '2026-12-19', rate: rateValue },
    })
    expect(requests[0].url).toBe(`${RATES}/effective?date=2026-12-19`)
    const none = setup(() => Response.json({ date: '2026-12-19', rate: null }))
    expect((await none.gateway.getEffectiveMachineRate(ID, '2026-12-19')).ok).toBe(true)
    const other = setup(() => Response.json({ date: '2026-12-18', rate: null }))
    expect(await other.gateway.getEffectiveMachineRate(ID, '2026-12-19')).toEqual(unexpectedError)
  })

  it('addMachineRate envia a chave e os três componentes, nunca hourly_rate', async () => {
    const { gateway, requests } = setup(() => Response.json(rateDto, { status: 201 }))
    expect(await gateway.addMachineRate(ID, 'chave-1', rateRequest)).toEqual({
      ok: true,
      value: rateValue,
    })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(RATES)
    expect(requests[0].headers.get('Idempotency-Key')).toBe('chave-1')
    const body = await requests[0].json()
    expect(body).toEqual({
      depreciation_per_hour: '1.2',
      energy_per_hour: '0.35',
      maintenance_per_hour: '0.45',
      effective_from: '2026-12-01',
    })
    expect(body).not.toHaveProperty('hourly_rate')
  })

  it.each([
    'rate_not_after_latest',
    'rate_before_today',
    'inactive_resource',
    'idempotency_key_reused',
  ])('addMachineRate: %s vira conflito refinado', async (code) => {
    const { gateway } = setup(conflict(code))
    expect(await gateway.addMachineRate(ID, 'chave-1', rateRequest)).toEqual({
      ok: false,
      error: { kind: 'conflict', reason: code },
    })
  })

  it('addMachineRate: códigos de outras operações viram conflito genérico', async () => {
    for (const code of ['rate_already_effective', 'duplicate_code']) {
      const { gateway } = setup(conflict(code))
      expect(await gateway.addMachineRate(ID, 'chave-1', rateRequest)).toEqual({
        ok: false,
        error: { kind: 'conflict' },
      })
    }
  })

  it('cancelMachineRate envia POST sem corpo; rate_already_effective é refinado', async () => {
    const cancelled = { ...rateDto, status: 'cancelled', cancelled_at: '2026-12-19T12:00:00Z' }
    const { gateway, requests } = setup(() => Response.json(cancelled))
    expect(await gateway.cancelMachineRate(ID, RATE_ID)).toEqual({
      ok: true,
      value: { ...rateValue, status: 'cancelled', cancelledAt: '2026-12-19T12:00:00Z' },
    })
    expect(requests[0].url).toBe(`${RATES}/${RATE_ID}/cancel`)
    expect(await requests[0].text()).toBe('')
    const refused = setup(conflict('rate_already_effective'))
    expect(await refused.gateway.cancelMachineRate(ID, RATE_ID)).toEqual({
      ok: false,
      error: { kind: 'conflict', reason: 'rate_already_effective' },
    })
  })

  it('cancelMachineRate devolvendo outra taxa vira unexpected', async () => {
    const { gateway } = setup(() => Response.json({ ...rateDto, id: 'outra' }))
    expect(await gateway.cancelMachineRate(ID, RATE_ID)).toEqual(unexpectedError)
  })

  it.each([
    ['componente com sete casas', { energy_per_hour: '1.1234567' }],
    ['componente negativo', { depreciation_per_hour: '-1' }],
    ['total ausente', { hourly_rate: undefined }],
    ['total numérico', { hourly_rate: 2 }],
    ['moeda', { currency: 'USD' }],
    ['unidade de tempo', { time_unit: 'day' }],
    ['estado desconhecido', { status: 'archived' }],
  ])('resposta com %s inválido vira unexpected', async (_, patch) => {
    const { gateway } = setup(() => Response.json([{ ...rateDto, ...patch }]))
    expect(await gateway.listMachineRates(ID, { limit: 100, offset: 0 })).toEqual(unexpectedError)
  })

  it.each(['addMachineRate', 'cancelMachineRate'] as const)(
    '%s não é repetida após 401',
    async (op) => {
      const { gateway, requests } = setup(status(401), async () => true)
      await RATE_OPERATIONS[op](gateway)
      expect(requests).toHaveLength(1)
    },
  )
})
