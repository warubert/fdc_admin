import { describe, expect, it } from 'vitest'
import { costingErrorFrom, OPERATIONS, type CostingOperation } from './costingHttp'

const body = (code: unknown, message: unknown = 'mensagem do servidor') => ({
  error: { code, message },
})
const response = (status: number) => new Response(null, { status })

const COMMON = { 401: 'unauthorized', 403: 'forbidden', 503: 'unavailable' }
const READ_ONE = { ...COMMON, 404: 'not_found', 422: 'validation' }
const STATUS: Record<CostingOperation, Partial<Record<number, string>>> = {
  getVariantCost: READ_ONE,
  listStandardCosts: READ_ONE,
  fixStandardCost: { ...READ_ONE, 409: 'conflict' },
  getStandardCost: READ_ONE,
  getProductCostSummary: READ_ONE,
  listOverheadRates: { ...COMMON, 422: 'validation' },
  getEffectiveOverheadRate: { ...COMMON, 422: 'validation' },
  createOverheadRate: { ...COMMON, 409: 'conflict', 422: 'validation' },
  cancelOverheadRate: { ...READ_ONE, 409: 'conflict' },
  getActualCost: { ...COMMON, 404: 'not_found', 409: 'conflict' },
  getVariance: { ...COMMON, 404: 'not_found', 409: 'conflict' },
  listOrderCostReport: { ...COMMON, 422: 'validation' },
  listVariantCostReport: { ...COMMON, 422: 'validation' },
}

describe('mapa de status por operação', () => {
  const cases = OPERATIONS.flatMap((operation) =>
    [400, 401, 403, 404, 409, 422, 429, 500, 503].map(
      (code) => [operation, code, STATUS[operation][code] ?? 'unexpected'] as const,
    ),
  )

  it.each(cases)('%s: %i → %s', (operation, code, kind) => {
    expect(costingErrorFrom(response(code), undefined, operation).error.kind).toBe(kind)
  })

  it('429 não é documentado: vira unexpected', () => {
    for (const operation of OPERATIONS) {
      expect(costingErrorFrom(response(429), undefined, operation).error).toEqual({
        kind: 'unexpected',
      })
    }
  })
})

describe('código refinado de 409', () => {
  const CONFLICTS: Partial<Record<CostingOperation, string[]>> = {
    fixStandardCost: [
      'incomplete_estimate',
      'no_current_specification',
      'archived_variant',
      'idempotency_key_reused',
    ],
    createOverheadRate: ['rate_not_after_latest', 'rate_before_today', 'idempotency_key_reused'],
    cancelOverheadRate: ['rate_already_effective'],
    getActualCost: ['not_started'],
    getVariance: ['not_started'],
  }
  const ALL_CODES = [
    'incomplete_estimate',
    'no_current_specification',
    'archived_variant',
    'idempotency_key_reused',
    'rate_not_after_latest',
    'rate_before_today',
    'rate_already_effective',
    'not_started',
  ]
  const cases = Object.entries(CONFLICTS).flatMap(([operation, allowed]) =>
    ALL_CODES.map((code) => [operation, code, (allowed as string[]).includes(code)] as const),
  )

  it.each(cases)('409 em %s com %s: aceito=%s', (operation, code, accepted) => {
    const error = costingErrorFrom(response(409), body(code), operation as CostingOperation).error
    if (accepted) expect(error).toEqual({ kind: 'conflict', code })
    else expect(error).toEqual({ kind: 'conflict' })
  })

  it('422 nunca guarda código', () => {
    expect(
      costingErrorFrom(response(422), body('incomplete_estimate'), 'fixStandardCost').error,
    ).toEqual({ kind: 'validation' })
  })

  it.each([
    ['código desconhecido', body('algo_novo')],
    ['código que não é texto', body(42)],
    ['sem corpo', undefined],
    ['corpo que não é objeto', 'texto'],
    ['sem error', {}],
  ])('%s → conflito genérico', (_, value) => {
    expect(costingErrorFrom(response(409), value, 'fixStandardCost').error).toEqual({
      kind: 'conflict',
    })
  })

  it('não guarda a mensagem da API', () => {
    expect(
      costingErrorFrom(
        response(409),
        body('archived_variant', 'Variante arquivada'),
        'fixStandardCost',
      ).error,
    ).toEqual({ kind: 'conflict', code: 'archived_variant' })
  })
})
