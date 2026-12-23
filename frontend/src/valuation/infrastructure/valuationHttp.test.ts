import { describe, expect, it } from 'vitest'
import { attempt, OPERATIONS, valuationErrorFrom, type ValuationOperation } from './valuationHttp'

const body = (code: unknown, message: unknown = 'mensagem do servidor') => ({
  error: { code, message },
})
const response = (status: number) => new Response(null, { status })

const COMMON = { 401: 'unauthorized', 403: 'forbidden', 503: 'unavailable' }
const STATUS: Record<ValuationOperation, Partial<Record<number, string>>> = {
  listValuation: { ...COMMON, 422: 'validation' },
  getItemValuation: { ...COMMON, 404: 'not_found' },
  listValuationEntries: { ...COMMON, 404: 'not_found', 422: 'validation' },
  openingValuation: { ...COMMON, 404: 'not_found', 409: 'conflict', 422: 'validation' },
  revalue: { ...COMMON, 404: 'not_found', 409: 'conflict', 422: 'validation' },
}

describe('mapa de status por operação', () => {
  const cases = OPERATIONS.flatMap((operation) =>
    [400, 401, 403, 404, 409, 422, 429, 500, 503].map(
      (code) => [operation, code, STATUS[operation][code] ?? 'unexpected'] as const,
    ),
  )

  it.each(cases)('%s: %i → %s', (operation, code, kind) => {
    expect(valuationErrorFrom(response(code), undefined, operation).error.kind).toBe(kind)
  })
})

describe('código do 409', () => {
  it.each(['openingValuation', 'revalue'] as const)('%s guarda o código recebido', (operation) => {
    expect(valuationErrorFrom(response(409), body('already_valued'), operation).error).toEqual({
      kind: 'conflict',
      code: 'already_valued',
    })
  })

  it('guarda também um código não conhecido, sem a mensagem da API', () => {
    expect(
      valuationErrorFrom(response(409), body('algo_novo', 'Item already valued'), 'revalue').error,
    ).toEqual({ kind: 'conflict', code: 'algo_novo' })
  })

  it.each([
    ['código que não é texto', body(42)],
    ['código vazio', body('')],
    ['sem corpo', undefined],
    ['corpo que não é objeto', 'texto'],
    ['sem error', {}],
  ])('%s → conflito sem código', (_, value) => {
    expect(valuationErrorFrom(response(409), value, 'revalue').error).toEqual({ kind: 'conflict' })
  })

  it('422 não guarda código', () => {
    expect(valuationErrorFrom(response(422), body('invalid'), 'revalue').error).toEqual({
      kind: 'validation',
    })
  })
})

describe('attempt', () => {
  it('TypeError vira network', async () => {
    const result = await attempt(async () => {
      throw new TypeError('falha')
    })
    expect(result).toEqual({ ok: false, error: { kind: 'network' } })
  })

  it('outro erro vira unexpected', async () => {
    const result = await attempt(async () => {
      throw new Error('x')
    })
    expect(result).toEqual({ ok: false, error: { kind: 'unexpected' } })
  })
})
