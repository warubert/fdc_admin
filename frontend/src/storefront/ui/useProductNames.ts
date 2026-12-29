'use client'

import { useEffect, useRef } from 'react'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadProductNames } from '../application/productNameThunks'
import { selectProductNames } from '../state/storefrontSelectors'

export const UNKNOWN_PRODUCT = 'Produto fora da vitrine'

/**
 * Nomes dos produtos referenciados: ao abrir, lê todos (a visibilidade pode ter mudado); depois,
 * só os que ainda não têm entrada.
 */
export function useProductNames(ids: readonly string[]) {
  const dispatch = useAppDispatch()
  const { entries } = useAppSelector(selectProductNames)
  const requested = useRef(new Set<string>())
  const key = ids.join('|')

  useEffect(() => {
    const missing = (key ? key.split('|') : []).filter((id) => !requested.current.has(id))
    if (missing.length === 0) return
    missing.forEach((id) => requested.current.add(id))
    void dispatch(loadProductNames({ ids: missing }))
  }, [key, dispatch])

  return (id: string) => {
    const entry = entries[id]
    if (!entry) return { name: 'Carregando produto…', visible: true }
    return { name: entry.name ?? UNKNOWN_PRODUCT, visible: entry.visible }
  }
}
