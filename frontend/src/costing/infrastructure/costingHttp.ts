// Peças comuns ao gateway HTTP de custeio: mapa de status por operação e leitura do código
// refinado de `409` (contracts/costing-gateway.md). Nada é registrado em log.
import { COMMON_ERRORS, isRecord, type StatusMap } from '../../catalog/infrastructure/catalogHttp'
import type { CostingConflictCode, CostingError } from '../domain/costingError'

export { isRecord }

export type CostingResult<T> = { ok: true; value: T } | { ok: false; error: CostingError }

export const costingFailure = (error: CostingError): { ok: false; error: CostingError } => ({
  ok: false,
  error,
})

export const unexpected = () => costingFailure({ kind: 'unexpected' })

export async function attempt<T>(run: () => Promise<CostingResult<T>>): Promise<CostingResult<T>> {
  try {
    return await run()
  } catch (error) {
    // Falha de transporte do fetch é TypeError; cancelamento é descartado pelo thunk.
    if (error instanceof TypeError) return costingFailure({ kind: 'network' })
    return unexpected()
  }
}

export const OPERATIONS = [
  'getVariantCost',
  'listStandardCosts',
  'fixStandardCost',
  'getStandardCost',
  'getProductCostSummary',
  'listOverheadRates',
  'getEffectiveOverheadRate',
  'createOverheadRate',
  'cancelOverheadRate',
  'getActualCost',
  'getVariance',
  'listOrderCostReport',
  'listVariantCostReport',
] as const
export type CostingOperation = (typeof OPERATIONS)[number]

const VALIDATION: StatusMap = { ...COMMON_ERRORS, 422: 'validation' }
const NOT_FOUND: StatusMap = { ...VALIDATION, 404: 'not_found' }
const WITH_CONFLICT: StatusMap = { ...NOT_FOUND, 409: 'conflict' }

/** Status documentados por operação; qualquer outro (inclusive `429`) vira `unexpected`. */
const STATUS: Record<CostingOperation, StatusMap> = {
  getVariantCost: NOT_FOUND,
  listStandardCosts: NOT_FOUND,
  fixStandardCost: WITH_CONFLICT,
  getStandardCost: NOT_FOUND,
  getProductCostSummary: NOT_FOUND,
  listOverheadRates: VALIDATION,
  getEffectiveOverheadRate: VALIDATION,
  createOverheadRate: { ...VALIDATION, 409: 'conflict' },
  cancelOverheadRate: WITH_CONFLICT,
  getActualCost: { ...COMMON_ERRORS, 404: 'not_found', 409: 'conflict' },
  getVariance: { ...COMMON_ERRORS, 404: 'not_found', 409: 'conflict' },
  listOrderCostReport: VALIDATION,
  listVariantCostReport: VALIDATION,
}

/** Códigos de `409` documentados por operação (contracts/costing-gateway.md). */
const CONFLICT_CODES: Partial<Record<CostingOperation, readonly CostingConflictCode[]>> = {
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

/**
 * Erro da resposta: o status decide o `kind`; em `409` só o `error.code` documentado naquela
 * operação vira `code`. A mensagem da API nunca é guardada: o painel usa textos próprios.
 */
export function costingErrorFrom(
  response: Response,
  body: unknown,
  operation: CostingOperation,
): { ok: false; error: CostingError } {
  const kind = STATUS[operation][response.status] ?? 'unexpected'
  if (kind !== 'conflict') return costingFailure({ kind })
  if (!isRecord(body) || !isRecord(body.error)) return costingFailure({ kind })
  const raw = body.error.code
  const code = CONFLICT_CODES[operation]?.find((item) => item === raw)
  return costingFailure(code ? { kind, code } : { kind })
}
