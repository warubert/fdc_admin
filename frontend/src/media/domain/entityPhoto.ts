// Foto opcional e única de um produto ou de um material (ADR-027, R8). Sem dependência de
// React, Next, Redux ou HTTP.
import type { PhotoContentType } from '../../catalog/domain/variantPhoto'

/** Dono da foto; cada um tem a própria rota `.../photo` no backend. */
export type PhotoOwner = 'product' | 'material'

/** Metadados da foto atual; o conteúdo é baixado à parte, com o token. */
export interface EntityPhoto {
  readonly contentType: PhotoContentType
  readonly sizeBytes: number
  /** Instante UTC do envio da foto atual. */
  readonly updatedAt: string
}

/**
 * Identifica a versão da imagem a exibir. A URL do conteúdo não muda quando a foto é trocada,
 * então a chave inclui o instante do envio; `null` quando não há foto (nada a baixar).
 */
export function photoKey(id: string, photo: EntityPhoto | null): string | null {
  return photo ? `${id}@${photo.updatedAt}` : null
}
