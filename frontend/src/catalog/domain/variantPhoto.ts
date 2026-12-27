// Fotos da variante. Sem dependência de React, Next, Redux ou HTTP.

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export type PhotoContentType = (typeof PHOTO_TYPES)[number]

/** 5 MiB, como no contrato; o backend decide pela assinatura do arquivo. */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024
export const MAX_PHOTOS = 20

export interface VariantPhoto {
  readonly id: string
  readonly variantId: string
  readonly contentType: PhotoContentType
  readonly sizeBytes: number
  /** 0 é a foto principal. */
  readonly position: number
  readonly createdAt: string
}

export type PhotoFileError = 'unsupported_type' | 'too_large' | 'empty'

export const isPhotoContentType = (value: unknown): value is PhotoContentType =>
  typeof value === 'string' && (PHOTO_TYPES as readonly string[]).includes(value)

/** Orientação antes do envio: tipo e tamanho declarados pelo navegador. */
export function photoFileError(file: { type: string; size: number }): PhotoFileError | null {
  if (!isPhotoContentType(file.type)) return 'unsupported_type'
  if (file.size === 0) return 'empty'
  if (file.size > MAX_PHOTO_BYTES) return 'too_large'
  return null
}

export const canAddPhoto = (count: number): boolean => count < MAX_PHOTOS

const ordered = (photos: readonly VariantPhoto[]) =>
  [...photos].sort((a, b) => a.position - b.position).map((photo) => photo.id)

/** Nova ordem com a foto deslocada uma casa (`-1` antes, `1` depois). */
export function movePhoto(photos: readonly VariantPhoto[], id: string, step: -1 | 1): string[] {
  const ids = ordered(photos)
  const index = ids.indexOf(id)
  const target = index + step
  if (index < 0 || target < 0 || target >= ids.length) return ids
  ;[ids[index], ids[target]] = [ids[target], ids[index]]
  return ids
}

/** Nova ordem com a foto no início (principal). */
export function makeMainPhoto(photos: readonly VariantPhoto[], id: string): string[] {
  const ids = ordered(photos)
  return ids.includes(id) ? [id, ...ids.filter((other) => other !== id)] : ids
}
