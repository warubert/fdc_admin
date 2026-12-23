import { describe, expect, it, vi } from 'vitest'
import {
  conflict,
  errorBody,
  expectNoConsole,
  setupGateway,
  status,
} from '../../resources/infrastructure/testing/gatewayHarness'
import { RECORD_KINDS, RECORD_PATHS, type RecordKind } from '../domain/productionRecord'
import { createHttpProductionGateway } from './httpProductionGateway'
import {
  ENTRY_ID,
  MATERIAL_ID,
  OPERATION_ID,
  ORDER_ID,
  VARIANT_ID,
  rawAvailability,
  rawConsumption,
  rawLabor,
  rawLoss,
  rawMachine,
  rawOrder,
  rawOutput,
  rawScrap,
  rawSummary,
  rawUsage,
} from './testing/rawProduction'

expectNoConsole()

const BASE = 'http://api.test/api/v1/admin/production'
const unexpectedError = { ok: false, error: { kind: 'unexpected' } }

const setup = (
  responder: Parameters<typeof setupGateway>[1],
  onUnauthorized?: () => Promise<boolean>,
) =>
  setupGateway(
    createHttpProductionGateway,
    responder,
    onUnauthorized ? vi.fn(onUnauthorized) : undefined,
  )

type Gateway = ReturnType<typeof createHttpProductionGateway>

const RAW: Record<RecordKind, () => unknown> = {
  consumption: rawConsumption,
  loss: rawLoss,
  labor: rawLabor,
  machine: rawMachine,
  scrap: rawScrap,
}
const REQUESTS = {
  consumption: { materialId: MATERIAL_ID, quantity: '1.5', unitCode: 'm', isRework: false },
  loss: { materialId: MATERIAL_ID, quantity: '2', unitCode: 'm', reason: 'Rasgou' },
  labor: {
    operationId: OPERATION_ID,
    employeeId: 'e1',
    hours: '1.5',
    workDate: '2026-12-21',
    isRework: true,
  },
  machine: {
    operationId: OPERATION_ID,
    machineId: 'm1',
    hours: '2',
    workDate: '2026-12-21',
    isRework: false,
  },
  scrap: { quantity: 3, reason: 'Defeito' },
} as const
const BODIES = {
  consumption: { material_id: MATERIAL_ID, quantity: '1.5', unit_code: 'm', is_rework: false },
  loss: { material_id: MATERIAL_ID, quantity: '2', unit_code: 'm', reason: 'Rasgou' },
  labor: {
    operation_id: OPERATION_ID,
    employee_id: 'e1',
    hours: '1.5',
    work_date: '2026-12-21',
    is_rework: true,
  },
  machine: {
    operation_id: OPERATION_ID,
    machine_id: 'm1',
    hours: '2',
    work_date: '2026-12-21',
    is_rework: false,
  },
  scrap: { quantity: 3, reason: 'Defeito' },
} as const

const json = async (request: Request) => JSON.parse(await request.text())

describe('listOrders', () => {
  it('omite parâmetros ausentes e converte', async () => {
    const { gateway, requests } = setup(() => Response.json([rawSummary()]))
    const result = await gateway.listOrders({
      status: null,
      variantId: null,
      dueFrom: null,
      dueTo: null,
      limit: 25,
      offset: 0,
    })
    expect(result).toMatchObject({ ok: true, value: [{ id: ORDER_ID, number: 7 }] })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(`${BASE}/orders?limit=25&offset=0`)
  })

  it('envia todos os filtros informados', async () => {
    const { gateway, requests } = setup(() => Response.json([]))
    await gateway.listOrders({
      status: 'planned',
      variantId: VARIANT_ID,
      dueFrom: '2026-12-01',
      dueTo: '2026-12-31',
      limit: 25,
      offset: 50,
    })
    const url = new URL(requests[0].url)
    expect(Object.fromEntries(url.searchParams)).toEqual({
      status: 'planned',
      variant_id: VARIANT_ID,
      due_from: '2026-12-01',
      due_to: '2026-12-31',
      limit: '25',
      offset: '50',
    })
  })

  it('fora do formato vira unexpected', async () => {
    const { gateway } = setup(() => Response.json({}))
    expect(
      await gateway.listOrders({
        status: null,
        variantId: null,
        dueFrom: null,
        dueTo: null,
        limit: 25,
        offset: 0,
      }),
    ).toEqual(unexpectedError)
  })

  it('repassa o signal', async () => {
    const controller = new AbortController()
    const { gateway, requests } = setup(() => Response.json([]))
    await gateway.listOrders(
      { status: null, variantId: null, dueFrom: null, dueTo: null, limit: 25, offset: 0 },
      controller.signal,
    )
    controller.abort()
    expect(requests[0].signal.aborted).toBe(true)
  })
})

