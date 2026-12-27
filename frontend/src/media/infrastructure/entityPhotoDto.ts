// Tradução do campo `photo` de produtos e materiais. Violação do contrato devolve `undefined`.
import { isRecord } from '../../catalog/infrastructure/catalogHttp'
import { isPhotoContentType, MAX_PHOTO_BYTES } from '../../catalog/domain/variantPhoto'
import type { EntityPhoto } from '../domain/entityPhoto'

const isSize = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= MAX_PHOTO_BYTES

/** `{ content_type, size_bytes, updated_at }` → foto; outro formato → `null`. */
export function toEntityPhoto(value: unknown): EntityPhoto | null {
  if (
    !isRecord(value) ||
    !isPhotoContentType(value.content_type) ||
    !isSize(value.size_bytes) ||
    typeof value.updated_at !== 'string' ||
    Number.isNaN(Date.parse(value.updated_at))
  ) {
    return null
  }
  return {
    contentType: value.content_type,
    sizeBytes: value.size_bytes,
    updatedAt: value.updated_at,
  }
}

/**
 * Campo `photo`, sempre presente no recurso: `null` (sem foto) ou os metadados. Campo ausente ou
 * fora do formato → `undefined`, e a resposta inteira vira `unexpected`.
 */
export function toPhotoField(value: unknown): EntityPhoto | null | undefined {
  if (value === null) return null
  return toEntityPhoto(value) ?? undefined
}
