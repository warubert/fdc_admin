import { describe, expect, it, vi } from 'vitest'
import {
  errorBody,
  expectNoConsole,
  setupGateway,
  status,
} from '../../resources/infrastructure/testing/gatewayHarness'
import type { ContentRequest } from '../domain/specification'
import { createHttpSpecificationGateway } from './httpSpecificationGateway'

expectNoConsole()

const BASE = 'http://api.test/api/v1/admin/engineering'
const VARIANT = '11111111-1111-4111-8111-111111111111'
const ID = '22222222-2222-4222-8222-222222222222'
const USER = '33333333-3333-4333-8333-333333333333'
const MATERIAL = '44444444-4444-4444-8444-444444444444'
const CENTER = '55555555-5555-4555-8555-555555555555'

const summaryDto = {
  id: ID,
  variant_id: VARIANT,
  version_number: 1,
  status: 'draft',
  revision: 1,
  origin: 'empty',
  source_version_id: null,
  notes: null,
  created_by: USER,
  created_at: '2026-12-01T10:00:00Z',
  approved_by: null,
  approved_at: null,
  obsoleted_by: null,
  obsoleted_at: null,
}
const versionDto = { ...summaryDto, items: [], operations: [] }
const summaryValue = {
  id: ID,
  variantId: VARIANT,
  versionNumber: 1,
  status: 'draft',
  revision: 1,
  origin: 'empty',
  sourceVersionId: null,
  notes: null,
  createdAt: '2026-12-01T10:00:00Z',
  approvedAt: null,
  obsoletedAt: null,
}
const versionValue = { ...summaryValue, items: [], operations: [] }
const unexpectedError = { ok: false, error: { kind: 'unexpected' } }

const setup = (
  responder: Parameters<typeof setupGateway>[1],
  onUnauthorized?: () => Promise<boolean>,
) =>
  setupGateway(
    createHttpSpecificationGateway,
    responder,
    onUnauthorized ? vi.fn(onUnauthorized) : undefined,
  )

type Gateway = ReturnType<typeof createHttpSpecificationGateway>
const content: ContentRequest = {
  revision: 4,
  notes: null,
  items: [
    {
      materialId: MATERIAL,
      kind: 'direct_material',
      quantity: '1.5',
      unit: 'm',
      plannedLossPercent: '5',
    },
  ],
  operations: [
    {
      sequence: 10,
      name: 'Corte',
      workCenterId: CENTER,
      machineId: null,
      setupMinutes: '5',
      runMinutesPerUnit: '1.5',
    },
  ],
}
const CALLS: Record<string, (gateway: Gateway) => Promise<unknown>> = {
  listVersions: (g) => g.listVersions(VARIANT, { limit: 25, offset: 0 }),
  getCurrent: (g) => g.getCurrent(VARIANT),
  getVersion: (g) => g.getVersion(ID),
  createVersion: (g) => g.createVersion(VARIANT, 'chave-1', { sourceVersionId: null, notes: null }),
  replaceContent: (g) => g.replaceContent(ID, content),
  deleteDraft: (g) => g.deleteDraft(ID),
  approve: (g) => g.approve(ID, 4),
  obsolete: (g) => g.obsolete(ID),
}

