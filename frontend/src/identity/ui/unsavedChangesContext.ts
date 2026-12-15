'use client'

import { createContext, useContext, useEffect, useId } from 'react'

export interface UnsavedChangesContextValue {
  setDirty(id: string, dirty: boolean): void
  /** Resolve `true` se não houver alterações não salvas ou se a pessoa confirmar o descarte. */
  confirmDiscard(): Promise<boolean>
}

export const UnsavedChangesContext = createContext<UnsavedChangesContextValue>({
  setDirty: () => {},
  confirmDiscard: () => Promise.resolve(true),
})

/** Registra o formulário como sujo enquanto `isDirty` for verdadeiro. */
export function useUnsavedChanges(isDirty: boolean) {
  const { setDirty } = useContext(UnsavedChangesContext)
  const id = useId()
  useEffect(() => {
    setDirty(id, isDirty)
    return () => setDirty(id, false)
  }, [id, isDirty, setDirty])
}

export function useConfirmDiscard() {
  return useContext(UnsavedChangesContext).confirmDiscard
}
