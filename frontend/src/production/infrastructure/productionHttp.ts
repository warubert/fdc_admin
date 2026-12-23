// Peças comuns ao gateway HTTP de produção: mapa de status por operação e leitura do código
// refinado de `409` (contracts/production-gateway.md). Nada é registrado em log.
import { isRecord } from '../../catalog/infrastructure/catalogHttp'
import type { ProductionConflictCode, ProductionError } from '../domain/productionError'

export { isRecord }

export type ProductionResult<T> = { ok: true; value: T } | { ok: false; error: ProductionError }

export const productionFailure = (
  error: ProductionError,
): { ok: false; error: ProductionError } => ({
  ok: false,
  error,
})

export const unexpected = () => productionFailure({ kind: 'unexpected' })

export async function attempt<T>(
  run: () => Promise<ProductionResult<T>>,
): Promise<ProductionResult<T>> {
  try {
    return await run()
  } catch (error) {
    // Falha de transporte do fetch é TypeError; cancelamento é descartado pelo thunk.
    if (error instanceof TypeError) return productionFailure({ kind: 'network' })
    return unexpected()
  }
}

const RECORD_OPERATIONS = ['Consumption', 'Loss', 'Labor', 'Machine', 'Scrap'] as const

export const OPERATIONS = [
  'listOrders',
  'getOrder',
  'createOrder',
  'updateOrder',
  'refreshSpecification',
  'planOrder',
  'getAvailability',
  'releaseOrder',
  'cancelOrder',
  'startOrder',
  'pauseOrder',
  'resumeOrder',
  'operationTransition',
  'listRecords',
  ...RECORD_OPERATIONS.map((name) => `create${name}` as const),
  ...RECORD_OPERATIONS.map((name) => `reverse${name}` as const),
  'getMaterialUsage',
  'listOutputs',
  'createOutput',
  'reverseOutput',
  'completeOrder',
  'closeOrder',
  'listOutputReport',
] as const
export type ProductionOperation = (typeof OPERATIONS)[number]

const TRANSITION: readonly ProductionConflictCode[] = ['invalid_transition']
const KEY: ProductionConflictCode = 'idempotency_key_reused'
const NOT_IN_PROGRESS: ProductionConflictCode = 'order_not_in_progress'
const REVERSE: readonly ProductionConflictCode[] = [KEY, NOT_IN_PROGRESS, 'already_reversed']

/** Códigos de `409` documentados por operação (contracts/production-gateway.md). */
export const CONFLICT_CODES: Partial<
  Record<ProductionOperation, readonly ProductionConflictCode[]>
> = {
  createOrder: ['archived_variant', 'no_current_specification', KEY],
  updateOrder: ['invalid_transition', 'stale_revision'],
  refreshSpecification: [
    'invalid_transition',
    'stale_revision',
    'archived_variant',
    'no_current_specification',
  ],
  planOrder: [
    'invalid_transition',
    'stale_revision',
    'archived_variant',
    'specification_not_current',
  ],
  getAvailability: ['not_planned'],
  releaseOrder: [
    'invalid_transition',
    'archived_variant',
    'inactive_reference',
    'no_standard_cost',
    'insufficient_availability',
  ],
  cancelOrder: TRANSITION,
  startOrder: TRANSITION,
  pauseOrder: TRANSITION,
  resumeOrder: TRANSITION,
  closeOrder: TRANSITION,
  operationTransition: [NOT_IN_PROGRESS, 'invalid_transition'],
  createConsumption: [
    KEY,
    NOT_IN_PROGRESS,
    'inactive_reference',
    'reason_required',
    'insufficient_availability',
  ],
  createLoss: [KEY, NOT_IN_PROGRESS, 'inactive_reference', 'insufficient_availability'],
  createLabor: [KEY, NOT_IN_PROGRESS, 'operation_not_started', 'inactive_reference'],
  createMachine: [
    KEY,
    NOT_IN_PROGRESS,
    'operation_not_started',
    'inactive_reference',
    'machine_not_in_work_center',
  ],
  createScrap: [KEY, NOT_IN_PROGRESS],
  reverseConsumption: [...REVERSE, 'inactive_reference'],
  reverseLoss: [...REVERSE, 'inactive_reference'],
  reverseLabor: REVERSE,
  reverseMachine: REVERSE,
  reverseScrap: REVERSE,
  createOutput: [NOT_IN_PROGRESS, 'output_exceeds_planned', 'operations_not_completed', KEY],
  reverseOutput: [NOT_IN_PROGRESS, 'already_reversed', 'insufficient_stock', KEY],
  completeOrder: [NOT_IN_PROGRESS, 'operations_not_completed'],
}

const COMMON: Partial<Record<number, ProductionError['kind']>> = {
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not_found',
  422: 'validation',
  503: 'unavailable',
}

function retryAfterOf(response: Response): number | null {
  const raw = response.headers.get('Retry-After')
  return raw !== null && /^\d{1,6}$/.test(raw.trim()) ? +raw.trim() : null
}

/**
 * Erro da resposta: o status decide o `kind`; em `409` só o `error.code` documentado naquela
 * operação vira `code`. A mensagem da API nunca é guardada: o painel usa textos próprios.
 */
export function productionErrorFrom(
  response: Response,
  body: unknown,
  operation: ProductionOperation,
): { ok: false; error: ProductionError } {
  if (response.status === 429) {
    return productionFailure({
      kind: 'unavailable',
      rateLimited: true,
      retryAfter: retryAfterOf(response),
    })
  }
  const codes = CONFLICT_CODES[operation]
  if (response.status === 409) {
    if (!codes) return unexpected()
    if (!isRecord(body) || !isRecord(body.error)) return productionFailure({ kind: 'conflict' })
    const raw = (body.error as Record<string, unknown>).code
    const code = codes.find((item) => item === raw)
    return productionFailure(code ? { kind: 'conflict', code } : { kind: 'conflict' })
  }
  // O relatório de produção não documenta `404`.
  if (response.status === 404 && operation === 'listOutputReport') return unexpected()
  return productionFailure({ kind: COMMON[response.status] ?? 'unexpected' })
}
