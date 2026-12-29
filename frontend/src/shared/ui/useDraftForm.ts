'use client'

import { useState, type FormEvent } from 'react'
import { sameContent } from '../../content/domain/contentDiff'
import { useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { useFocusInvalid } from '../../orders/ui/useFocusInvalid'

/**
 * Rascunho de formulário: erros do domínio, foco no primeiro inválido, alterações não salvas e a
 * base trocada pelo que o servidor gravou.
 */
export function useDraftForm<D extends object>(
  initial: D,
  validate: (draft: D) => Partial<Record<keyof D, string>>,
) {
  const [base, setBase] = useState(initial)
  const [draft, setDraft] = useState(initial)
  const [errors, setErrors] = useState<Partial<Record<keyof D, string>>>({})
  const { formRef, reject } = useFocusInvalid()
  const dirty = !sameContent(draft, base)
  useUnsavedChanges(dirty)

  const set = <K extends keyof D>(key: K, value: D[K]) =>
    setDraft((current) => ({ ...current, [key]: value }))

  /** `save` resolve o rascunho gravado, ou `null` se não gravou. */
  async function submit(event: FormEvent, save: (draft: D) => Promise<D | null>) {
    event.preventDefault()
    const found = validate(draft)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      reject()
      return
    }
    const stored = await save(draft)
    if (stored) {
      setBase(stored)
      setDraft(stored)
    }
  }

  return { draft, set, errors, dirty, submit, formRef }
}
