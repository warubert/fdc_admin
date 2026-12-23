// Peças comuns ao gateway HTTP de valorização: mapa de status por operação e leitura do código de
// `409` (contracts/valuation-gateway.md). Nada é registrado em log.
import { COMMON_ERRORS, isRecord, type StatusMap } from '../../catalog/infrastructure/catalogHttp'
import type { ValuationError } from '../domain/valuationError'

export { isRecord }

export type ValuationResult<T> = { ok: true; value: T } | { ok: false; error: ValuationError }

export const valuationFailure = (error: ValuationError): { ok: false; error: ValuationError } => ({
  ok: false,
  error,
})

export const unexpected = () => valuationFailure({ kind: 'unexpected' })

export async function attempt<T>(
  run: () => Promise<ValuationResult<T>>,
): Promise<ValuationResult<T>> {
  try {
    return await run()
  } catch (error) {
    // Falha de transporte do fetch é TypeError; cancelamento é descartado pelo thunk.
    if (error instanceof TypeError) return valuationFailure({ kind: 'network' })
    return unexpected()
  }
}

export const OPERATIONS = [
  'listValuation',
  'getItemValuation',
  'listValuationEntries',
  'openingValuation',
  'revalue',
] as const
export type ValuationOperation = (typeof OPERATIONS)[number]

const NOT_FOUND: StatusMap = { ...COMMON_ERRORS, 404: 'not_found' }
const WRITE: StatusMap = { ...NOT_FOUND, 409: 'conflict', 422: 'validation' }

/** Status documentados por operação; qualquer outro (inclusive `429`) vira `unexpected`. */
const STATUS: Record<ValuationOperation, StatusMap> = {
  listValuation: { ...COMMON_ERRORS, 422: 'validation' },
  getItemValuation: NOT_FOUND,
  listValuationEntries: { ...NOT_FOUND, 422: 'validation' },
  openingValuation: WRITE,
  revalue: WRITE,
}

/**
 * Erro da resposta: o status decide o `kind`; em `409` o `error.code` recebido (texto não vazio)
 * é guardado em `code`. A mensagem da API (em inglês) nunca é guardada.
 */
export function valuationErrorFrom(
  response: Response,
  body: unknown,
  operation: ValuationOperation,
): { ok: false; error: ValuationError } {
  const kind = STATUS[operation][response.status] ?? 'unexpected'
  if (kind !== 'conflict') return valuationFailure({ kind })
  if (!isRecord(body) || !isRecord(body.error)) return valuationFailure({ kind })
  const code = body.error.code
  if (typeof code !== 'string' || code === '') return valuationFailure({ kind })
  return valuationFailure({ kind, code })
}
