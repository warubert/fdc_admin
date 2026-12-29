// Conferência local de imagens da vitrine (ADR-029). O servidor decide pela assinatura do arquivo.
export const MAX_IMAGE_BYTES = 5_242_880

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export type ImageCheck = 'ok' | 'unsupported_type' | 'too_large'

export function checkImageFile(file: { type: string; size: number }): ImageCheck {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) return 'unsupported_type'
  return file.size > MAX_IMAGE_BYTES ? 'too_large' : 'ok'
}
