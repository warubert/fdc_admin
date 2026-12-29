// Erros das operações de conteúdo (research R8). Sem dependência de React, Next, Redux ou HTTP.
import type { CatalogErrorKind } from '../../catalog/domain/category'

export type ContentErrorReason =
  | 'store_information_draft_missing'
  | 'page_slug_taken'
  | 'page_slug_locked'
  | 'content_published'
  | 'invalid_transition'
  | 'banner_image_required'
  | 'photo_too_large'
  | 'unsupported_photo_type'

export interface ContentError {
  readonly kind: CatalogErrorKind
  readonly reason?: ContentErrorReason
  readonly retryAfterSeconds?: number
  /** Instante (ms) até o qual os envios ficam bloqueados por um `429`. */
  readonly retryUntil?: number
}
