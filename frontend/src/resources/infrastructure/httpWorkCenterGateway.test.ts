import { describe, expect, it, vi } from 'vitest'
import { createHttpWorkCenterGateway } from './httpWorkCenterGateway'
import { BASE, conflict, expectNoConsole, setupGateway, status } from './testing/gatewayHarness'

expectNoConsole()

const ID = '11111111-1111-4111-8111-111111111111'
const stamps = { created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-01T10:00:00Z' }
const dto = {
  id: ID,
  name: 'Costura',
  code: 'COST',
  description: null,
  status: 'active',
  ...stamps,
}
const value = { id: ID, name: 'Costura', code: 'COST', description: null, status: 'active' }
const input = { name: 'Costura', code: 'COST', description: null }

const setup = (
  responder: Parameters<typeof setupGateway>[1],
  onUnauthorized?: () => Promise<boolean>,
) =>
  setupGateway(
    createHttpWorkCenterGateway,
    responder,
    onUnauthorized ? vi.fn(onUnauthorized) : undefined,
  )

type Gateway = ReturnType<typeof createHttpWorkCenterGateway>
const OPERATIONS: Record<string, (gateway: Gateway) => Promise<unknown>> = {
  list: (g) => g.list({ limit: 25, offset: 0, status: null }),
  get: (g) => g.get(ID),
  create: (g) => g.create(input),
  update: (g) => g.update(ID, input),
  setStatus: (g) => g.setStatus(ID, 'inactive'),
}

describe('mapa de status por operação', () => {
  const MAP: Record<string, Partial<Record<number, string>>> = {
    list: { 401: 'unauthorized', 403: 'forbidden', 422: 'validation', 503: 'unavailable' },
    get: { 401: 'unauthorized', 403: 'forbidden', 404: 'not_found', 503: 'unavailable' },
    create: {
      401: 'unauthorized',
      403: 'forbidden',
      409: 'conflict',
      422: 'validation',
      503: 'unavailable',
    },
    update: {
      401: 'unauthorized',
      403: 'forbidden',
      404: 'not_found',
      409: 'conflict',
      422: 'validation',
      503: 'unavailable',
    },
    setStatus: {
      401: 'unauthorized',
      403: 'forbidden',
      404: 'not_found',
      422: 'validation',
      503: 'unavailable',
    },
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

describe('list e get', () => {
  it('list consulta página e deslocamento; Todos omite o filtro', async () => {
    const { gateway, requests } = setup(() => Response.json([dto]))
    expect(await gateway.list({ limit: 25, offset: 50, status: null })).toEqual({
      ok: true,
      value: [value],
    })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(`${BASE}/work-centers?limit=25&offset=50`)
    expect(requests[0].headers.get('Authorization')).toBe('Bearer secret-token')
  })

  it('list envia o filtro de estado', async () => {
    const { gateway, requests } = setup(() => Response.json([]))
    await gateway.list({ limit: 25, offset: 0, status: 'inactive' })
    expect(requests[0].url).toBe(`${BASE}/work-centers?limit=25&offset=0&status=inactive`)
  })

  it.each([
    ['objeto em vez de lista', { items: [] }],
    ['estado fora do enum', [{ ...dto, status: 'archived' }]],
    ['código ausente', [{ ...dto, code: undefined }]],
  ])('list com corpo inválido (%s) vira unexpected', async (_, body) => {
    const { gateway } = setup(() => Response.json(body))
    expect(await gateway.list({ limit: 25, offset: 0, status: null })).toEqual({
      ok: false,
      error: { kind: 'unexpected' },
    })
  })

  it('list repete a consulta depois de renovar a sessão', async () => {
    const onUnauthorized = async () => {
      credentials.set('renewed-token')
      return true
    }
    const { gateway, requests, credentials } = setup(
      (request) =>
        request.headers.get('Authorization') === 'Bearer renewed-token'
          ? Response.json([dto])
          : status(401)(),
      onUnauthorized,
    )
    expect((await gateway.list({ limit: 25, offset: 0, status: null })).ok).toBe(true)
    expect(requests).toHaveLength(2)
  })

  it('get devolve o centro; id diferente do pedido vira unexpected', async () => {
    const { gateway, requests } = setup(() => Response.json(dto))
    expect(await gateway.get(ID)).toEqual({ ok: true, value })
    expect(requests[0].url).toBe(`${BASE}/work-centers/${ID}`)
    const other = setup(() => Response.json({ ...dto, id: 'outro' }))
    expect(await other.gateway.get(ID)).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })
})

describe('escritas', () => {
  it('create envia POST com o corpo exato e devolve o centro', async () => {
    const { gateway, requests } = setup(() => Response.json(dto, { status: 201 }))
    expect(await gateway.create({ name: 'Costura', code: 'COST', description: 'Linha' })).toEqual({
      ok: true,
      value,
    })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(`${BASE}/work-centers`)
    expect(await requests[0].json()).toEqual({
      name: 'Costura',
      code: 'COST',
      description: 'Linha',
    })
  })

  it('create envia description nula quando vazia', async () => {
    const { gateway, requests } = setup(() => Response.json(dto, { status: 201 }))
    await gateway.create(input)
    expect(await requests[0].json()).toEqual({ name: 'Costura', code: 'COST', description: null })
  })

  it('update envia PUT com a substituição completa', async () => {
    const { gateway, requests } = setup(() => Response.json(dto))
    expect(await gateway.update(ID, input)).toEqual({ ok: true, value })
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(`${BASE}/work-centers/${ID}`)
    expect(await requests[0].json()).toEqual(input)
  })

  it('update devolvendo outro id vira unexpected', async () => {
    const { gateway } = setup(() => Response.json({ ...dto, id: 'outro' }))
    expect(await gateway.update(ID, input)).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })

  it('setStatus envia PUT /status com o estado', async () => {
    const { gateway, requests } = setup(() => Response.json({ ...dto, status: 'inactive' }))
    expect(await gateway.setStatus(ID, 'inactive')).toEqual({
      ok: true,
      value: { ...value, status: 'inactive' },
    })
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(`${BASE}/work-centers/${ID}/status`)
    expect(await requests[0].json()).toEqual({ status: 'inactive' })
  })

  it.each(['create', 'update'] as const)(
    '%s: duplicate_code vira conflito refinado',
    async (operation) => {
      const { gateway } = setup(conflict('duplicate_code'))
      expect(await OPERATIONS[operation](gateway)).toEqual({
        ok: false,
        error: { kind: 'conflict', reason: 'duplicate_code' },
      })
    },
  )

  it.each(['create', 'update'] as const)(
    '%s: código desconhecido vira conflito genérico',
    async (operation) => {
      const { gateway } = setup(conflict('algo_novo'))
      expect(await OPERATIONS[operation](gateway)).toEqual({
        ok: false,
        error: { kind: 'conflict' },
      })
    },
  )

  it.each(['create', 'update', 'setStatus'] as const)(
    '%s não é repetida após 401',
    async (operation) => {
      const { gateway, requests } = setup(status(401), async () => true)
      await OPERATIONS[operation](gateway)
      expect(requests).toHaveLength(1)
    },
  )
})

const RATE_ID = '55555555-5555-4555-8555-555555555555'
const rateDto = {
  id: RATE_ID,
  work_center_id: ID,
  hourly_rate: '25.500000',
  currency: 'BRL',
  time_unit: 'hour',
  effective_from: '2026-12-01',
  status: 'active',
  created_at: '2026-12-01T10:00:00Z',
  cancelled_at: null,
}
const rateValue = {
  ownerKind: 'work_center',
  id: RATE_ID,
  workCenterId: ID,
  hourlyRate: '25.500000',
  effectiveFrom: '2026-12-01',
  status: 'active',
  createdAt: '2026-12-01T10:00:00Z',
  cancelledAt: null,
}
const RATES = `${BASE}/work-centers/${ID}/labor-rates`
const rateRequest = { hourlyRate: '25.5', effectiveFrom: '2026-12-01' }
const unexpectedError = { ok: false, error: { kind: 'unexpected' } }

const RATE_OPERATIONS: Record<string, (gateway: Gateway) => Promise<unknown>> = {
  listLaborRates: (g) => g.listLaborRates(ID, { limit: 100, offset: 0 }),
  getEffectiveLaborRate: (g) => g.getEffectiveLaborRate(ID, '2026-12-19'),
  addLaborRate: (g) => g.addLaborRate(ID, 'chave-1', rateRequest),
  cancelLaborRate: (g) => g.cancelLaborRate(ID, RATE_ID),
}

describe('taxas — mapa de status por operação', () => {
  const MAP: Record<string, Partial<Record<number, string>>> = {
    listLaborRates: {
      401: 'unauthorized',
      403: 'forbidden',
      404: 'not_found',
      422: 'validation',
      503: 'unavailable',
    },
    getEffectiveLaborRate: {
      401: 'unauthorized',
      403: 'forbidden',
      404: 'not_found',
      422: 'validation',
      503: 'unavailable',
    },
    addLaborRate: {
      401: 'unauthorized',
      403: 'forbidden',
      404: 'not_found',
      409: 'conflict',
      422: 'validation',
      503: 'unavailable',
    },
    cancelLaborRate: {
      401: 'unauthorized',
      403: 'forbidden',
      404: 'not_found',
      409: 'conflict',
      503: 'unavailable',
    },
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

describe('taxas de mão de obra', () => {
  it('listLaborRates pede 100 por página com o deslocamento', async () => {
    const { gateway, requests } = setup(() => Response.json([rateDto]))
    expect(await gateway.listLaborRates(ID, { limit: 100, offset: 200 })).toEqual({
      ok: true,
      value: [rateValue],
    })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(`${RATES}?limit=100&offset=200`)
  })

  it('listLaborRates com taxa de outro centro vira unexpected', async () => {
    const { gateway } = setup(() => Response.json([{ ...rateDto, work_center_id: 'outro' }]))
    expect(await gateway.listLaborRates(ID, { limit: 100, offset: 0 })).toEqual(unexpectedError)
  })

  it('getEffectiveLaborRate envia a data e aceita rate nulo', async () => {
    const { gateway, requests } = setup(() => Response.json({ date: '2026-12-19', rate: null }))
    expect(await gateway.getEffectiveLaborRate(ID, '2026-12-19')).toEqual({
      ok: true,
      value: { date: '2026-12-19', rate: null },
    })
    expect(requests[0].url).toBe(`${RATES}/effective?date=2026-12-19`)
  })

  it('getEffectiveLaborRate devolve a taxa vigente', async () => {
    const { gateway } = setup(() => Response.json({ date: '2026-12-19', rate: rateDto }))
    expect(await gateway.getEffectiveLaborRate(ID, '2026-12-19')).toEqual({
      ok: true,
      value: { date: '2026-12-19', rate: rateValue },
    })
  })

  it('getEffectiveLaborRate com data diferente da pedida vira unexpected', async () => {
    const { gateway } = setup(() => Response.json({ date: '2026-12-18', rate: null }))
    expect(await gateway.getEffectiveLaborRate(ID, '2026-12-19')).toEqual(unexpectedError)
  })

  it('addLaborRate envia POST com Idempotency-Key e o corpo exato', async () => {
    const { gateway, requests } = setup(() => Response.json(rateDto, { status: 201 }))
    expect(await gateway.addLaborRate(ID, 'chave-1', rateRequest)).toEqual({
      ok: true,
      value: rateValue,
    })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(RATES)
    expect(requests[0].headers.get('Idempotency-Key')).toBe('chave-1')
    expect(await requests[0].json()).toEqual({ hourly_rate: '25.5', effective_from: '2026-12-01' })
  })

  it('addLaborRate com 200 em vez de 201 vira unexpected', async () => {
    const { gateway } = setup(() => Response.json(rateDto, { status: 200 }))
    expect(await gateway.addLaborRate(ID, 'chave-1', rateRequest)).toEqual(unexpectedError)
  })

  it.each([
    'rate_not_after_latest',
    'rate_before_today',
    'inactive_resource',
    'idempotency_key_reused',
  ])('addLaborRate: %s vira conflito refinado', async (code) => {
    const { gateway } = setup(conflict(code))
    expect(await gateway.addLaborRate(ID, 'chave-1', rateRequest)).toEqual({
      ok: false,
      error: { kind: 'conflict', reason: code },
    })
  })

  it('addLaborRate: códigos de outras operações viram conflito genérico', async () => {
    for (const code of ['rate_already_effective', 'duplicate_code', 'algo_novo']) {
      const { gateway } = setup(conflict(code))
      expect(await gateway.addLaborRate(ID, 'chave-1', rateRequest)).toEqual({
        ok: false,
        error: { kind: 'conflict' },
      })
    }
  })

  it('cancelLaborRate envia POST sem corpo e devolve a taxa cancelada', async () => {
    const cancelledDto = { ...rateDto, status: 'cancelled', cancelled_at: '2026-12-19T12:00:00Z' }
    const { gateway, requests } = setup(() => Response.json(cancelledDto))
    expect(await gateway.cancelLaborRate(ID, RATE_ID)).toEqual({
      ok: true,
      value: { ...rateValue, status: 'cancelled', cancelledAt: '2026-12-19T12:00:00Z' },
    })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(`${RATES}/${RATE_ID}/cancel`)
    expect(await requests[0].text()).toBe('')
  })

  it('cancelLaborRate: rate_already_effective vira conflito refinado', async () => {
    const { gateway } = setup(conflict('rate_already_effective'))
    expect(await gateway.cancelLaborRate(ID, RATE_ID)).toEqual({
      ok: false,
      error: { kind: 'conflict', reason: 'rate_already_effective' },
    })
  })

  it('cancelLaborRate devolvendo outra taxa vira unexpected', async () => {
    const { gateway } = setup(() => Response.json({ ...rateDto, id: 'outra' }))
    expect(await gateway.cancelLaborRate(ID, RATE_ID)).toEqual(unexpectedError)
  })

  it.each([
    ['moeda', { currency: 'USD' }],
    ['unidade de tempo', { time_unit: 'day' }],
    ['valor com sete casas', { hourly_rate: '1.1234567' }],
    ['valor com dez dígitos inteiros', { hourly_rate: '1000000000' }],
    ['valor negativo', { hourly_rate: '-1' }],
    ['valor numérico', { hourly_rate: 25.5 }],
    ['data fora do formato', { effective_from: '01/12/2026' }],
    ['data inexistente', { effective_from: '2026-02-30' }],
    ['estado desconhecido', { status: 'archived' }],
    ['cancelled_at ausente', { cancelled_at: undefined }],
  ])('resposta com %s inválido vira unexpected', async (_, patch) => {
    const { gateway } = setup(() => Response.json({ ...rateDto, ...patch }))
    expect(await gateway.listLaborRates(ID, { limit: 100, offset: 0 })).toEqual(unexpectedError)
  })

  it.each(['addLaborRate', 'cancelLaborRate'] as const)(
    '%s não é repetida após 401',
    async (op) => {
      const { gateway, requests } = setup(status(401), async () => true)
      await RATE_OPERATIONS[op](gateway)
      expect(requests).toHaveLength(1)
    },
  )

  it('listLaborRates repete a consulta depois de renovar a sessão', async () => {
    const { gateway, requests, credentials } = setup(
      (request) =>
        request.headers.get('Authorization') === 'Bearer renewed-token'
          ? Response.json([rateDto])
          : status(401)(),
      async () => {
        credentials.set('renewed-token')
        return true
      },
    )
    expect((await gateway.listLaborRates(ID, { limit: 100, offset: 0 })).ok).toBe(true)
    expect(requests).toHaveLength(2)
  })
})
