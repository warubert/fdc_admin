// Peças comuns aos gateways HTTP do catálogo: tradução de status e de falhas de transporte.
import type { CatalogError, CatalogErrorKind, CatalogErrorReason } from '../domain/category'
import type { Result } from '../application/ports'

/** Status documentados por operação; qualquer outro vira `unexpected`. */
export type StatusMap = Partial<Record<number, CatalogErrorKind>>

export const COMMON_ERRORS: StatusMap = {
  401: 'unauthorized',
  403: 'forbidden',
  503: 'unavailable',
}

export const failure = (error: CatalogError): { ok: false; error: CatalogError } => ({
  ok: false,
  error,
})

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

export const errorFrom = (response: Response, map: StatusMap) =>
  failure({ kind: map[response.status] ?? 'unexpected' })

export async function attempt<T>(run: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await run()
  } catch (error) {
    // Falha de transporte do fetch é TypeError; cancelamento é descartado pelo thunk.
    if (error instanceof TypeError) return failure({ kind: 'network' })
    return failure({ kind: 'unexpected' })
  }
}

export const noContent = (response: Response, map: StatusMap): Result<void> =>
  response.status === 204 ? { ok: true, value: undefined } : errorFrom(response, map)

/** `201` com `{ id }`; corpo fora do formato vira `unexpected`. */
export function created(data: unknown, response: Response, map: StatusMap): Result<{ id: string }> {
  if (response.status !== 201) return errorFrom(response, map)
  if (!isRecord(data) || typeof data.id !== 'string') return failure({ kind: 'unexpected' })
  return { ok: true, value: { id: data.id } }
}

/** `error.code` do corpo quando está em `known`; ausente, desconhecido ou corpo inválido → `undefined`. */
export function errorCode<R extends CatalogErrorReason>(
  body: unknown,
  known: ReadonlySet<R>,
): R | undefined {
  if (!isRecord(body) || !isRecord(body.error)) return undefined
  const code = body.error.code
  return typeof code === 'string' && (known as ReadonlySet<string>).has(code)
    ? (code as R)
    : undefined
}

/** Erro com o código refinado do corpo quando ele é conhecido; senão só pelo status. */
export function errorWithCode(
  response: Response,
  body: unknown,
  map: StatusMap,
  known: ReadonlySet<CatalogErrorReason>,
) {
  const kind = map[response.status] ?? 'unexpected'
  const reason = kind === 'unexpected' ? undefined : errorCode(body, known)
  return failure(reason ? { kind, reason } : { kind })
}
