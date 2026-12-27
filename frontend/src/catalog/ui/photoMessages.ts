// Textos da galeria de fotos da variante. Sem dependência de React e sem texto do servidor.
import type { CatalogError } from '../domain/category'
import { MAX_PHOTOS, type PhotoFileError } from '../domain/variantPhoto'
import { commonMutationMessage, general } from './productMessages'

export const PHOTOS_EMPTY = 'Nenhuma foto. A primeira enviada será a principal.'
export const PHOTOS_LOADING = 'Carregando fotos…'
export const PHOTO_LOADING = 'Carregando imagem…'
export const PHOTO_FAILED = 'Não foi possível carregar a imagem.'
export const PHOTO_LIMIT = `Limite de ${MAX_PHOTOS} fotos atingido. Remova uma para enviar outra.`
export const PHOTO_HINT = 'JPEG, PNG ou WebP, até 5 MiB. A primeira foto é a principal.'

export const PHOTO_SUCCESS = {
  uploaded: 'Foto enviada.',
  reordered: 'Ordem das fotos salva.',
  removed: 'Foto removida.',
} as const

export const photoCount = (count: number) => `${count} de ${MAX_PHOTOS} fotos`

export const photoAlt = (position: number, sku: string) =>
  `Foto ${position + 1} de ${sku}${position === 0 ? ' (principal)' : ''}`

export const PHOTO_FILE_ERRORS: Record<PhotoFileError, string> = {
  unsupported_type: 'Use uma imagem JPEG, PNG ou WebP.',
  too_large: 'A foto precisa ter até 5 MiB.',
  empty: 'O arquivo está vazio.',
}

/** Falha ao enviar, pelo tipo e pelo motivo do servidor. */
export function photoUploadMessage(error: CatalogError) {
  if (error.reason === 'photo_limit_reached') {
    return general('A variante já tem 20 fotos. Remova uma para enviar outra.')
  }
  if (error.reason === 'unsupported_photo_type') {
    return general('O servidor não reconheceu a imagem. Use JPEG, PNG ou WebP.')
  }
  if (error.reason === 'photo_too_large') return general('A foto passa do limite de 5 MiB.')
  if (error.kind === 'validation') return general('O servidor recusou o arquivo.')
  if (error.kind === 'conflict') return general('A variante já tem 20 fotos.')
  if (error.kind === 'not_found') return general('Esta variante não está mais disponível.')
  return commonMutationMessage(
    error,
    'Não foi possível confirmar se a foto foi enviada. Confira a galeria antes de tentar de novo.',
  )
}

/** Falha ao reordenar ou remover; a galeria é recarregada para conferência. */
export function photoChangeMessage(error: CatalogError, operation: 'reorder' | 'remove') {
  if (error.kind === 'validation' || error.kind === 'not_found') {
    return general('A galeria mudou desde que foi carregada. Confira a ordem e tente de novo.')
  }
  return commonMutationMessage(
    error,
    operation === 'reorder'
      ? 'Não foi possível confirmar se a ordem foi salva. Confira a galeria.'
      : 'Não foi possível confirmar se a foto foi removida. Confira a galeria.',
  )
}
