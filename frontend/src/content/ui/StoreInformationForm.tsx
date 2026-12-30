'use client'

import { useState, type FormEvent } from 'react'
import { useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { Field } from '../../shared/ui/Field'
import { buttonClass, fieldHintClass, formErrorClass } from '../../shared/ui/styles'
import { useFocusInvalid } from '../../orders/ui/useFocusInvalid'
import { sameContent } from '../domain/contentDiff'
import {
  draftFrom,
  toStoreInformationInput,
  validateStoreInformationDraft,
  type StoreInformation,
  type StoreInformationDraft,
  type StoreInformationErrors,
  type StoreInformationInput,
} from '../domain/storeInformation'
import { FORM_CLASS, GROUP_CLASS, GROUP_TITLE_CLASS } from './contentStyles'
import { INFORMATION_FIELDS, type FieldSpec } from './storeInformationFields'

export function StoreInformationForm({
  saved,
  busy,
  message,
  onSave,
  onDirtyChange,
}: {
  saved: StoreInformation | null
  busy: boolean
  message: string | null
  /** Resolve o rascunho gravado, ou `null` se não gravou. */
  onSave: (input: StoreInformationInput) => Promise<StoreInformation | null>
  onDirtyChange: (dirty: boolean) => void
}) {
  const [draft, setDraft] = useState(() => draftFrom(saved))
  const [errors, setErrors] = useState<StoreInformationErrors>({})
  const { formRef, reject } = useFocusInvalid()
  const dirty = !sameContent(draft, draftFrom(saved))
  useUnsavedChanges(dirty)

  function change(key: keyof StoreInformationDraft, value: string) {
    const next = { ...draft, [key]: value }
    setDraft(next)
    onDirtyChange(!sameContent(next, draftFrom(saved)))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const found = validateStoreInformationDraft(draft)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      reject()
      return
    }
    const stored = await onSave(toStoreInformationInput(draft))
    if (stored) {
      setDraft(draftFrom(stored))
      onDirtyChange(false)
    }
  }

  const field = ({ key, label, limit, hint, multiline }: FieldSpec) => (
    <Field
      key={key}
      label={label}
      value={draft[key]}
      onChange={(value) => change(key, value)}
      error={errors[key]}
      maxLength={limit}
      hint={hint}
      multiline={multiline}
    />
  )

  return (
    <form ref={formRef} className={FORM_CLASS} noValidate onSubmit={(event) => void submit(event)}>
      {INFORMATION_FIELDS.map((group) =>
        group.title ? (
          <fieldset key={group.title} className={GROUP_CLASS}>
            <legend className={GROUP_TITLE_CLASS}>{group.title}</legend>
            {group.note && <p className={fieldHintClass}>{group.note}</p>}
            {group.fields.map(field)}
          </fieldset>
        ) : (
          group.fields.map(field)
        ),
      )}
      {message && (
        <p className={formErrorClass} role="alert">
          {message}
        </p>
      )}
      <button
        type="submit"
        className={`${buttonClass({ variant: 'primary' })} self-start`}
        disabled={busy}
        aria-busy={busy || undefined}
      >
        Salvar rascunho
      </button>
    </form>
  )
}
