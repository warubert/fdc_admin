import { describe, expect, it, vi } from 'vitest'
import {
  conflict,
  expectNoConsole,
  setupGateway,
  status,
} from '../../resources/infrastructure/testing/gatewayHarness'
import { createHttpOverheadRateGateway } from './httpOverheadRateGateway'
import { overheadRateDto, RATE, VARIANT } from './testing/costingDtos'

expectNoConsole()

const BASE = 'http://api.test/api/v1/admin/costing'
const unexpectedError = { ok: false, error: { kind: 'unexpected' } }
const rateValue = {
  id: RATE,
  hourlyRate: '12.500000',
  effectiveFrom: '2026-12-20',
  status: 'active',
  createdAt: '2026-12-19T10:00:00Z',
  cancelledAt: null,
}

const setup = (
  responder: Parameters<typeof setupGateway>[1],
  onUnauthorized?: () => Promise<boolean>,
) =>
  setupGateway(
    createHttpOverheadRateGateway,
    responder,
    onUnauthorized ? vi.fn(onUnauthorized) : undefined,
  )

type Gateway = ReturnType<typeof createHttpOverheadRateGateway>
const request = { hourly_rate: '12.5', effective_from: '2026-12-20' }
const CALLS: Record<string, (gateway: Gateway) => Promise<unknown>> = {
  listOverheadRates: (g) => g.listOverheadRates({ limit: 25, offset: 0 }),
  getEffectiveOverheadRate: (g) => g.getEffectiveOverheadRate(),
  createOverheadRate: (g) => g.createOverheadRate('chave-1', request),
  cancelOverheadRate: (g) => g.cancelOverheadRate(RATE),
}

describe('consultas', () => {
  it('listOverheadRates envia limit e offset e devolve array simples', async () => {
    const { gateway, requests } = setup(() => Response.json([overheadRateDto]))
    expect(await gateway.listOverheadRates({ limit: 25, offset: 25 })).toEqual({
      ok: true,
      value: [rateValue],
    })
    expect(requests[0].method).toBe('GET')
    expect(requests[0].url).toBe(`${BASE}/overhead-rates?limit=25&offset=25`)
  })

  it('listOverheadRates fora do formato vira unexpected', async () => {
    expect(await CALLS.listOverheadRates(setup(() => Response.json({})).gateway)).toEqual(
      unexpectedError,
    )
  })

  it('getEffectiveOverheadRate não envia data e aceita taxa nula', async () => {
    const { gateway, requests } = setup(() =>
      Response.json({ date: '2026-12-19', rate: overheadRateDto }),
    )
    expect(await gateway.getEffectiveOverheadRate()).toEqual({
      ok: true,
      value: { date: '2026-12-19', rate: rateValue },
    })
    expect(requests[0].url).toBe(`${BASE}/overhead-rates/effective`)
    const none = setup(() => Response.json({ date: '2026-12-19', rate: null }))
    expect(await none.gateway.getEffectiveOverheadRate()).toEqual({
      ok: true,
      value: { date: '2026-12-19', rate: null },
    })
  })

  it('getEffectiveOverheadRate fora do formato vira unexpected', async () => {
    expect(await CALLS.getEffectiveOverheadRate(setup(() => Response.json({})).gateway)).toEqual(
      unexpectedError,
    )
  })

  it('403 vira forbidden; 429 vira unexpected', async () => {
    expect(await CALLS.listOverheadRates(setup(status(403)).gateway)).toEqual({
      ok: false,
      error: { kind: 'forbidden' },
    })
    expect(await CALLS.listOverheadRates(setup(status(429)).gateway)).toEqual(unexpectedError)
  })
})

describe('createOverheadRate', () => {
  it('POST com chave e corpo exato, 201', async () => {
    const { gateway, requests } = setup(() => Response.json(overheadRateDto, { status: 201 }))
    expect(await gateway.createOverheadRate('chave-1', request)).toEqual({
      ok: true,
      value: rateValue,
    })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(`${BASE}/overhead-rates`)
    expect(requests[0].headers.get('Idempotency-Key')).toBe('chave-1')
    expect(await requests[0].json()).toEqual(request)
  })

  it.each(['rate_not_after_latest', 'rate_before_today', 'idempotency_key_reused'])(
    '409 %s vira conflito refinado',
    async (code) => {
      expect(await CALLS.createOverheadRate(setup(conflict(code)).gateway)).toEqual({
        ok: false,
        error: { kind: 'conflict', code },
      })
    },
  )

  it('409 de outra operação vira conflito sem código; 422 vira validation', async () => {
    expect(
      await CALLS.createOverheadRate(setup(conflict('rate_already_effective')).gateway),
    ).toEqual({ ok: false, error: { kind: 'conflict' } })
    expect(await CALLS.createOverheadRate(setup(status(422)).gateway)).toEqual({
      ok: false,
      error: { kind: 'validation' },
    })
  })

  it('resposta inválida vira unexpected', async () => {
    const { gateway } = setup(() =>
      Response.json({ ...overheadRateDto, hourly_rate: 'x' }, { status: 201 }),
    )
    expect(await CALLS.createOverheadRate(gateway)).toEqual(unexpectedError)
  })
})

describe('cancelOverheadRate', () => {
  it('POST sem corpo nem chave, 200', async () => {
    const { gateway, requests } = setup(() =>
      Response.json({
        ...overheadRateDto,
        status: 'cancelled',
        cancelled_by_user_id: VARIANT,
        cancelled_at: '2026-12-19T11:00:00Z',
      }),
    )
    expect(await gateway.cancelOverheadRate(RATE)).toEqual({
      ok: true,
      value: { ...rateValue, status: 'cancelled', cancelledAt: '2026-12-19T11:00:00Z' },
    })
    expect(requests[0].method).toBe('POST')
    expect(requests[0].url).toBe(`${BASE}/overhead-rates/${RATE}/cancel`)
    expect(requests[0].headers.get('Idempotency-Key')).toBeNull()
    expect(await requests[0].text()).toBe('')
  })

  it('id diferente na resposta vira unexpected', async () => {
    const { gateway } = setup(() => Response.json({ ...overheadRateDto, id: VARIANT }))
    expect(await CALLS.cancelOverheadRate(gateway)).toEqual(unexpectedError)
  })

  it('409 rate_already_effective; 404 not_found', async () => {
    expect(
      await CALLS.cancelOverheadRate(setup(conflict('rate_already_effective')).gateway),
    ).toEqual({ ok: false, error: { kind: 'conflict', code: 'rate_already_effective' } })
    expect(await CALLS.cancelOverheadRate(setup(status(404)).gateway)).toEqual({
      ok: false,
      error: { kind: 'not_found' },
    })
  })
})

describe('escritas nunca são repetidas, nem após 401', () => {
  it.each(['createOverheadRate', 'cancelOverheadRate'])('%s', async (operation) => {
    const { gateway, requests } = setup(status(401), async () => true)
    expect(await CALLS[operation](gateway)).toEqual({
      ok: false,
      error: { kind: 'unauthorized' },
    })
    expect(requests).toHaveLength(1)
  })
})
