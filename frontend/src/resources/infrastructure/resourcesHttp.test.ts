import { describe, expect, it } from 'vitest'
import {
  CANCEL_RATE_CONFLICTS,
  conflictFrom,
  ADD_RATE_CONFLICTS,
  OPERATION_ERRORS,
  resourceErrorFrom,
} from './resourcesHttp'

const body = (code: unknown) => ({ error: { code, message: 'mensagem do servidor' } })
const response = (status: number) => new Response(null, { status })

describe('conflictFrom', () => {
  it('aceita o código documentado da operação', () => {
    expect(conflictFrom(body('duplicate_code'), ['duplicate_code'])).toEqual({
      kind: 'conflict',
      reason: 'duplicate_code',
    })
  })

  it.each([
    ['código fora do conjunto da operação', body('duplicate_name')],
    ['código desconhecido', body('algo_novo')],
    ['código que não é texto', body(42)],
    ['sem corpo', undefined],
    ['corpo que não é objeto', 'texto'],
    ['sem error', {}],
  ])('%s → conflito genérico, sem reason', (_, value) => {
    expect(conflictFrom(value, ['duplicate_code'])).toEqual({ kind: 'conflict' })
  })

  it('os conjuntos de taxa casam com o contrato', () => {
    expect([...ADD_RATE_CONFLICTS].sort()).toEqual(
      [
        'idempotency_key_reused',
        'inactive_resource',
        'rate_before_today',
        'rate_not_after_latest',
      ].sort(),
    )
    expect([...CANCEL_RATE_CONFLICTS]).toEqual(['rate_already_effective'])
  })
})

describe('resourceErrorFrom', () => {
  it('traduz 409 pelo conjunto de códigos da operação', () => {
    expect(
      resourceErrorFrom(
        response(409),
        body('inactive_reference'),
        OPERATION_ERRORS.createWithReference,
        ['duplicate_code', 'inactive_reference'],
      ),
    ).toEqual({ ok: false, error: { kind: 'conflict', reason: 'inactive_reference' } })
    expect(
      resourceErrorFrom(response(409), body('inactive_reference'), OPERATION_ERRORS.create, [
        'duplicate_code',
      ]),
    ).toEqual({ ok: false, error: { kind: 'conflict' } })
  })

  it('503 vira unavailable em todas as operações; status não documentado, unexpected', () => {
    for (const map of Object.values(OPERATION_ERRORS)) {
      expect(resourceErrorFrom(response(503), undefined, map)).toEqual({
        ok: false,
        error: { kind: 'unavailable' },
      })
      expect(resourceErrorFrom(response(500), undefined, map).error).toEqual({ kind: 'unexpected' })
      expect(resourceErrorFrom(response(400), undefined, map).error).toEqual({ kind: 'unexpected' })
    }
  })

  it('409 numa operação que não documenta conflito vira unexpected', () => {
    expect(
      resourceErrorFrom(response(409), body('duplicate_code'), OPERATION_ERRORS.setStatus, [
        'duplicate_code',
      ]).error,
    ).toEqual({ kind: 'unexpected' })
  })

  const STATUSES = [401, 403, 404, 409, 422]
  const EXPECTED: Record<string, Record<number, string>> = {
    list: { 401: 'unauthorized', 403: 'forbidden', 422: 'validation' },
    get: { 401: 'unauthorized', 403: 'forbidden', 404: 'not_found' },
    create: { 401: 'unauthorized', 403: 'forbidden', 409: 'conflict', 422: 'validation' },
    createWithReference: {
      401: 'unauthorized',
      403: 'forbidden',
      404: 'not_found',
      409: 'conflict',
      422: 'validation',
    },
    update: {
      401: 'unauthorized',
      403: 'forbidden',
      404: 'not_found',
      409: 'conflict',
      422: 'validation',
    },
    setStatus: { 401: 'unauthorized', 403: 'forbidden', 404: 'not_found', 422: 'validation' },
    listRates: { 401: 'unauthorized', 403: 'forbidden', 404: 'not_found', 422: 'validation' },
    effectiveRate: { 401: 'unauthorized', 403: 'forbidden', 404: 'not_found', 422: 'validation' },
    addRate: {
      401: 'unauthorized',
      403: 'forbidden',
      404: 'not_found',
      409: 'conflict',
      422: 'validation',
    },
    cancelRate: { 401: 'unauthorized', 403: 'forbidden', 404: 'not_found', 409: 'conflict' },
  }

  it.each(Object.keys(EXPECTED))('mapa de status de %s', (operation) => {
    const map = OPERATION_ERRORS[operation as keyof typeof OPERATION_ERRORS]
    for (const status of STATUSES) {
      expect(resourceErrorFrom(response(status), undefined, map).error.kind).toBe(
        EXPECTED[operation][status] ?? 'unexpected',
      )
    }
  })
})
