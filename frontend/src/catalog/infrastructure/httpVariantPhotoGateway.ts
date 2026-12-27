import { createAuthorizedClient } from '../../api/client'
import type { paths as CatalogPaths } from '../../api/generated/catalog'
import type { CredentialStore } from '../../identity/application/ports'
import type { Result, VariantPhotoGateway } from '../application/ports'
import type { PhotoErrorReason } from '../domain/category'
import { isPhotoContentType, type VariantPhoto } from '../domain/variantPhoto'
import {
  attempt,
  COMMON_ERRORS,
  errorFrom,
  errorWithCode,
  failure,
  isRecord,
  noContent,
  type StatusMap,
} from './catalogHttp'

export interface HttpVariantPhotoGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

const READ_ERRORS: StatusMap = { ...COMMON_ERRORS, 404: 'not_found' }
const UPLOAD_ERRORS: StatusMap = { ...READ_ERRORS, 409: 'conflict', 422: 'validation' }
const REORDER_ERRORS: StatusMap = { ...READ_ERRORS, 422: 'validation' }
const UPLOAD_REASONS: ReadonlySet<PhotoErrorReason> = new Set<PhotoErrorReason>([
  'photo_limit_reached',
  'unsupported_photo_type',
  'photo_too_large',
])

const COLLECTION = '/api/v1/admin/catalog/variants/{variant_id}/photos'
const ITEM = '/api/v1/admin/catalog/variants/{variant_id}/photos/{photo_id}'

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

function toPhoto(value: unknown, variantId: string): VariantPhoto | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    value.variant_id !== variantId ||
    !isPhotoContentType(value.content_type) ||
    !isCount(value.size_bytes) ||
    !isCount(value.position) ||
    typeof value.created_at !== 'string' ||
    Number.isNaN(Date.parse(value.created_at))
  ) {
    return null
  }
  return {
    id: value.id,
    variantId,
    contentType: value.content_type,
    sizeBytes: value.size_bytes,
    position: value.position,
    createdAt: value.created_at,
  }
}

/**
 * Fotos da variante sobre o cliente autenticado (token em memória e renovação em `401`). O
 * conteúdo vem como `Blob` e o envio leva o arquivo cru como corpo, sem multipart. Só as
 * consultas são repetidas após renovar a sessão. Nada vai para log.
 */
export function createHttpVariantPhotoGateway(
  options: HttpVariantPhotoGatewayOptions,
): VariantPhotoGateway {
  const client = createAuthorizedClient<CatalogPaths>(options)
  return {
    list: (variantId, signal) =>
      attempt(async (): Promise<Result<VariantPhoto[]>> => {
        const { data, response } = await client.GET(COLLECTION, {
          params: { path: { variant_id: variantId } },
          signal,
        })
        if (response.status !== 200) return errorFrom(response, READ_ERRORS)
        const body: unknown = data
        if (!Array.isArray(body)) return failure({ kind: 'unexpected' })
        const photos = body.map((item) => toPhoto(item, variantId))
        if (photos.some((item) => item === null)) return failure({ kind: 'unexpected' })
        return { ok: true, value: photos as VariantPhoto[] }
      }),

    download: (variantId, photoId, signal) =>
      attempt(async (): Promise<Result<Blob>> => {
        const { data, response } = await client.GET(ITEM, {
          params: { path: { variant_id: variantId, photo_id: photoId } },
          parseAs: 'blob',
          signal,
        })
        if (response.status !== 200) return errorFrom(response, READ_ERRORS)
        return data instanceof Blob ? { ok: true, value: data } : failure({ kind: 'unexpected' })
      }),

    upload: (variantId, file) =>
      attempt(async (): Promise<Result<VariantPhoto>> => {
        const { data, error, response } = await client.POST(COLLECTION, {
          params: { path: { variant_id: variantId } },
          body: file as never,
          bodySerializer: (body: unknown) => body as Blob,
          headers: { 'Content-Type': file.type },
        })
        if (response.status !== 201) {
          return errorWithCode(response, error as unknown, UPLOAD_ERRORS, UPLOAD_REASONS)
        }
        const photo = toPhoto(data as unknown, variantId)
        return photo ? { ok: true, value: photo } : failure({ kind: 'unexpected' })
      }),

    reorder: (variantId, photoIds) =>
      attempt(async () => {
        const { response } = await client.PUT(COLLECTION, {
          params: { path: { variant_id: variantId } },
          body: { photo_ids: [...photoIds] },
        })
        return noContent(response, REORDER_ERRORS)
      }),

    remove: (variantId, photoId) =>
      attempt(async () => {
        const { response } = await client.DELETE(ITEM, {
          params: { path: { variant_id: variantId, photo_id: photoId } },
        })
        return noContent(response, READ_ERRORS)
      }),
  }
}
