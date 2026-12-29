'use client'

import { useEffect, useState } from 'react'
import { useAppDispatch } from '../../store/hooks'
import { loadContentImage, type ImageSource } from '../application/imageThunks'
import { releaseContentImageUrl } from '../application/imageUrls'
import type { ContentImage } from '../domain/publication'

export type ContentImagePreview =
  | { status: 'none' }
  | { status: 'loading' }
  | { status: 'ready'; url: string }
  | { status: 'failed' }

/**
 * Object URL da imagem do rascunho, revogada ao trocar a imagem, ao desmontar e na troca de loja
 * (o download descartado não cria URL e a tela é remontada).
 */
export function useContentImageUrl(
  source: ImageSource,
  image: ContentImage | null,
): ContentImagePreview {
  const dispatch = useAppDispatch()
  const owner = source.owner
  const id = source.owner === 'banner' ? source.id : ''
  const key = image ? `${owner}:${id}:${image.id}` : null
  const [loaded, setLoaded] = useState<{ key: string; url: string | null } | null>(null)

  useEffect(() => {
    if (!key) return
    let active = true
    let created: string | null = null
    const target: ImageSource = owner === 'banner' ? { owner, id } : { owner }
    void dispatch(loadContentImage(target)).then((result) => {
      if (loadContentImage.fulfilled.match(result)) {
        if (!active) {
          dispatch(releaseContentImageUrl(result.payload))
          return
        }
        created = result.payload
        setLoaded({ key, url: created })
      } else if (active && !result.meta.discarded) {
        setLoaded({ key, url: null })
      }
    })
    return () => {
      active = false
      if (created) dispatch(releaseContentImageUrl(created))
    }
  }, [key, owner, id, dispatch])

  if (!key) return { status: 'none' }
  if (loaded?.key !== key) return { status: 'loading' }
  return loaded.url ? { status: 'ready', url: loaded.url } : { status: 'failed' }
}
