'use client'

import { useId, type ReactNode } from 'react'

import { Field } from '../../shared/ui/Field'
import { useDirtyReport } from '../../shared/ui/useDirtyReport'
import { buttonClass, fieldClass, fieldHintClass, formErrorClass } from '../../shared/ui/styles'
import { useDraftForm } from '../../shared/ui/useDraftForm'
import { PAGE_LIMITS, validatePageDraft, type PageDraft } from '../domain/page'
import { SLUG_LOCKED } from './contentMessages'
import { FORM_CLASS } from './contentStyles'

export function PageForm({
  initial,
  slugLocked = false,
  slugError,
  message,
  busy,
  submitLabel,
  onSave,
  onDirtyChange,
}: {
  initial: PageDraft
  slugLocked?: boolean
  /** Recusa do servidor sobre o endereço. */
  slugError?: string
  message: ReactNode
  busy: boolean
  submitLabel: string
  onSave: (draft: PageDraft) => Promise<PageDraft | null>
  onDirtyChange?: (dirty: boolean) => void
}) {
  const { draft, set, errors, dirty, submit, formRef } = useDraftForm(initial, validatePageDraft)
  useDirtyReport(dirty, onDirtyChange)
  const menuHint = useId()
  const field = (key: keyof typeof PAGE_LIMITS, label: string, multiline?: boolean) => (
    <Field
      label={label}
      value={draft[key]}
      onChange={(value) => set(key, value)}
      error={errors[key]}
      maxLength={PAGE_LIMITS[key]}
      multiline={multiline}
    />
  )

  return (
    <form
      ref={formRef}
      className={FORM_CLASS}
      noValidate
      onSubmit={(event) => void submit(event, onSave)}
    >
      <Field
        label="Endereço"
        value={draft.slug}
        onChange={(value) => set('slug', value)}
        readOnly={slugLocked}
        error={errors.slug ?? slugError}
        hint={slugLocked ? SLUG_LOCKED : 'Letras minúsculas, números e hífens.'}
      />
      {field('title', 'Título')}
      {field('body', 'Conteúdo', true)}
      <div className={fieldClass}>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.showInMenu}
            aria-describedby={menuHint}
            onChange={(event) => set('showInMenu', event.target.checked)}
          />
          Mostrar no menu
        </label>
        <p id={menuHint} className={fieldHintClass}>
          Coloca a página no menu do topo da loja. Desmarcada, ela aparece no rodapé. Vale depois de
          publicar.
        </p>
      </div>
      {field('seoTitle', 'Título para buscadores')}
      {field('seoDescription', 'Descrição para buscadores')}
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