describe('getOrder', () => {
  it('converte e confere o id', async () => {
    const { gateway, requests } = setup(() => Response.json(rawOrder()))
    expect(await gateway.getOrder(ORDER_ID)).toMatchObject({ ok: true, value: { id: ORDER_ID } })
    expect(requests[0].url).toBe(`${BASE}/orders/${ORDER_ID}`)
    const other = setup(() => Response.json(rawOrder({ id: ENTRY_ID })))
    expect(await other.gateway.getOrder(ORDER_ID)).toEqual(unexpectedError)
  })

  it('404 vira not_found; 401 repete só a consulta após renovar', async () => {
    const missing = setup(status(404))
    expect(await missing.gateway.getOrder(ORDER_ID)).toEqual({
      ok: false,
      error: { kind: 'not_found' },
    })
    let calls = 0
    const { gateway, requests } = setup(
      () => (calls++ === 0 ? Response.json(errorBody, { status: 401 }) : Response.json(rawOrder())),
      async () => true,
    )
    expect(await gateway.getOrder(ORDER_ID)).toMatchObject({ ok: true })
    expect(requests).toHaveLength(2)
  })
})

describe('createOrder', () => {
  it('envia a chave e o corpo sem opcionais nulos', async () => {
    const { gateway, requests } = setup(() => Response.json(rawOrder(), { status: 201 }))
    const result = await gateway.createOrder('chave-1', {
      variantId: VARIANT_ID,
      quantity: 10,
      dueDate: null,
      note: null,
    })
    expect(result).toMatchObject({ ok: true })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].headers.get('Idempotency-Key')).toBe('chave-1')
    expect(await json(requests[0])).toEqual({ variant_id: VARIANT_ID, quantity: 10 })
  })

  it('envia prazo e observação quando informados', async () => {
    const { gateway, requests } = setup(() => Response.json(rawOrder(), { status: 201 }))
    await gateway.createOrder('chave-1', {
      variantId: VARIANT_ID,
      quantity: 10,
      dueDate: '2026-12-31',
      note: 'x',
    })
    expect(await json(requests[0])).toEqual({
      variant_id: VARIANT_ID,
      quantity: 10,
      due_date: '2026-12-31',
      note: 'x',
    })
  })

  it.each(['archived_variant', 'no_current_specification', 'idempotency_key_reused'])(
    '409 %s',
    async (code) => {
      const { gateway } = setup(conflict(code))
      expect(
        await gateway.createOrder('k', {
          variantId: VARIANT_ID,
          quantity: 1,
          dueDate: null,
          note: null,
        }),
      ).toEqual({ ok: false, error: { kind: 'conflict', code } })
    },
  )

  it('200 (não documentado) vira unexpected e 401 nunca é repetido', async () => {
    const odd = setup(() => Response.json(rawOrder()))
    expect(
      await odd.gateway.createOrder('k', {
        variantId: VARIANT_ID,
        quantity: 1,
        dueDate: null,
        note: null,
      }),
    ).toEqual(unexpectedError)
    const renew = vi.fn(async () => true)
    const { gateway, requests } = setup(status(401), renew)
    await gateway.createOrder('k', {
      variantId: VARIANT_ID,
      quantity: 1,
      dueDate: null,
      note: null,
    })
    expect(requests).toHaveLength(1)
  })

  it('falha de rede vira network', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(
      await gateway.createOrder('k', {
        variantId: VARIANT_ID,
        quantity: 1,
        dueDate: null,
        note: null,
      }),
    ).toEqual({ ok: false, error: { kind: 'network' } })
  })
})

