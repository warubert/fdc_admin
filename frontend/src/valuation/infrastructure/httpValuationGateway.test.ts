import { describe, expect, it, vi } from 'vitest'
import {
  errorBody,
  expectNoConsole,
  setupGateway,
  status,
} from '../../resources/infrastructure/testing/gatewayHarness'
import { createHttpValuationGateway } from './httpValuationGateway'

expectNoConsole()

const BASE = 'http://api.test/api/v1/admin/inventory'
const MATERIAL = '11111111-1111-4111-8111-111111111111'
const VARIANT = '22222222-2222-4222-8222-222222222222'
const ENTRY = '33333333-3333-4333-8333-333333333333'
const USER = '44444444-4444-4444-8444-444444444444'

const itemDto = (kind: 'material' | 'variant', id: string) => ({
  item_kind: kind,
  item_id: id,
  sku: kind === 'variant' ? 'CAM-P-AZUL' : null,
  product_id: kind === 'variant' ? '55555555-5555-4555-8555-555555555555' : null,
  product_name: kind === 'variant' ? 'Camiseta básica' : null,
  material_name: kind === 'material' ? 'Tecido algodão' : null,
  base_unit: kind === 'material' ? 'm' : null,
  quantity: '12.5',
  unit: kind === 'material' ? 'm' : 'unit',
  has_cost: true,
  stock_value: '31.25',
  average_unit_cost: '2.500000',
})
const entryDto = (kind: 'material' | 'variant' = 'material', id = MATERIAL) => ({
  id: ENTRY,
  entry_type: 'opening_valuation',
  source: 'manual',
  origin_movement_id: null,
  movement_reason: null,
  reason: null,
  item_kind: kind,
  item_id: id,
  quantity_delta: '0',
  value_delta: '31.25',
  unit_cost: '2.500000',
  stock_value_after: '31.25',
  average_unit_cost_after: '2.500000',
  actor_user_id: USER,
  occurred_at: '2026-12-19T10:00:00Z',
})
const entryValue = (kind: 'material' | 'variant' = 'material', id = MATERIAL) => ({
  id: ENTRY,
  entryType: 'opening_valuation',
  source: 'manual',
  originMovementId: null,
  movementReason: null,
  reason: null,
  itemKind: kind,
  itemId: id,
  quantityDelta: '0',
  valueDelta: '31.25',
  unitCost: '2.500000',
  stockValueAfter: '31.25',
  averageUnitCostAfter: '2.500000',
  occurredAt: '2026-12-19T10:00:00Z',
})
const unexpectedError = { ok: false, error: { kind: 'unexpected' } }

const setup = (
  responder: Parameters<typeof setupGateway>[1],
  onUnauthorized?: () => Promise<boolean>,
) =>
  setupGateway(
    createHttpValuationGateway,
    responder,
    onUnauthorized ? vi.fn(onUnauthorized) : undefined,
  )

type Gateway = ReturnType<typeof createHttpValuationGateway>
const CALLS: Record<string, (gateway: Gateway) => Promise<unknown>> = {
  listValuation: (g) => g.listValuation({ limit: 25, offset: 0 }),
  getItemValuation: (g) => g.getItemValuation('material', MATERIAL),
  listValuationEntries: (g) =>
    g.listValuationEntries('material', MATERIAL, { limit: 25, offset: 0 }),
  openingValuation: (g) =>
    g.openingValuation('material', MATERIAL, 'chave-1', { unit_cost: '2.5' }),
  revalue: (g) => g.revalue('material', MATERIAL, 'chave-1', { stock_value: '40', reason: 'x' }),
}

describe('listValuation', () => {
  const body = {
    items: [itemDto('material', MATERIAL)],
    totals: { stock_value: '31.25', valued_items: 1, uncosted_items: 0 },
  }

  it('omite parâmetros ausentes e converte', async () => {
    const { gateway, requests } = setup(() => Response.json(body))
    const result = await gateway.listValuation({ limit: 25, offset: 0 })
    expect(result).toMatchObject({
      ok: true,
      value: { totals: { stockValue: '31.25', valuedItems: 1, uncostedItems: 0 } },
    })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(`${BASE}/valuation?limit=25&offset=0`)
  })

  it('envia item_kind e has_cost quando informados (inclusive has_cost=false)', async () => {
    const { gateway, requests } = setup(() => Response.json(body))
    await gateway.listValuation({ itemKind: 'material', hasCost: false, limit: 25, offset: 50 })
    const url = new URL(requests[0].url)
    expect(url.searchParams.get('item_kind')).toBe('material')
    expect(url.searchParams.get('has_cost')).toBe('false')
    expect(url.searchParams.get('limit')).toBe('25')
    expect(url.searchParams.get('offset')).toBe('50')
  })

  it('fora do formato vira unexpected', async () => {
    const { gateway } = setup(() => Response.json({ items: [] }))
    expect(await CALLS.listValuation(gateway)).toEqual(unexpectedError)
  })
})

