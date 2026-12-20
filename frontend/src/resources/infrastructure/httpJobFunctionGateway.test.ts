import { describe, expect, it, vi } from 'vitest'
import { createHttpJobFunctionGateway } from './httpJobFunctionGateway'
import { BASE, conflict, expectNoConsole, setupGateway, status } from './testing/gatewayHarness'

expectNoConsole()

const ID = '33333333-3333-4333-8333-333333333333'
const dto = {
  id: ID,
  name: 'Costureira',
  status: 'active',
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
}
const value = { id: ID, name: 'Costureira', status: 'active' }
const input = { name: 'Costureira' }
const unexpectedError = { ok: false, error: { kind: 'unexpected' } }

const setup = (
  responder: Parameters<typeof setupGateway>[1],
  onUnauthorized?: () => Promise<boolean>,
) =>
  setupGateway(
    createHttpJobFunctionGateway,
    responder,
    onUnauthorized ? vi.fn(onUnauthorized) : undefined,
  )

type Gateway = ReturnType<typeof createHttpJobFunctionGateway>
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
    create: { ...COMMON, 409: 'conflict', 422: 'validation' },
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

describe('funções', () => {
  it('list envia página e estado', async () => {
    const { gateway, requests } = setup(() => Response.json([dto]))
    expect(await gateway.list({ limit: 100, offset: 100, status: 'active' })).toEqual({
      ok: true,
      value: [value],
    })
    expect(requests[0].url).toBe(`${BASE}/job-functions?limit=100&offset=100&status=active`)
  })

  it('list com corpo inválido vira unexpected', async () => {
    const { gateway } = setup(() => Response.json([{ ...dto, name: 7 }]))
    expect(await OPERATIONS.list(gateway)).toEqual(unexpectedError)
  })

  it('get; id diferente do pedido vira unexpected', async () => {
    const { gateway, requests } = setup(() => Response.json(dto))
    expect(await gateway.get(ID)).toEqual({ ok: true, value })
    expect(requests[0].url).toBe(`${BASE}/job-functions/${ID}`)
    const other = setup(() => Response.json({ ...dto, id: 'outro' }))
    expect(await other.gateway.get(ID)).toEqual(unexpectedError)
  })

  it('create, update e setStatus enviam o corpo exato', async () => {
    const created = setup(() => Response.json(dto, { status: 201 }))
    expect(await created.gateway.create(input)).toEqual({ ok: true, value })
    expect(created.requests[0].method).toBe('POST')
    expect(await created.requests[0].json()).toEqual({ name: 'Costureira' })
    const { gateway, requests } = setup(() => Response.json(dto))
    await gateway.update(ID, input)
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(`${BASE}/job-functions/${ID}`)
    expect(await requests[0].json()).toEqual({ name: 'Costureira' })
    await gateway.setStatus(ID, 'inactive')
    expect(requests[1].url).toBe(`${BASE}/job-functions/${ID}/status`)
    expect(await requests[1].json()).toEqual({ status: 'inactive' })
  })

  it('duplicate_name vira conflito refinado; outros códigos, genérico', async () => {
    for (const operation of ['create', 'update']) {
      const { gateway } = setup(conflict('duplicate_name'))
      expect(await OPERATIONS[operation](gateway)).toEqual({
        ok: false,
        error: { kind: 'conflict', reason: 'duplicate_name' },
      })
      const other = setup(conflict('duplicate_code'))
      expect(await OPERATIONS[operation](other.gateway)).toEqual({
        ok: false,
        error: { kind: 'conflict' },
      })
    }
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
