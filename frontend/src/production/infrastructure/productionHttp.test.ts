import { describe, expect, it } from 'vitest'
import { attempt, CONFLICT_CODES, OPERATIONS, productionErrorFrom } from './productionHttp'

const body = (code: unknown, message: unknown = 'mensagem do servidor') => ({
  error: { code, message },
})
const response = (status: number, headers: Record<string, string> = {}) =>
  new Response(null, { status, headers })

const CODED = OPERATIONS.filter((operation) => CONFLICT_CODES[operation])

describe('mapa comum de status', () => {
  const cases = OPERATIONS.flatMap((operation) =>
    (
      [
        [401, 'unauthorized'],
        [403, 'forbidden'],
        [404, 'not_found'],
        [422, 'validation'],
        [503, 'unavailable'],
        [500, 'unexpected'],
        [400, 'unexpected'],
      ] as const
    ).map(([code, kind]) => [operation, code, kind] as const),
  )

  it.each(cases)('%s: %i → %s', (operation, code, kind) => {
    // O relatório de produção não documenta `404` (contracts/report-gateways.md).
    const expected = operation === 'listOutputReport' && code === 404 ? 'unexpected' : kind
    expect(productionErrorFrom(response(code), undefined, operation).error.kind).toBe(expected)
  })

  it.each(OPERATIONS)('%s: 429 → indisponível com Retry-After', (operation) => {
    expect(
      productionErrorFrom(response(429, { 'Retry-After': '12' }), undefined, operation).error,
    ).toEqual({ kind: 'unavailable', rateLimited: true, retryAfter: 12 })
    expect(productionErrorFrom(response(429), undefined, operation).error).toEqual({
      kind: 'unavailable',
      rateLimited: true,
      retryAfter: null,
    })
    expect(
      productionErrorFrom(response(429, { 'Retry-After': 'amanhã' }), undefined, operation).error,
    ).toEqual({ kind: 'unavailable', rateLimited: true, retryAfter: null })
  })

  it.each(OPERATIONS.filter((operation) => !CONFLICT_CODES[operation]))(
    '%s sem 409 documentado: 409 → unexpected',
    (operation) => {
      expect(
        productionErrorFrom(response(409), body('invalid_transition'), operation).error.kind,
      ).toBe('unexpected')
    },
  )
})

describe('código do 409 por operação', () => {
  it.each(
    CODED.flatMap((operation) =>
      CONFLICT_CODES[operation]!.map((code) => [operation, code] as const),
    ),
  )('%s guarda %s', (operation, code) => {
    expect(productionErrorFrom(response(409), body(code), operation).error).toEqual({
      kind: 'conflict',
      code,
    })
  })

  it('código documentado em outra operação vira conflito sem código', () => {
    expect(
      productionErrorFrom(response(409), body('stale_revision'), 'releaseOrder').error,
    ).toEqual({
      kind: 'conflict',
    })
    expect(
      productionErrorFrom(response(409), body('insufficient_stock'), 'createOutput').error,
    ).toEqual({
      kind: 'conflict',
    })
  })

  it.each([undefined, null, 'texto', { error: 'x' }, { error: { code: 5 } }])(
    'corpo %j → conflito sem código',
    (value) => {
      expect(productionErrorFrom(response(409), value, 'planOrder').error).toEqual({
        kind: 'conflict',
      })
    },
  )

  it('nunca guarda a mensagem da API', () => {
    const { error } = productionErrorFrom(
      response(409),
      body('invalid_transition', 'segredo'),
      'cancelOrder',
    )
    expect(JSON.stringify(error)).not.toContain('segredo')
  })
})

describe('attempt', () => {
  it('TypeError → network', async () => {
    const result = await attempt(async () => {
      throw new TypeError('Failed to fetch')
    })
    expect(result).toEqual({ ok: false, error: { kind: 'network' } })
  })

  it('outra exceção → unexpected', async () => {
    const result = await attempt(async () => {
      throw new Error('x')
    })
    expect(result).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })

  it('devolve o resultado normal', async () => {
    expect(await attempt(async () => ({ ok: true as const, value: 1 }))).toEqual({
      ok: true,
      value: 1,
    })
  })
})