describe('consultas', () => {
  it('listVersions envia página e converte', async () => {
    const { gateway, requests } = setup(() => Response.json([summaryDto]))
    expect(await gateway.listVersions(VARIANT, { limit: 25, offset: 50 })).toEqual({
      ok: true,
      value: [summaryValue],
    })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(
      `${BASE}/variants/${VARIANT}/specification-versions?limit=25&offset=50`,
    )
  })

  it('listVersions com item de outra variante ou inválido vira unexpected', async () => {
    const other = setup(() => Response.json([{ ...summaryDto, variant_id: ID }]))
    expect(await CALLS.listVersions(other.gateway)).toEqual(unexpectedError)
    const bad = setup(() => Response.json([{ ...summaryDto, status: 'x' }]))
    expect(await CALLS.listVersions(bad.gateway)).toEqual(unexpectedError)
    const notList = setup(() => Response.json({}))
    expect(await CALLS.listVersions(notList.gateway)).toEqual(unexpectedError)
  })

  it('getCurrent devolve a versão ou null', async () => {
    const withVersion = setup(() => Response.json({ version: versionDto }))
    expect(await withVersion.gateway.getCurrent(VARIANT)).toEqual({
      ok: true,
      value: versionValue,
    })
    expect(withVersion.requests[0].url).toBe(
      `${BASE}/variants/${VARIANT}/specification-versions/current`,
    )
    const none = setup(() => Response.json({ version: null }))
    expect(await none.gateway.getCurrent(VARIANT)).toEqual({ ok: true, value: null })
  })

  it('getCurrent fora do formato vira unexpected', async () => {
    const { gateway } = setup(() => Response.json({ other: 1 }))
    expect(await gateway.getCurrent(VARIANT)).toEqual(unexpectedError)
  })

  it('getVersion converte; id diferente vira unexpected', async () => {
    const { gateway, requests } = setup(() => Response.json(versionDto))
    expect(await gateway.getVersion(ID)).toEqual({ ok: true, value: versionValue })
    expect(requests[0].url).toBe(`${BASE}/specification-versions/${ID}`)
    const other = setup(() => Response.json({ ...versionDto, id: VARIANT }))
    expect(await other.gateway.getVersion(ID)).toEqual(unexpectedError)
  })

  it('repassa o signal nas consultas', async () => {
    const controller = new AbortController()
    const { gateway, requests } = setup(() => Response.json({ version: null }))
    await gateway.getCurrent(VARIANT, controller.signal)
    controller.abort()
    expect(requests).toHaveLength(1)
    const aborted = setup(() => Response.json([]))
    const result = aborted.gateway.listVersions(
      VARIANT,
      { limit: 25, offset: 0 },
      controller.signal,
    )
    expect(await result).toBeDefined()
  })

  it('404 vira not_found', async () => {
    const { gateway } = setup(status(404))
    expect(await gateway.getVersion(ID)).toEqual({ ok: false, error: { kind: 'not_found' } })
  })

  it('consultas são repetidas após renovar a sessão (401)', async () => {
    let calls = 0
    const { gateway, requests } = setup(
      () => (calls++ === 0 ? Response.json(errorBody, { status: 401 }) : Response.json(versionDto)),
      async () => true,
    )
    expect(await gateway.getVersion(ID)).toEqual({ ok: true, value: versionValue })
    expect(requests).toHaveLength(2)
  })
})

