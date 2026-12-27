'use client'

import { useEffect, useState } from 'react'
import { useAppDispatch } from '../../store/hooks'
import { loadEntityPhotoUrl, releaseObjectUrls } from '../application/entityPhotoThunks'
import { photoKey, type EntityPhoto, type PhotoOwner } from '../domain/entityPhoto'

export type PhotoImage =
  | { status: 'none' }
  | { status: 'loading' }
  | { status: 'ready'; url: string }
  | { status: 'failed' }

const NONE: PhotoImage = { status: 'none' }
const LOADING: PhotoImage = { status: 'loading' }
const FAILED: PhotoImage = { status: 'failed' }

/**
 * Imagem da foto atual de um produto ou material como object URL. O conteúdo exige o token, então
 * é baixado pelo thunk; a URL é revogada quando a foto muda, ao desmontar e na troca de loja (o
 * download descartado não cria URL). Sem foto, nada é pedido.
 */
export function useEntityPhotoUrl(
  owner: PhotoOwner,
  id: string,
  photo: EntityPhoto | null,
): PhotoImage {
  const dispatch = useAppDispatch()
  const key = photoKey(id, photo)
  const [loaded, setLoaded] = useState<{ key: string; url: string | null } | null>(null)

  useEffect(() => {
    if (!key) return
    let active = true
    let created: string | null = null
    void dispatch(loadEntityPhotoUrl({ owner, id })).then((result) => {
      if (loadEntityPhotoUrl.fulfilled.match(result)) {
        if (!active) {
          dispatch(releaseObjectUrls([result.payload]))
          return
        }
        created = result.payload
        setLoaded({ key, url: result.payload })
      } else if (active && !result.meta.discarded) {
        setLoaded({ key, url: null })
      }
    })
    return () => {
      active = false
      if (created) dispatch(releaseObjectUrls([created]))
    }
  }, [key, owner, id, dispatch])

  if (!key) return NONE
  if (loaded?.key !== key) return LOADING
  return loaded.url ? { status: 'ready', url: loaded.url } : FAILED
}
