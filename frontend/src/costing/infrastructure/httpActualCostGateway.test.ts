import { describe, expect, it } from 'vitest'
import {
  conflict,
  expectNoConsole,
  setupGateway,
  status,
} from '../../resources/infrastructure/testing/gatewayHarness'
import { createHttpActualCostGateway } from './httpActualCostGateway'
import {
  ORDER,
  OTHER_ORDER,
  rawActualCost,
  rawOrderReportRow,
  rawPage,
  rawVariance,
  rawVariantReportRow,
  VARIANT,
} from './testing/rawActualCost'

expectNoConsole()

const BASE = 'http://api.test/api/v1/admin/costing'
const unexpectedError = { ok: false, error: { kind: 'unexpected' } }
const QUERY = { from: '2026-12-01', to: '2026-12-31', variantId: null, page: 1 }
const setup = (responder: Parameters<typeof setupGateway>[1]) =>
  setupGateway(createHttpActualCostGateway, responder)
type Gateway = ReturnType<typeof createHttpActualCostGateway>

const CALLS: [string, (gateway: Gateway) => Promise<unknown>][] = [
  ['custo real', (g) => g.getActualCost(ORDER)],
  ['variação', (g) => g.getVariance(ORDER)],
  ['relatório por ordem', (g) => g.listOrderCostReport(QUERY)],
  ['relatório por variante', (g) => g.listVariantCostReport(QUERY)],
]

describe('createHttpActualCostGateway', () => {
  it('pede o custo real e a variação nos caminhos do contrato', async () => {
    const cost = setup(() => Response.json(rawActualCost()))
    await expect(cost.gateway.getActualCost(ORDER)).resolves.toMatchObject({ ok: true })
    expect(cost.requests[0].url).toBe(`${BASE}/production-orders/${ORDER}/actual-cost`)
    const variance = setup(() => Response.json(rawVariance()))
    await expect(variance.gateway.getVariance(ORDER)).resolves.toMatchObject({ ok: true })
    expect(variance.requests[0].url).toBe(`${BASE}/production-orders/${ORDER}/variance`)
  })

  it('recusa resposta de outra ordem', async () => {
    const cost = setup(() => Response.json(rawActualCost({ order_id: OTHER_ORDER })))
    await expect(cost.gateway.getActualCost(ORDER)).resolves.toEqual(unexpectedError)
    const variance = setup(() => Response.json(rawVariance({ order_id: OTHER_ORDER })))
    await expect(variance.gateway.getVariance(ORDER)).resolves.toEqual(unexpectedError)
  })

  it('relatório por ordem: período, limite 50, deslocamento e variante opcional', async () => {
    const all = setup(() => Response.json(rawPage([rawOrderReportRow()])))
    await expect(all.gateway.listOrderCostReport(QUERY)).resolves.toMatchObject({ ok: true })
    expect(all.requests[0].url).toBe(
      `${BASE}/reports/production-orders?closed_from=2026-12-01&closed_to=2026-12-31&limit=50&offset=0`,
    )
    const filtered = setup(() => Response.json(rawPage([])))
    await filtered.gateway.listOrderCostReport({ ...QUERY, variantId: VARIANT, page: 3 })
    const url = new URL(filtered.requests[0].url)
    expect(url.searchParams.get('variant_id')).toBe(VARIANT)
    expect(url.searchParams.get('offset')).toBe('100')
  })

  it('relatório por variante nunca envia variant_id', async () => {
    const { gateway, requests } = setup(() => Response.json(rawPage([rawVariantReportRow()])))
    await gateway.listVariantCostReport({ ...QUERY, variantId: VARIANT, page: 2 })
    expect(requests[0].url).toBe(
      `${BASE}/reports/variants?closed_from=2026-12-01&closed_to=2026-12-31&limit=50&offset=50`,
    )
  })

  it('repassa o signal', async () => {
    const controller = new AbortController()
    const { gateway, requests } = setup(() => Response.json(rawActualCost()))
    await gateway.getActualCost(ORDER, controller.signal)
    controller.abort()
    expect(requests[0].signal.aborted).toBe(true)
  })

  it('409 not_started vira o código; outro código é conflito genérico', async () => {
    for (const method of ['getActualCost', 'getVariance'] as const) {
      const started = setup(conflict('not_started'))
      await expect(started.gateway[method](ORDER)).resolves.toEqual({
        ok: false,
        error: { kind: 'conflict', code: 'not_started' },
      })
      const other = setup(conflict('outro'))
      await expect(other.gateway[method](ORDER)).resolves.toEqual({
        ok: false,
        error: { kind: 'conflict' },
      })
    }
  })

  it('404 só é not_found no custo da ordem', async () => {
    const { gateway } = setup(status(404))
    await expect(gateway.getActualCost(ORDER)).resolves.toEqual({
      ok: false,
      error: { kind: 'not_found' },
    })
    await expect(gateway.listOrderCostReport(QUERY)).resolves.toEqual(unexpectedError)
  })

  it('422 dos relatórios vira validation', async () => {
    const { gateway } = setup(status(422))
    for (const method of ['listOrderCostReport', 'listVariantCostReport'] as const) {
      await expect(gateway[method](QUERY)).resolves.toEqual({
        ok: false,
        error: { kind: 'validation' },
      })
    }
  })

  it.each(CALLS)('%s: 401/403/503/429, rede e corpo inválido nunca lançam', async (_, call) => {
    for (const [code, kind] of [
      [403, 'forbidden'],
      [503, 'unavailable'],
      [429, 'unexpected'],
      [401, 'unauthorized'],
    ] as const) {
      await expect(call(setup(status(code)).gateway)).resolves.toEqual({
        ok: false,
        error: { kind },
      })
    }
    const offline = setup(() => {
      throw new TypeError('offline')
    })
    await expect(call(offline.gateway)).resolves.toEqual({
      ok: false,
      error: { kind: 'network' },
    })
    await expect(call(setup(() => Response.json({ x: 1 })).gateway)).resolves.toEqual(
      unexpectedError,
    )
  })
})
