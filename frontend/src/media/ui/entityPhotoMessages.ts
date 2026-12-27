// Textos da foto do produto e do material. Sem dependência de React e sem texto do servidor.
import type { CatalogError } from '../../catalog/domain/category'
import { commonMutationMessage } from '../../catalog/ui/productMessages'
import type { PhotoOwner } from '../domain/entityPhoto'

export { PHOTO_FILE_ERRORS } from '../../catalog/ui/photoMessages'

export const ENTITY_PHOTO_HINT = 'JPEG, PNG ou WebP, até 5 MiB.'
export const ENTITY_PHOTO_EMPTY = 'Nenhuma foto.'
export const ENTITY_PHOTO_LOADING = 'Carregando foto…'
export const ENTITY_PHOTO_FAILED = 'Não foi possível carregar a foto.'
export const NO_PHOTO = 'Sem foto'

export const ENTITY_PHOTO_SUCCESS = {
  uploaded: 'Foto salva.',
  removed: 'Foto removida.',
} as const

const OWNER_GONE: Record<PhotoOwner, string> = {
  product: 'Este produto não está mais disponível.',
  material: 'Este material não está mais disponível.',
}

export const photoAltText = (name: string) => `Foto de ${name}`

/** Falha ao enviar ou trocar a foto, pelo tipo e pelo motivo do servidor. */
export function entityPhotoUploadMessage(error: CatalogError, owner: PhotoOwner): string {
  if (error.reason === 'unsupported_photo_type') {
    return 'O servidor não reconheceu a imagem. Use JPEG, PNG ou WebP.'
  }
  if (error.reason === 'photo_too_large') return 'A foto passa do limite de 5 MiB.'
  if (error.kind === 'validation') return 'O servidor recusou o arquivo.'
  if (error.kind === 'not_found') return OWNER_GONE[owner]
  return commonMutationMessage(
    error,
    'Não foi possível confirmar se a foto foi salva. Confira a foto antes de tentar de novo.',
  ).text
}

/** Falha ao remover; `404` significa que a foto já não existia (ou o dono sumiu). */
export function entityPhotoRemoveMessage(error: CatalogError): string {
  if (error.kind === 'not_found') return 'A foto já não existia. Confira os dados atualizados.'
  return commonMutationMessage(
    error,
    'Não foi possível confirmar se a foto foi removida. Confira a foto antes de tentar de novo.',
  ).text
}
