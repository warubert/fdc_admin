'use client'

import { ImageIcon, ImageOff } from 'lucide-react'
import type { EntityPhoto, PhotoOwner } from '../domain/entityPhoto'
import {
  ENTITY_PHOTO_FAILED,
  ENTITY_PHOTO_LOADING,
  NO_PHOTO,
  photoAltText,
} from './entityPhotoMessages'
import { useEntityPhotoUrl } from './useEntityPhotoUrl'

export interface PhotoThumbnailProps {
  owner: PhotoOwner
  id: string
  photo: EntityPhoto | null
  /** Nome do produto ou material, para o texto alternativo. */
  name: string
}

/** Miniatura quadrada da foto nas listas; sem foto, um ícone neutro. */
export function PhotoThumbnail({ owner, id, photo, name }: PhotoThumbnailProps) {
  const image = useEntityPhotoUrl(owner, id, photo)
  return (
    <span
      className="grid size-10 shrink-0 place-items-center overflow-hidden rounded border border-line bg-canvas text-muted"
      aria-busy={image.status === 'loading'}
    >
      {image.status === 'ready' ? (
        // Object URL de conteúdo autenticado: o otimizador de imagens do Next não se aplica.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image.url} alt={photoAltText(name)} className="size-full object-cover" />
      ) : image.status === 'failed' ? (
        <>
          <ImageOff size={16} aria-hidden="true" />
          <span className="sr-only">{ENTITY_PHOTO_FAILED}</span>
        </>
      ) : image.status === 'loading' ? (
        <span className="sr-only">{ENTITY_PHOTO_LOADING}</span>
      ) : (
        <>
          <ImageIcon size={16} aria-hidden="true" />
          <span className="sr-only">{NO_PHOTO}</span>
        </>
      )}
    </span>
  )
}
