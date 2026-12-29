// Peças comuns aos gateways da vitrine (research R8): status, `429`, imagens e conversores.
import {
  COMMON_ERRORS,
  errorCode,
  isRecord,
  type StatusMap,
} from '../../catalog/infrastructure/catalogHttp'
import type { CatalogErrorKind } from '../../catalog/domain/category'
import { parseRetryAfter } from '../../identity/domain/rateLimit'
import type { ContentImage, PublicationTrail, Seo } from '../domain/publication'

export { COMMON_ERRORS, isRecord, type StatusMap }

export const IMAGE_REASONS = ['photo_too_large', 'unsupported_photo_type'] as const

export interface Failure<R extends string> {
  ok: false
  error: { kind: CatalogErrorKind; reason?: R; retryAfterSeconds?: number }
}

/** `429` vira indisponível com a espera; o motivo só vale quando é conhecido para a operação. */
export function contentFailure<R extends string = never>(
  response: Response,
  map: StatusMap,
  body?: unknown,
  known?: ReadonlySet<R>,
): Failure<R> {
  if (response.status === 429) {
    const retryAfterSeconds = parseRetryAfter(response.headers.get('Retry-After'))
    return { ok: false, error: { kind: 'unavailable', retryAfterSeconds } }
  }
  const kind = map[response.status] ?? 'unexpected'
  const reason = known && kind !== 'unexpected' ? errorCode(body, known) : undefined
  return { ok: false, error: reason ? { kind, reason } : { kind } }
}

export const unexpected = { ok: false, error: { kind: 'unexpected' } } as const

/** Falha de transporte do `fetch` é `TypeError`; cancelamento é descartado pelo thunk. */
export async function guard<T>(
  run: () => Promise<T>,
): Promise<T | { ok: false; error: { kind: 'network' | 'unexpected' } }> {
  try {
    return await run()
  } catch (error) {
    return { ok: false, error: { kind: error instanceof TypeError ? 'network' : 'unexpected' } }
  }
}

interface Reply {
  data?: unknown
  error?: unknown
  response: Response
}

/** Sucesso com o status esperado e o corpo convertido; corpo fora do contrato é inesperado. */
export function parsed<T, R extends string = never>(
  reply: Reply,
  status: number,
  parse: (data: unknown) => T | null,
  map: StatusMap,
  known?: ReadonlySet<R>,
) {
  if (reply.response.status !== status) {
    return contentFailure(reply.response, map, reply.error, known)
  }
  const value = parse(reply.data)
  return value === null ? unexpected : ({ ok: true, value } as const)
}

export function empty<R extends string = never>(
  reply: Reply,
  map: StatusMap,
  known?: ReadonlySet<R>,
) {
  return reply.response.status === 204
    ? ({ ok: true, value: undefined } as const)
    : contentFailure(reply.response, map, reply.error, known)
}

export const parseBlob = (data: unknown): Blob | null => (data instanceof Blob ? data : null)

/** `{ items: [...] }` em que todos os itens são válidos. */
export const parseItems =
  <T>(parse: (item: unknown) => T | null) =>
  (data: unknown): T[] | null => {
    if (!isRecord(data) || !Array.isArray(data.items)) return null
    const items = data.items.map(parse)
    return items.every((item) => item !== null) ? (items as T[]) : null
  }

export const isText = (value: unknown): value is string => typeof value === 'string'
export const isInt = (value: unknown): value is number => Number.isSafeInteger(value)
export const isNullableText = (value: unknown): value is string | null | undefined =>
  value === null || value === undefined || typeof value === 'string'
export const isNullableInt = (value: unknown): value is number | null =>
  value === null || Number.isSafeInteger(value)

const IMAGE_TYPES: ReadonlySet<unknown> = new Set(['image/jpeg', 'image/png', 'image/webp'])

export function parseImage(data: unknown): ContentImage | null {
  if (!isRecord(data)) return null
  const { id, content_type: type, size_bytes: size, uploaded_at: at } = data
  if (!isText(id) || !IMAGE_TYPES.has(type) || !isInt(size) || !isInt(at)) return null
  return {
    id,
    contentType: type as ContentImage['contentType'],
    sizeBytes: size,
    uploadedAt: at,
  }
}

export function parseSeo(data: unknown): Seo | null {
  if (data === undefined || data === null) return { title: null, description: null }
  if (!isRecord(data) || !isNullableText(data.title) || !isNullableText(data.description)) {
    return null
  }
  return { title: data.title ?? null, description: data.description ?? null }
}

export function parseTrail(data: Record<string, unknown>): PublicationTrail | null {
  const {
    published_at: publishedAt,
    published_by_user_id: publishedByUserId,
    unpublished_at: unpublishedAt,
    unpublished_by_user_id: unpublishedByUserId,
  } = data
  if (!isNullableInt(publishedAt) || !isNullableInt(unpublishedAt)) return null
  if (!isNullableText(publishedByUserId) || !isNullableText(unpublishedByUserId)) return null
  return {
    publishedAt,
    publishedByUserId: publishedByUserId ?? null,
    unpublishedAt,
    unpublishedByUserId: unpublishedByUserId ?? null,
  }
}

/** Envio do arquivo cru como corpo, sem multipart. */
export { rawBody } from '../../shared/infrastructure/rawBody'
