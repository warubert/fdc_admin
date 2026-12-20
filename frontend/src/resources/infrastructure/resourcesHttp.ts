// Peças comuns aos gateways HTTP de recursos: mapa de status por operação e leitura do código
// refinado de `409` (contracts/resources-gateway.md). Nada é registrado em log.
import { COMMON_ERRORS, isRecord, type StatusMap } from '../../catalog/infrastructure/catalogHttp'
import type { ResourceConflictReason, ResourceError } from '../domain/resourceError'

export { isRecord }

export type ResourceResult<T> = { ok: true; value: T } | { ok: false; error: ResourceError }

export const resourceFailure = (error: ResourceError): { ok: false; error: ResourceError } => ({
  ok: false,
  error,
})

export const unexpected = () => resourceFailure({ kind: 'unexpected' })

export async function attempt<T>(
  run: () => Promise<ResourceResult<T>>,
): Promise<ResourceResult<T>> {
  try {
    return await run()
  } catch (error) {
    // Falha de transporte do fetch é TypeError; cancelamento é descartado pelo thunk.
    if (error instanceof TypeError) return resourceFailure({ kind: 'network' })
    return unexpected()
  }
}

const LIST: StatusMap = { ...COMMON_ERRORS, 422: 'validation' }
const GET: StatusMap = { ...COMMON_ERRORS, 404: 'not_found' }
const CREATE: StatusMap = { ...COMMON_ERRORS, 409: 'conflict', 422: 'validation' }
const WRITE_WITH_NOT_FOUND: StatusMap = { ...CREATE, 404: 'not_found' }

/** Status documentados por operação; qualquer outro vira `unexpected`. `503` é comum a todas. */
export const OPERATION_ERRORS = {
  list: LIST,
  get: GET,
  create: CREATE,
  /** Criar com referência (centro, função): `404` quando a referência não existe. */
  createWithReference: WRITE_WITH_NOT_FOUND,
  update: WRITE_WITH_NOT_FOUND,
  setStatus: { ...GET, 422: 'validation' } as StatusMap,
  listRates: { ...GET, 422: 'validation' } as StatusMap,
  effectiveRate: { ...GET, 422: 'validation' } as StatusMap,
  addRate: WRITE_WITH_NOT_FOUND,
  cancelRate: { ...GET, 409: 'conflict' } as StatusMap,
} as const

export const ADD_RATE_CONFLICTS: readonly ResourceConflictReason[] = [
  'rate_not_after_latest',
  'rate_before_today',
  'inactive_resource',
  'idempotency_key_reused',
]
export const CANCEL_RATE_CONFLICTS: readonly ResourceConflictReason[] = ['rate_already_effective']

/** `409`: só o `error.code` do corpo decide o `reason`, e só se a operação o documenta. */
export function conflictFrom(
  body: unknown,
  allowed: readonly ResourceConflictReason[],
): ResourceError {
  if (!isRecord(body) || !isRecord(body.error)) return { kind: 'conflict' }
  const code = body.error.code
  const reason = allowed.find((item) => item === code)
  return reason ? { kind: 'conflict', reason } : { kind: 'conflict' }
}

export function resourceErrorFrom(
  response: Response,
  body: unknown,
  map: StatusMap,
  allowedConflicts: readonly ResourceConflictReason[] = [],
): { ok: false; error: ResourceError } {
  const kind = map[response.status]
  if (kind === 'conflict') return resourceFailure(conflictFrom(body, allowedConflicts))
  return resourceFailure({ kind: kind ?? 'unexpected' })
}

/** Resposta de um único recurso: status esperado, tradução e id igual ao pedido (quando há). */
export function singleResult<T extends { id: string }>(
  { data, error, response }: { data?: unknown; error?: unknown; response: Response },
  expected: number,
  map: StatusMap,
  convert: (value: unknown) => T | null,
  conflicts: readonly ResourceConflictReason[],
  expectedId?: string,
): ResourceResult<T> {
  if (response.status !== expected) return resourceErrorFrom(response, error, map, conflicts)
  const value = convert(data)
  if (!value || (expectedId !== undefined && value.id !== expectedId)) return unexpected()
  return { ok: true, value }
}