describe('getItemValuation', () => {
  it.each([
    ['material', MATERIAL, 'materials'],
    ['variant', VARIANT, 'variants'],
  ] as const)('%s: converte e usa o caminho certo', async (kind, id, segment) => {
    const { gateway, requests } = setup(() => Response.json(itemDto(kind, id)))
    const result = await gateway.getItemValuation(kind, id)
    expect(result).toMatchObject({ ok: true, value: { itemKind: kind, itemId: id, hasCost: true } })
    expect(requests[0].url).toBe(`${BASE}/${segment}/${id}/valuation`)
  })

  it('item_id diferente do pedido vira unexpected', async () => {
    const { gateway } = setup(() => Response.json(itemDto('material', VARIANT)))
    expect(await CALLS.getItemValuation(gateway)).toEqual(unexpectedError)
  })

  it('item_kind diferente do pedido vira unexpected', async () => {
    const { gateway } = setup(() => Response.json(itemDto('variant', MATERIAL)))
    expect(await CALLS.getItemValuation(gateway)).toEqual(unexpectedError)
  })

  it('404 vira not_found', async () => {
    const { gateway } = setup(status(404))
    expect(await CALLS.getItemValuation(gateway)).toEqual({
      ok: false,
      error: { kind: 'not_found' },
    })
  })

  it('consulta é repetida após renovar a sessão (401)', async () => {
    let calls = 0
    const { gateway, requests } = setup(
      () =>
        calls++ === 0
          ? Response.json(errorBody, { status: 401 })
          : Response.json(itemDto('material', MATERIAL)),
      async () => true,
    )
    expect(await CALLS.getItemValuation(gateway)).toMatchObject({ ok: true })
    expect(requests).toHaveLength(2)
  })
})

describe('listValuationEntries', () => {
  it('envia a página e converte', async () => {
    const { gateway, requests } = setup(() => Response.json([entryDto()]))
    expect(
      await gateway.listValuationEntries('material', MATERIAL, { limit: 25, offset: 25 }),
    ).toEqual({ ok: true, value: [entryValue()] })
    expect(requests[0].url).toBe(
      `${BASE}/materials/${MATERIAL}/valuation/entries?limit=25&offset=25`,
    )
  })

  it('variante usa o caminho de variantes', async () => {
    const { gateway, requests } = setup(() => Response.json([]))
    await gateway.listValuationEntries('variant', VARIANT, { limit: 25, offset: 0 })
    expect(new URL(requests[0].url).pathname).toBe(
      `/api/v1/admin/inventory/variants/${VARIANT}/valuation/entries`,
    )
  })

  it('lançamento de outro item ou fora do formato vira unexpected', async () => {
    const other = setup(() => Response.json([entryDto('material', VARIANT)]))
    expect(await CALLS.listValuationEntries(other.gateway)).toEqual(unexpectedError)
    const bad = setup(() => Response.json([{ ...entryDto(), entry_type: 'x' }]))
    expect(await CALLS.listValuationEntries(bad.gateway)).toEqual(unexpectedError)
    const notList = setup(() => Response.json({}))
    expect(await CALLS.listValuationEntries(notList.gateway)).toEqual(unexpectedError)
  })

  it('repassa o signal', async () => {
    const controller = new AbortController()
    const { gateway, requests } = setup(() => Response.json([]))
    await gateway.listValuationEntries(
      'material',
      MATERIAL,
      { limit: 25, offset: 0 },
      controller.signal,
    )
    expect(requests[0].signal.aborted).toBe(false)
    controller.abort()
    expect(requests[0].signal.aborted).toBe(true)
  })
})