describe('updateOrder e transições com revisão', () => {
  it('PUT envia nulos explícitos e não leva chave', async () => {
    const { gateway, requests } = setup(() => Response.json(rawOrder()))
    await gateway.updateOrder(ORDER_ID, { revision: 2, quantity: 12, dueDate: null, note: null })
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(`${BASE}/orders/${ORDER_ID}`)
    expect(requests[0].headers.get('Idempotency-Key')).toBeNull()
    expect(await json(requests[0])).toEqual({
      revision: 2,
      quantity: 12,
      due_date: null,
      note: null,
    })
  })

  it.each([
    ['refreshSpecification', 'refresh-specification'],
    ['planOrder', 'plan'],
  ] as const)('%s envia a revisão', async (method, path) => {
    const { gateway, requests } = setup(() => Response.json(rawOrder()))
    await gateway[method](ORDER_ID, 3)
    expect(requests[0].url).toBe(`${BASE}/orders/${ORDER_ID}/${path}`)
    expect(await json(requests[0])).toEqual({ revision: 3 })
    expect(requests[0].headers.get('Idempotency-Key')).toBeNull()
  })

  it.each([
    ['updateOrder', ['invalid_transition', 'stale_revision']],
    [
      'refreshSpecification',
      ['invalid_transition', 'stale_revision', 'archived_variant', 'no_current_specification'],
    ],
    [
      'planOrder',
      ['invalid_transition', 'stale_revision', 'archived_variant', 'specification_not_current'],
    ],
  ] as const)('%s: 409 documentados', async (method, codes) => {
    for (const code of codes) {
      const { gateway } = setup(conflict(code))
      const result =
        method === 'updateOrder'
          ? await gateway.updateOrder(ORDER_ID, {
              revision: 1,
              quantity: 1,
              dueDate: null,
              note: null,
            })
          : await gateway[method](ORDER_ID, 1)
      expect(result).toEqual({ ok: false, error: { kind: 'conflict', code } })
    }
  })
})

describe('disponibilidade, liberação e cancelamento', () => {
  it('getAvailability converte e mapeia not_planned', async () => {
    const { gateway, requests } = setup(() => Response.json(rawAvailability()))
    expect(await gateway.getAvailability(ORDER_ID)).toMatchObject({
      ok: true,
      value: { releasable: false },
    })
    expect(requests[0].url).toBe(`${BASE}/orders/${ORDER_ID}/availability`)
    const planned = setup(conflict('not_planned'))
    expect(await planned.gateway.getAvailability(ORDER_ID)).toEqual({
      ok: false,
      error: { kind: 'conflict', code: 'not_planned' },
    })
  })

  it('releaseOrder sem corpo e com os cinco 409', async () => {
    const { gateway, requests } = setup(() => Response.json(rawOrder()))
    await gateway.releaseOrder(ORDER_ID)
    expect(requests[0].url).toBe(`${BASE}/orders/${ORDER_ID}/release`)
    expect(await requests[0].text()).toBe('')
    for (const code of [
      'invalid_transition',
      'archived_variant',
      'inactive_reference',
      'no_standard_cost',
      'insufficient_availability',
    ]) {
      const failing = setup(conflict(code))
      expect(await failing.gateway.releaseOrder(ORDER_ID)).toEqual({
        ok: false,
        error: { kind: 'conflict', code },
      })
    }
  })

  it('cancelOrder envia o motivo', async () => {
    const { gateway, requests } = setup(() => Response.json(rawOrder()))
    await gateway.cancelOrder(ORDER_ID, 'Sem pedido')
    expect(requests[0].url).toBe(`${BASE}/orders/${ORDER_ID}/cancel`)
    expect(await json(requests[0])).toEqual({ reason: 'Sem pedido' })
    const failing = setup(conflict('invalid_transition'))
    expect(await failing.gateway.cancelOrder(ORDER_ID, 'x')).toMatchObject({
      error: { code: 'invalid_transition' },
    })
  })
})

