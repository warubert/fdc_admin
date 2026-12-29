'use client'

import type { ReactNode } from 'react'
import { Field } from '../../shared/ui/Field'
import { buttonClass, formErrorClass } from '../../shared/ui/styles'
import { useDraftForm } from '../../shared/ui/useDraftForm'
import { FORM_CLASS } from '../../content/ui/contentStyles'
import { validateCollectionDraft, type CollectionDraft } from '../domain/collection'
import { COLLECTION_SLUG_LOCKED } from './storefrontContentMessages'

export function CollectionForm({
  initial,
  slugLocked = false,
  slugError,
  message,
  busy,
  submitLabel,
  onSave,
}: {
  initial: CollectionDraft
  slugLocked?: boolean
  slugError?: string
  message: ReactNode
  busy: boolean
  submitLabel: string
  onSave: (draft: CollectionDraft) => Promise<CollectionDraft | null>
}) {
  const { draft, set, errors, submit, formRef } = useDraftForm(initial, validateCollectionDraft)

  return (
    <form
      ref={formRef}
      className={FORM_CLASS}
      noValidate
      onSubmit={(event) => void submit(event, onSave)}
    >
      <Field
        label="Nome"
        maxLength={120}
        value={draft.name}
        onChange={(value) => set('name', value)}
        error={errors.name}
      />
      <Field
        label="Endereço"
        value={draft.slug}
        onChange={(value) => set('slug', value)}
        readOnly={slugLocked}
        error={errors.slug ?? slugError}
        hint={slugLocked ? COLLECTION_SLUG_LOCKED : 'Letras minúsculas, números e hífens.'}
      />
      <Field
        label="Descrição"
        multiline
        maxLength={500}
        value={draft.description}
        onChange={(value) => set('description', value)}
        error={errors.description}
      />
      {message && (
        <div className={formErrorClass} role="alert">
          {message}
        </div>
      )}
      <button
        type="submit"
        className={`${buttonClass({ variant: 'primary' })} self-start`}
        disabled={busy}
        aria-busy={busy || undefined}
      >
        {submitLabel}
      </button>
    </form>
  )
}
