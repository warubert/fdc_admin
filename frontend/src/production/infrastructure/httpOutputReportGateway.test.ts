import { describe, expect, it } from 'vitest'
import {
  expectNoConsole,
  setupGateway,
  status,
} from '../../resources/infrastructure/testing/gatewayHarness'
import { createHttpOutputReportGateway } from './httpOutputReportGateway'
import { VARIANT_ID } from './testing/rawProduction'

expectNoConsole()

const BASE = 'http://api.test/api/v1/admin/production'
const QUERY = { from: '2026-12-01', to: '2026-12-31', variantId: null, page: 1 }
const empty = () => Response.json({ items: [], limit: 50, offset: 0, total: 0 })
const setup = (responder: Parameters<typeof setupGateway>[1]) =>
  setupGateway(createHttpOutputReportGateway, responder)

describe('createHttpOutputReportGateway', () => {
  it('consulta com período, limite 50 e variante opcional', async () => {
    const all = setup(empty)
    await expect(all.gateway.listOutputReport(QUERY)).resolves.toEqual({
      ok: true,
      value: { items: [], limit: 50, offset: 0, total: 0 },
    })
    expect(all.requests[0].url).toBe(
      `${BASE}/reports/output?from=2026-12-01&to=2026-12-31&limit=50&offset=0`,
    )
    const filtered = setup(empty)
    await filtered.gateway.listOutputReport({ ...QUERY, variantId: VARIANT_ID, page: 2 })
    const url = new URL(filtered.requests[0].url)
    expect(url.searchParams.get('variant_id')).toBe(VARIANT_ID)
    expect(url.searchParams.get('offset')).toBe('50')
  })

  it.each([
    [422, { kind: 'validation' }],
    [503, { kind: 'unavailable' }],
    [403, { kind: 'forbidden' }],
    [401, { kind: 'unauthorized' }],
    [404, { kind: 'unexpected' }],
    [500, { kind: 'unexpected' }],
  ])('%i → %j', async (code, error) => {
    await expect(setup(status(code)).gateway.listOutputReport(QUERY)).resolves.toEqual({
      ok: false,
      error,
    })
  })

  it('429 é indisponível com a espera pedida', async () => {
    const { gateway, requests } = setup(
      () => new Response(null, { status: 429, headers: { 'Retry-After': '30' } }),
    )
    await expect(gateway.listOutputReport(QUERY)).resolves.toEqual({
      ok: false,
      error: { kind: 'unavailable', rateLimited: true, retryAfter: 30 },
    })
    expect(requests).toHaveLength(1)
  })

  it('rede e corpo inválido nunca lançam', async () => {
    const offline = setup(() => {
      throw new TypeError('offline')
    })
    await expect(offline.gateway.listOutputReport(QUERY)).resolves.toEqual({
      ok: false,
      error: { kind: 'network' },
    })
    await expect(
      setup(() => Response.json({ x: 1 })).gateway.listOutputReport(QUERY),
    ).resolves.toEqual({ ok: false, error: { kind: 'unexpected' } })
  })
})