describe('execução', () => {
  it.each([
    ['startOrder', 'start'],
    ['resumeOrder', 'resume'],
  ] as const)('%s sem corpo e sem chave', async (method, path) => {
    const { gateway, requests } = setup(() => Response.json(rawOrder()))
    await gateway[method](ORDER_ID)
    expect(requests[0].url).toBe(`${BASE}/orders/${ORDER_ID}/${path}`)
    expect(requests[0].headers.get('Idempotency-Key')).toBeNull()
    expect(await requests[0].text()).toBe('')
  })

  it('pauseOrder envia o motivo', async () => {
    const { gateway, requests } = setup(() => Response.json(rawOrder()))
    await gateway.pauseOrder(ORDER_ID, 'Falta de linha')
    expect(await json(requests[0])).toEqual({ reason: 'Falta de linha' })
  })

  it.each(['start', 'pause', 'resume', 'complete'] as const)(
    'operationTransition %s',
    async (action) => {
      const { gateway, requests } = setup(() =>
        Response.json({
          id: OPERATION_ID,
          sequence: 1,
          name: 'Corte',
          work_center_id: 'c',
          machine_id: null,
          status: 'in_progress',
          started_at: null,
          completed_at: null,
          status_changed_at: null,
        }),
      )
      expect(await gateway.operationTransition(ORDER_ID, OPERATION_ID, action)).toEqual({
        ok: true,
        value: undefined,
      })
      expect(requests[0].url).toBe(
        `${BASE}/orders/${ORDER_ID}/operations/${OPERATION_ID}/${action}`,
      )
      expect(requests[0].method).toBe('POST')
    },
  )

  it.each(['order_not_in_progress', 'invalid_transition'])(
    'operationTransition 409 %s',
    async (code) => {
      const { gateway } = setup(conflict(code))
      expect(await gateway.operationTransition(ORDER_ID, OPERATION_ID, 'start')).toEqual({
        ok: false,
        error: { kind: 'conflict', code },
      })
    },
  )

  it('operação com formato inválido vira unexpected', async () => {
    const { gateway } = setup(() => Response.json({ id: 1 }))
    expect(await gateway.operationTransition(ORDER_ID, OPERATION_ID, 'start')).toEqual(
      unexpectedError,
    )
  })
})

