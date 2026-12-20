import { describe, expect, it } from 'vitest'
import { engineeringErrorFrom, OPERATIONS, type EngineeringOperation } from './engineeringHttp'

const body = (code: unknown, message: unknown = 'mensagem do servidor') => ({
  error: { code, message },
})
const response = (status: number) => new Response(null, { status })

const COMMON = { 401: 'unauthorized', 403: 'forbidden', 503: 'unavailable' }
const STATUS: Record<EngineeringOperation, Partial<Record<number, string>>> = {
  listVersions: { ...COMMON, 404: 'not_found', 422: 'validation' },
  getCurrent: { ...COMMON, 404: 'not_found' },
  getVersion: { ...COMMON, 404: 'not_found' },
  createVersion: { ...COMMON, 404: 'not_found', 409: 'conflict', 422: 'validation' },
  replaceContent: { ...COMMON, 404: 'not_found', 409: 'conflict', 422: 'validation' },
  deleteDraft: { ...COMMON, 404: 'not_found', 409: 'conflict' },
  approve: { ...COMMON, 404: 'not_found', 409: 'conflict', 422: 'validation' },
  obsolete: { ...COMMON, 404: 'not_found', 409: 'conflict' },
}

describe('mapa de status por operação', () => {
  const cases = OPERATIONS.flatMap((operation) =>
    [400, 401, 403, 404, 409, 422, 429, 500, 503].map(
      (code) => [operation, code, STATUS[operation][code] ?? 'unexpected'] as const,
    ),
  )

  it.each(cases)('%s: %i → %s', (operation, code, kind) => {
    expect(engineeringErrorFrom(response(code), undefined, operation).error.kind).toBe(kind)
  })

  it('429 não é documentado: vira unexpected', () => {
    for (const operation of OPERATIONS) {
      expect(engineeringErrorFrom(response(429), undefined, operation).error).toEqual({
        kind: 'unexpected',
      })
    }
  })
})

describe('código refinado', () => {
  const CONFLICTS: Record<string, string[]> = {
    createVersion: ['idempotency_key_reused', 'draft_already_exists', 'archived_variant'],
    replaceContent: [
      'invalid_transition',
      'stale_revision',
      'inactive_reference',
      'unit_not_allowed',
      'machine_work_center_mismatch',
    ],
    deleteDraft: ['invalid_transition'],
    approve: [
      'invalid_transition',
      'stale_revision',
      'incomplete_specification',
      'archived_variant',
      'inactive_reference',
      'unit_not_allowed',
      'machine_work_center_mismatch',
    ],
    obsolete: ['invalid_transition'],
  }
  const ALL_CODES = [
    'duplicate_material',
    'duplicate_sequence',
    'quantity_precision',
    'too_many_entries',
    'draft_already_exists',
    'invalid_transition',
    'stale_revision',
    'inactive_reference',
    'archived_variant',
    'unit_not_allowed',
    'machine_work_center_mismatch',
    'incomplete_specification',
    'idempotency_key_reused',
  ]

  const conflictCases = Object.entries(CONFLICTS).flatMap(([operation, allowed]) =>
    ALL_CODES.map((code) => [operation, code, allowed.includes(code)] as const),
  )

  it.each(conflictCases)('409 em %s com %s: aceito=%s', (operation, code, accepted) => {
    const error = engineeringErrorFrom(
      response(409),
      body(code),
      operation as EngineeringOperation,
    ).error
    if (accepted) expect(error.reason).toBe(code)
    else expect(error).toEqual({ kind: 'conflict' })
  })

  it('422 em replaceContent aceita só os códigos de validação', () => {
    for (const code of [
      'duplicate_material',
      'duplicate_sequence',
      'quantity_precision',
      'too_many_entries',
    ]) {
      expect(engineeringErrorFrom(response(422), body(code), 'replaceContent').error).toEqual({
        kind: 'validation',
        reason: code,
      })
    }
    expect(
      engineeringErrorFrom(response(422), body('stale_revision'), 'replaceContent').error,
    ).toEqual({ kind: 'validation' })
  })

  it.each(['createVersion', 'approve', 'listVersions'] as const)(
    '422 em %s não tem código refinado',
    (operation) => {
      expect(
        engineeringErrorFrom(response(422), body('duplicate_material'), operation).error,
      ).toEqual({ kind: 'validation' })
    },
  )

  it.each([
    ['código desconhecido', body('algo_novo')],
    ['código que não é texto', body(42)],
    ['sem corpo', undefined],
    ['corpo que não é objeto', 'texto'],
    ['sem error', {}],
  ])('%s → conflito genérico', (_, value) => {
    expect(engineeringErrorFrom(response(409), value, 'approve').error).toEqual({
      kind: 'conflict',
    })
  })

  it('não guarda a mensagem da API em inactive_reference', () => {
    expect(
      engineeringErrorFrom(response(409), body('inactive_reference', 'Material inativo'), 'approve')
        .error,
    ).toEqual({ kind: 'conflict', reason: 'inactive_reference' })
    expect(
      engineeringErrorFrom(response(409), body('stale_revision', 'outra'), 'approve').error,
    ).toEqual({ kind: 'conflict', reason: 'stale_revision' })
  })

  it('inactive_reference sem mensagem em texto não guarda mensagem', () => {
    expect(
      engineeringErrorFrom(response(409), body('inactive_reference', 42), 'approve').error,
    ).toEqual({ kind: 'conflict', reason: 'inactive_reference' })
  })
})