describe('openingValuation', () => {
  it('material: envia chave e corpo exato, com unit_code só quando informado', async () => {
    const { gateway, requests } = setup(() => Response.json(entryDto(), { status: 201 }))
    expect(
      await gateway.openingValuation('material', MATERIAL, 'chave-1', {
        unit_cost: '2.5',
        unit_code: 'cm',
      }),
    ).toEqual({ ok: true, value: entryValue() })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(`${BASE}/materials/${MATERIAL}/opening-valuation`)
    expect(requests[0].headers.get('Idempotency-Key')).toBe('chave-1')
    expect(await requests[0].json()).toEqual({ unit_cost: '2.5', unit_code: 'cm' })
  })

  it('sem unit_code, o corpo não traz a chave', async () => {
    const { gateway, requests } = setup(() => Response.json(entryDto(), { status: 201 }))
    await CALLS.openingValuation(gateway)
    expect(await requests[0].json()).toEqual({ unit_cost: '2.5' })
  })

  it('variante: caminho de variantes', async () => {
    const { gateway, requests } = setup(() =>
      Response.json(entryDto('variant', VARIANT), { status: 201 }),
    )
    const result = await gateway.openingValuation('variant', VARIANT, 'chave-2', {
      unit_cost: '10',
    })
    expect(result.ok).toBe(true)
    expect(requests[0].url).toBe(`${BASE}/variants/${VARIANT}/opening-valuation`)
  })

  it('200 (repetição idêntica) também é sucesso', async () => {
    const { gateway } = setup(() => Response.json(entryDto(), { status: 200 }))
    expect(await CALLS.openingValuation(gateway)).toEqual({ ok: true, value: entryValue() })
  })

  it('lançamento de outro item vira unexpected', async () => {
    const { gateway } = setup(() => Response.json(entryDto('material', VARIANT), { status: 201 }))
    expect(await CALLS.openingValuation(gateway)).toEqual(unexpectedError)
  })

  it('409 guarda o código; a mensagem da API é descartada', async () => {
    const { gateway } = setup(() =>
      Response.json({ error: { code: 'already_valued', message: 'x' } }, { status: 409 }),
    )
    expect(await CALLS.openingValuation(gateway)).toEqual({
      ok: false,
      error: { kind: 'conflict', code: 'already_valued' },
    })
  })

  it('422 vira validation e 429 vira unexpected', async () => {
    expect(await CALLS.openingValuation(setup(status(422)).gateway)).toEqual({
      ok: false,
      error: { kind: 'validation' },
    })
    expect(await CALLS.openingValuation(setup(status(429)).gateway)).toEqual(unexpectedError)
  })

  it('não repete após 401, mesmo com renovação', async () => {
    const onUnauthorized = vi.fn(async () => true)
    const { gateway, requests } = setupGateway(
      createHttpValuationGateway,
      status(401),
      onUnauthorized,
    )
    expect(await CALLS.openingValuation(gateway)).toEqual({
      ok: false,
      error: { kind: 'unauthorized' },
    })
    expect(requests).toHaveLength(1)
  })

  it('falha de rede vira network', async () => {
    const { gateway } = setup(() => {
      throw new TypeError('falha')
    })
    expect(await CALLS.openingValuation(gateway)).toEqual({
      ok: false,
      error: { kind: 'network' },
    })
  })
})

describe('revalue', () => {
  it('envia chave e corpo exato', async () => {
    const { gateway, requests } = setup(() =>
      Response.json(
        { ...entryDto(), entry_type: 'revaluation', reason: 'Inventário' },
        { status: 201 },
      ),
    )
    const result = await gateway.revalue('material', MATERIAL, 'chave-3', {
      stock_value: '40.00',
      reason: 'Inventário',
    })
    expect(result).toMatchObject({ ok: true, value: { entryType: 'revaluation' } })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(`${BASE}/materials/${MATERIAL}/revaluations`)
    expect(requests[0].headers.get('Idempotency-Key')).toBe('chave-3')
    expect(await requests[0].json()).toEqual({ stock_value: '40.00', reason: 'Inventário' })
  })

  it('variante e 200 como sucesso', async () => {
    const { gateway, requests } = setup(() => Response.json(entryDto('variant', VARIANT)))
    const result = await gateway.revalue('variant', VARIANT, 'chave-4', {
      stock_value: '40',
      reason: 'x',
    })
    expect(result.ok).toBe(true)
    expect(requests[0].url).toBe(`${BASE}/variants/${VARIANT}/revaluations`)
  })

  it('409 com código e 409 sem código', async () => {
    const withCode = setup(() =>
      Response.json({ error: { code: 'not_valued', message: 'x' } }, { status: 409 }),
    )
    expect(await CALLS.revalue(withCode.gateway)).toEqual({
      ok: false,
      error: { kind: 'conflict', code: 'not_valued' },
    })
    expect(await CALLS.revalue(setup(status(409)).gateway)).toMatchObject({
      ok: false,
      error: { kind: 'conflict' },
    })
  })

  it('não repete após 401', async () => {
    const { gateway, requests } = setupGateway(
      createHttpValuationGateway,
      status(401),
      vi.fn(async () => true),
    )
    await CALLS.revalue(gateway)
    expect(requests).toHaveLength(1)
  })
})