describe('apontamentos', () => {
  it.each(RECORD_KINDS)('listRecords %s: caminho, limit e offset', async (kind) => {
    const { gateway, requests } = setup(() =>
      Response.json({ items: [RAW[kind]()], limit: 50, offset: 0 }),
    )
    const result = await gateway.listRecords(ORDER_ID, kind, { limit: 50, offset: 50 })
    expect(result).toMatchObject({ ok: true, value: [{ kind }] })
    expect(requests[0].url).toBe(
      `${BASE}/orders/${ORDER_ID}/${RECORD_PATHS[kind]}?limit=50&offset=50`,
    )
  })

  it.each(RECORD_KINDS)('createRecord %s: corpo exato e chave', async (kind) => {
    const { gateway, requests } = setup(() => Response.json(RAW[kind](), { status: 201 }))
    const result = await gateway.createRecord(ORDER_ID, kind, 'chave-9', REQUESTS[kind] as never)
    expect(result).toMatchObject({ ok: true, value: { kind } })
    expect(requests[0].url).toBe(`${BASE}/orders/${ORDER_ID}/${RECORD_PATHS[kind]}`)
    expect(requests[0].headers.get('Idempotency-Key')).toBe('chave-9')
    expect(await json(requests[0])).toEqual(BODIES[kind])
  })

  it('opcionais presentes: motivo do consumo e operação do refugo', async () => {
    const consumption = setup(() => Response.json(rawConsumption(), { status: 201 }))
    await consumption.gateway.createRecord(ORDER_ID, 'consumption', 'k', {
      ...REQUESTS.consumption,
      reason: 'Sobra',
    })
    expect(await json(consumption.requests[0])).toEqual({ ...BODIES.consumption, reason: 'Sobra' })
    const scrap = setup(() => Response.json(rawScrap(), { status: 201 }))
    await scrap.gateway.createRecord(ORDER_ID, 'scrap', 'k', {
      ...REQUESTS.scrap,
      operationId: OPERATION_ID,
    })
    expect(await json(scrap.requests[0])).toEqual({ ...BODIES.scrap, operation_id: OPERATION_ID })
  })

  const CODES: Record<RecordKind, string[]> = {
    consumption: [
      'idempotency_key_reused',
      'order_not_in_progress',
      'inactive_reference',
      'reason_required',
      'insufficient_availability',
    ],
    loss: [
      'idempotency_key_reused',
      'order_not_in_progress',
      'inactive_reference',
      'insufficient_availability',
    ],
    labor: [
      'idempotency_key_reused',
      'order_not_in_progress',
      'operation_not_started',
      'inactive_reference',
    ],
    machine: [
      'idempotency_key_reused',
      'order_not_in_progress',
      'operation_not_started',
      'inactive_reference',
      'machine_not_in_work_center',
    ],
    scrap: ['idempotency_key_reused', 'order_not_in_progress'],
  }

  it.each(RECORD_KINDS.flatMap((kind) => CODES[kind].map((code) => [kind, code] as const)))(
    'createRecord %s: 409 %s',
    async (kind, code) => {
      const { gateway } = setup(conflict(code))
      expect(await gateway.createRecord(ORDER_ID, kind, 'k', REQUESTS[kind] as never)).toEqual({
        ok: false,
        error: { kind: 'conflict', code },
      })
    },
  )

  it('código documentado só em outro tipo vira conflito sem código', async () => {
    const { gateway } = setup(conflict('reason_required'))
    expect(await gateway.createRecord(ORDER_ID, 'scrap', 'k', REQUESTS.scrap)).toEqual({
      ok: false,
      error: { kind: 'conflict' },
    })
  })

  it.each(RECORD_KINDS)('reverseRecord %s: caminho, motivo e chave', async (kind) => {
    const { gateway, requests } = setup(() => Response.json(RAW[kind](), { status: 201 }))
    const result = await gateway.reverseRecord(ORDER_ID, kind, ENTRY_ID, 'chave-2', 'Erro')
    expect(result).toMatchObject({ ok: true })
    expect(requests[0].url).toBe(
      `${BASE}/orders/${ORDER_ID}/${RECORD_PATHS[kind]}/${ENTRY_ID}/reverse`,
    )
    expect(requests[0].headers.get('Idempotency-Key')).toBe('chave-2')
    expect(await json(requests[0])).toEqual({ reason: 'Erro' })
  })

  it('estorno: already_reversed em todos; inactive_reference só em consumo e perda', async () => {
    const reversed = setup(conflict('already_reversed'))
    expect(
      await reversed.gateway.reverseRecord(ORDER_ID, 'labor', ENTRY_ID, 'k', 'x'),
    ).toMatchObject({
      error: { code: 'already_reversed' },
    })
    const inactive = (kind: RecordKind) =>
      setup(conflict('inactive_reference')).gateway.reverseRecord(
        ORDER_ID,
        kind,
        ENTRY_ID,
        'k',
        'x',
      )
    expect(await inactive('consumption')).toMatchObject({ error: { code: 'inactive_reference' } })
    expect(await inactive('loss')).toMatchObject({ error: { code: 'inactive_reference' } })
    expect(await inactive('machine')).toEqual({ ok: false, error: { kind: 'conflict' } })
  })

  it('getMaterialUsage', async () => {
    const { gateway, requests } = setup(() =>
      Response.json({ order_id: ORDER_ID, materials: [rawUsage()] }),
    )
    expect(await gateway.getMaterialUsage(ORDER_ID)).toMatchObject({
      ok: true,
      value: [{ materialId: MATERIAL_ID }],
    })
    expect(requests[0].url).toBe(`${BASE}/orders/${ORDER_ID}/material-usage`)
  })
})