describe('escritas', () => {
  it('createVersion envia a chave e o corpo com nulos', async () => {
    const { gateway, requests } = setup(() => Response.json(versionDto, { status: 201 }))
    expect(
      await gateway.createVersion(VARIANT, 'chave-1', { sourceVersionId: null, notes: null }),
    ).toEqual({ ok: true, value: versionValue })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(`${BASE}/variants/${VARIANT}/specification-versions`)
    expect(requests[0].headers.get('Idempotency-Key')).toBe('chave-1')
    expect(await requests[0].json()).toEqual({ source_version_id: null, notes: null })
  })

  it('createVersion envia origem e observação', async () => {
    const { gateway, requests } = setup(() =>
      Response.json({ ...versionDto, origin: 'copy', notes: 'Obs' }, { status: 201 }),
    )
    await gateway.createVersion(VARIANT, 'chave-2', { sourceVersionId: ID, notes: 'Obs' })
    expect(await requests[0].json()).toEqual({ source_version_id: ID, notes: 'Obs' })
  })

  it('createVersion com variante diferente na resposta vira unexpected', async () => {
    const { gateway } = setup(() =>
      Response.json({ ...versionDto, variant_id: ID }, { status: 201 }),
    )
    expect(await CALLS.createVersion(gateway)).toEqual(unexpectedError)
  })

  it('replaceContent envia o conteúdo inteiro, sem cabeçalho de idempotência', async () => {
    const { gateway, requests } = setup(() => Response.json(versionDto))
    expect(await gateway.replaceContent(ID, content)).toEqual({ ok: true, value: versionValue })
    expect(requests[0].method).toBe('PUT')
    expect(requests[0].url).toBe(`${BASE}/specification-versions/${ID}`)
    expect(requests[0].headers.get('Idempotency-Key')).toBeNull()
    expect(await requests[0].json()).toEqual({
      revision: 4,
      notes: null,
      items: [
        {
          material_id: MATERIAL,
          kind: 'direct_material',
          quantity: '1.5',
          unit: 'm',
          planned_loss_percent: '5',
        },
      ],
      operations: [
        {
          sequence: 10,
          name: 'Corte',
          work_center_id: CENTER,
          machine_id: null,
          setup_minutes: '5',
          run_minutes_per_unit: '1.5',
        },
      ],
    })
  })

  it('deleteDraft: 204', async () => {
    const { gateway, requests } = setup(() => new Response(null, { status: 204 }))
    expect(await gateway.deleteDraft(ID)).toEqual({ ok: true, value: undefined })
    expect(requests[0].method).toBe('DELETE')
    expect(requests[0].url).toBe(`${BASE}/specification-versions/${ID}`)
  })

  it('deleteDraft: 200 inesperado vira unexpected', async () => {
    const { gateway } = setup(() => Response.json({}))
    expect(await gateway.deleteDraft(ID)).toEqual(unexpectedError)
  })

  it('approve envia o revision', async () => {
    const { gateway, requests } = setup(() =>
      Response.json({
        ...versionDto,
        status: 'approved',
        approved_by: USER,
        approved_at: '2026-12-02T10:00:00Z',
      }),
    )
    const result = await gateway.approve(ID, 4)
    expect(result).toMatchObject({ ok: true, value: { status: 'approved' } })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(`${BASE}/specification-versions/${ID}/approve`)
    expect(requests[0].headers.get('Idempotency-Key')).toBeNull()
    expect(await requests[0].json()).toEqual({ revision: 4 })
  })

  it('obsolete não envia corpo', async () => {
    const { gateway, requests } = setup(() =>
      Response.json({
        ...versionDto,
        status: 'obsolete',
        obsoleted_by: USER,
        obsoleted_at: '2026-12-03T10:00:00Z',
      }),
    )
    const result = await gateway.obsolete(ID)
    expect(result).toMatchObject({ ok: true, value: { status: 'obsolete' } })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(`${BASE}/specification-versions/${ID}/obsolete`)
    expect(await requests[0].text()).toBe('')
  })

  it.each([
    ['replaceContent', 'stale_revision'],
    ['replaceContent', 'inactive_reference'],
    ['approve', 'incomplete_specification'],
    ['approve', 'archived_variant'],
    ['createVersion', 'draft_already_exists'],
    ['deleteDraft', 'invalid_transition'],
    ['obsolete', 'invalid_transition'],
  ])('%s: 409 %s vira conflito refinado', async (operation, code) => {
    const { gateway } = setup(() =>
      Response.json({ error: { code, message: 'mensagem' } }, { status: 409 }),
    )
    const result = (await CALLS[operation](gateway)) as { error: { reason?: string } }
    expect(result.error.reason).toBe(code)
  })

  it('replaceContent: 422 com código de validação', async () => {
    const { gateway } = setup(() =>
      Response.json({ error: { code: 'duplicate_material', message: 'x' } }, { status: 422 }),
    )
    expect(await gateway.replaceContent(ID, content)).toEqual({
      ok: false,
      error: { kind: 'validation', reason: 'duplicate_material' },
    })
  })

  it('inactive_reference não guarda a mensagem da API (em inglês)', async () => {
    const { gateway } = setup(() =>
      Response.json(
        { error: { code: 'inactive_reference', message: 'Material inativo' } },
        { status: 409 },
      ),
    )
    expect(await gateway.approve(ID, 1)).toEqual({
      ok: false,
      error: { kind: 'conflict', reason: 'inactive_reference' },
    })
  })

  it.each(['createVersion', 'replaceContent', 'deleteDraft', 'approve', 'obsolete'])(
    '%s nunca é repetida, nem após 401',
    async (operation) => {
      const { gateway, requests } = setup(status(401), async () => true)
      expect(await CALLS[operation](gateway)).toEqual({
        ok: false,
        error: { kind: 'unauthorized' },
      })
      expect(requests).toHaveLength(1)
    },
  )
})

describe('falhas de transporte e status', () => {
  it.each(Object.keys(CALLS))('%s: falha de transporte vira network', async (operation) => {
    const { gateway } = setup(() => {
      throw new TypeError('Failed to fetch')
    })
    expect(await CALLS[operation](gateway)).toEqual({ ok: false, error: { kind: 'network' } })
  })

  it.each(Object.keys(CALLS))(
    '%s: 503 vira unavailable e 429 vira unexpected',
    async (operation) => {
      const unavailable = setup(status(503))
      expect(await CALLS[operation](unavailable.gateway)).toEqual({
        ok: false,
        error: { kind: 'unavailable' },
      })
      const limited = setup(status(429))
      expect(await CALLS[operation](limited.gateway)).toEqual(unexpectedError)
    },
  )

  it('corpo de sucesso fora do formato vira unexpected', async () => {
    for (const operation of [
      'getVersion',
      'createVersion',
      'replaceContent',
      'approve',
      'obsolete',
    ]) {
      const { gateway } = setup(() =>
        Response.json({ id: ID }, { status: operation === 'createVersion' ? 201 : 200 }),
      )
      expect(await CALLS[operation](gateway)).toEqual(unexpectedError)
    }
  })
})
