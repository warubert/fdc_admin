// Peças comuns ao gateway HTTP de engenharia: mapa de status por operação e leitura do código
// refinado de `409`/`422` (contracts/engineering-gateway.md). Nada é registrado em log.
import { COMMON_ERRORS, isRecord, type StatusMap } from '../../catalog/infrastructure/catalogHttp'
import type { EngineeringConflictCode, EngineeringError } from '../domain/engineeringError'

export { isRecord }

export type EngineeringResult<T> = { ok: true; value: T } | { ok: false; error: EngineeringError }

export const engineeringFailure = (
  error: EngineeringError,
): { ok: false; error: EngineeringError } => ({ ok: false, error })

export const unexpected = () => engineeringFailure({ kind: 'unexpected' })

export async function attempt<T>(
  run: () => Promise<EngineeringResult<T>>,
): Promise<EngineeringResult<T>> {
  try {
    return await run()
  } catch (error) {
    // Falha de transporte do fetch é TypeError; cancelamento é descartado pelo thunk.
    if (error instanceof TypeError) return engineeringFailure({ kind: 'network' })
    return unexpected()
  }
}

export const OPERATIONS = [
  'listVersions',
  'getCurrent',
  'getVersion',
  'createVersion',
  'replaceContent',
  'deleteDraft',
  'approve',
  'obsolete',
] as const
export type EngineeringOperation = (typeof OPERATIONS)[number]

const NOT_FOUND: StatusMap = { ...COMMON_ERRORS, 404: 'not_found' }
const WITH_CONFLICT: StatusMap = { ...NOT_FOUND, 409: 'conflict' }
const WITH_CONFLICT_AND_VALIDATION: StatusMap = { ...WITH_CONFLICT, 422: 'validation' }

/** Status documentados por operação; qualquer outro (inclusive `429`) vira `unexpected`. */
const STATUS: Record<EngineeringOperation, StatusMap> = {
  listVersions: { ...NOT_FOUND, 422: 'validation' },
  getCurrent: NOT_FOUND,
  getVersion: NOT_FOUND,
  createVersion: WITH_CONFLICT_AND_VALIDATION,
  replaceContent: WITH_CONFLICT_AND_VALIDATION,
  deleteDraft: WITH_CONFLICT,
  approve: WITH_CONFLICT_AND_VALIDATION,
  obsolete: WITH_CONFLICT,
}

const INVALID_TRANSITION: readonly EngineeringConflictCode[] = ['invalid_transition']
const NONE: readonly EngineeringConflictCode[] = []

const CODES: Record<
  EngineeringOperation,
  { conflict: readonly EngineeringConflictCode[]; validation: readonly EngineeringConflictCode[] }
> = {
  listVersions: { conflict: NONE, validation: NONE },
  getCurrent: { conflict: NONE, validation: NONE },
  getVersion: { conflict: NONE, validation: NONE },
  createVersion: {
    conflict: ['idempotency_key_reused', 'draft_already_exists', 'archived_variant'],
    validation: NONE,
  },
  replaceContent: {
    conflict: [
      'invalid_transition',
      'stale_revision',
      'inactive_reference',
      'unit_not_allowed',
      'machine_work_center_mismatch',
    ],
    validation: [
      'duplicate_material',
      'duplicate_sequence',
      'quantity_precision',
      'too_many_entries',
    ],
  },
  deleteDraft: { conflict: INVALID_TRANSITION, validation: NONE },
  approve: {
    conflict: [
      'invalid_transition',
      'stale_revision',
      'incomplete_specification',
      'archived_variant',
      'inactive_reference',
      'unit_not_allowed',
      'machine_work_center_mismatch',
    ],
    validation: NONE,
  },
  obsolete: { conflict: INVALID_TRANSITION, validation: NONE },
}

/**
 * Erro da resposta: o status decide o `kind`; em `409`/`422` só o `error.code` documentado
 * naquela operação vira `reason`. A mensagem da API (em inglês) nunca é guardada: o painel usa
 * textos próprios em português.
 */
export function engineeringErrorFrom(
  response: Response,
  body: unknown,
  operation: EngineeringOperation,
): { ok: false; error: EngineeringError } {
  const kind = STATUS[operation][response.status] ?? 'unexpected'
  if (kind !== 'conflict' && kind !== 'validation') return engineeringFailure({ kind })
  if (!isRecord(body) || !isRecord(body.error)) return engineeringFailure({ kind })
  const code = body.error.code
  const reason = CODES[operation][kind].find((item) => item === code)
  if (!reason) return engineeringFailure({ kind })
  return engineeringFailure({ kind, reason })
}
