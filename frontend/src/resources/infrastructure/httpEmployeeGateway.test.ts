import { describe, expect, it, vi } from 'vitest'
import { createHttpEmployeeGateway } from './httpEmployeeGateway'
import { BASE, conflict, expectNoConsole, setupGateway, status } from './testing/gatewayHarness'

expectNoConsole()

const ID = '44444444-4444-4444-8444-444444444444'
const FUNCTION_ID = '33333333-3333-4333-8333-333333333333'
const dto = {
  id: ID,
  name: 'Maria Souza',
  job_function_id: FUNCTION_ID,
  job_function_name: 'Costureira',
  registration_code: 'M-001',
  status: 'active',
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
}
const value = {
  id: ID,
  name: 'Maria Souza',
  jobFunctionId: FUNCTION_ID,
  jobFunctionName: 'Costureira',
  registrationCode: 'M-001',
  status: 'active',
}
const input = { name: 'Maria Souza', jobFunctionId: FUNCTION_ID, registrationCode: 'M-001' }
const unexpectedError = { ok: false, error: { kind: 'unexpected' } }

const setup = (
  responder: Parameters<typeof setupGateway>[1],
  onUnauthorized?: () => Promise<boolean>,
) =>
  setupGateway(
    createHttpEmployeeGateway,
    responder,
    onUnauthorized ? vi.fn(onUnauthorized) : undefined,
  )

type Gateway = ReturnType<typeof createHttpEmployeeGateway>
const OPERATIONS: Record<string, (gateway: Gateway) => Promise<unknown>> = {
  list: (g) => g.list({ limit: 25, offset: 0, status: null }),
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

describe('colaboradores', () => {
  it('list envia página e estado; matrícula nula é aceita', async () => {
    const { gateway, requests } = setup(() =>
      Response.json([dto, { ...dto, id: 'outro', registration_code: null }]),
    )
    const result = await gateway.list({ limit: 25, offset: 25, status: 'inactive' })
    expect(result).toEqual({
      ok: true,
      value: [value, { ...value, id: 'outro', registrationCode: null }],
    })
    expect(requests[0].url).toBe(`${BASE}/employees?limit=25&offset=25&status=inactive`)
  })

  it.each([
    ['função ausente', [{ ...dto, job_function_id: undefined }]],
    ['nome da função ausente', [{ ...dto, job_function_name: undefined }]],
    ['matrícula numérica', [{ ...dto, registration_code: 7 }]],
  ])('list com corpo inválido (%s) vira unexpected', async (_, body) => {
    const { gateway } = setup(() => Response.json(body))
    expect(await OPERATIONS.list(gateway)).toEqual(unexpectedError)
  })

  it('get; id diferente do pedido vira unexpected', async () => {
    const { gateway, requests } = setup(() => Response.json(dto))
    expect(await gateway.get(ID)).toEqual({ ok: true, value })
    expect(requests[0].url).toBe(`${BASE}/employees/${ID}`)
    const other = setup(() => Response.json({ ...dto, id: 'outro' }))
    expect(await other.gateway.get(ID)).toEqual(unexpectedError)
  })

  it('create e update enviam o corpo exato; matrícula vazia vai nula', async () => {
    const created = setup(() => Response.json(dto, { status: 201 }))
    expect(await created.gateway.create({ ...input, registrationCode: null })).toEqual({
      ok: true,
      value,
    })
    expect(await created.requests[0].json()).toEqual({
      name: 'Maria Souza',
      job_function_id: FUNCTION_ID,
      registration_code: null,
    })
    const { gateway, requests } = setup(() => Response.json(dto))
    await gateway.update(ID, input)
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(`${BASE}/employees/${ID}`)
    expect(await requests[0].json()).toEqual({
      name: 'Maria Souza',
      job_function_id: FUNCTION_ID,
      registration_code: 'M-001',
    })
    await gateway.setStatus(ID, 'inactive')
    expect(requests[1].url).toBe(`${BASE}/employees/${ID}/status`)
    expect(await requests[1].json()).toEqual({ status: 'inactive' })
  })

  it.each(['duplicate_registration_code', 'inactive_reference'])(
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
    for (const code of ['algo_novo', 'duplicate_code']) {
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
