'use client'

import { useState } from 'react'
import { useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { sameOrder } from '../domain/order'

/** Ordem arrastada ainda não salva; volta à do servidor quando ela muda ou é descartada. */
export function useLocalOrder(serverIds: readonly string[]) {
  const [local, setLocal] = useState<{ base: string; ids: string[] } | null>(null)
  const base = serverIds.join('|')
  const ids = local?.base === base ? local.ids : [...serverIds]
  const dirty = !sameOrder(ids, serverIds)
  useUnsavedChanges(dirty)

  return {
    ids,
    dirty,
    reorder: (next: string[]) => setLocal({ base, ids: next }),
    discard: () => setLocal(null),
  }
}