describe('entregas, conclusão e encerramento', () => {
  it('listOutputs devolve o total', async () => {
    const { gateway, requests } = setup(() =>
      Response.json({ items: [rawOutput()], limit: 50, offset: 0, total: 7 }),
    )
    expect(await gateway.listOutputs(ORDER_ID, { limit: 50, offset: 0 })).toMatchObject({
      ok: true,
      value: { total: 7, items: [{ quantity: 4 }] },
    })
    expect(requests[0].url).toBe(`${BASE}/orders/${ORDER_ID}/outputs?limit=50&offset=0`)
  })

  it('createOutput envia chave e quantidade', async () => {
    const { gateway, requests } = setup(() => Response.json(rawOutput(), { status: 201 }))
    expect(await gateway.createOutput(ORDER_ID, 'chave-3', 4)).toMatchObject({ ok: true })
    expect(requests[0].headers.get('Idempotency-Key')).toBe('chave-3')
    expect(await json(requests[0])).toEqual({ quantity: 4 })
    for (const code of [
      'order_not_in_progress',
      'output_exceeds_planned',
      'operations_not_completed',
      'idempotency_key_reused',
    ]) {
      const failing = setup(conflict(code))
      expect(await failing.gateway.createOutput(ORDER_ID, 'k', 1)).toEqual({
        ok: false,
        error: { kind: 'conflict', code },
      })
    }
  })

  it('reverseOutput com chave e insufficient_stock', async () => {
    const { gateway, requests } = setup(() => Response.json(rawOutput(), { status: 201 }))
    await gateway.reverseOutput(ORDER_ID, ENTRY_ID, 'chave-4', 'Erro')
    expect(requests[0].url).toBe(`${BASE}/orders/${ORDER_ID}/outputs/${ENTRY_ID}/reverse`)
    expect(requests[0].headers.get('Idempotency-Key')).toBe('chave-4')
    expect(await json(requests[0])).toEqual({ reason: 'Erro' })
    const failing = setup(conflict('insufficient_stock'))
    expect(await failing.gateway.reverseOutput(ORDER_ID, ENTRY_ID, 'k', 'x')).toEqual({
      ok: false,
      error: { kind: 'conflict', code: 'insufficient_stock' },
    })
  })

  it('completeOrder envia {reason} ou {}', async () => {
    const { gateway, requests } = setup(() => Response.json(rawOrder()))
    await gateway.completeOrder(ORDER_ID, 'Faltou tecido')
    await gateway.completeOrder(ORDER_ID)
    expect(await json(requests[0])).toEqual({ reason: 'Faltou tecido' })
    expect(await json(requests[1])).toEqual({})
    expect(requests[0].url).toBe(`${BASE}/orders/${ORDER_ID}/complete`)
    expect(requests[0].headers.get('Idempotency-Key')).toBeNull()
    for (const code of ['order_not_in_progress', 'operations_not_completed']) {
      const failing = setup(conflict(code))
      expect(await failing.gateway.completeOrder(ORDER_ID)).toMatchObject({ error: { code } })
    }
  })

  it('closeOrder envia {note} ou {}', async () => {
    const { gateway, requests } = setup(() => Response.json(rawOrder()))
    await gateway.closeOrder(ORDER_ID, 'Tudo certo')
    await gateway.closeOrder(ORDER_ID)
    expect(await json(requests[0])).toEqual({ note: 'Tudo certo' })
    expect(await json(requests[1])).toEqual({})
    expect(requests[0].url).toBe(`${BASE}/orders/${ORDER_ID}/close`)
  })

  it('nunca chama /reports/output', async () => {
    const { gateway, requests } = setup(() => Response.json(rawOrder()))
    await gateway.getOrder(ORDER_ID)
    expect(requests.every((request) => !request.url.includes('/reports/'))).toBe(true)
  })
})

describe('erros comuns', () => {
  it.each([
    [403, 'forbidden'],
    [422, 'validation'],
    [503, 'unavailable'],
    [500, 'unexpected'],
  ] as const)('status %i → %s', async (code, kind) => {
    const { gateway } = setup(status(code))
    expect(await gateway.getOrder(ORDER_ID)).toEqual({ ok: false, error: { kind } })
  })

  it('429 vira indisponível com a espera', async () => {
    const { gateway } = setup(() =>
      Response.json(errorBody, { status: 429, headers: { 'Retry-After': '7' } }),
    )
    expect(await gateway.getOrder(ORDER_ID)).toEqual({
      ok: false,
      error: { kind: 'unavailable', rateLimited: true, retryAfter: 7 },
    })
  })
})

export type { Gateway }
