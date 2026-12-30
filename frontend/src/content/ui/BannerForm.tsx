'use client'

import type { ReactNode } from 'react'
import { Field, SelectField } from '../../shared/ui/Field'
import { buttonClass, formErrorClass } from '../../shared/ui/styles'
import { useDirtyReport } from '../../shared/ui/useDirtyReport'
import { useDraftForm } from '../../shared/ui/useDraftForm'
import {
  PLACEMENT_LABELS,
  validateBannerDraft,
  type BannerDraft,
  type BannerPlacement,
} from '../domain/banner'
import { FORM_CLASS, NOTICE_CLASS } from './contentStyles'

const STORE_HEADER_HINT =
  'A imagem aparece atrás do logo em todas as páginas da loja, e o título serve de texto ' +
  'alternativo. Com mais de um banner vigente nesta posição, vale o primeiro na ordem.'

const PLACEMENTS = Object.entries(PLACEMENT_LABELS).map(([value, label]) => ({ value, label }))

export function BannerForm({
  initial,
  message,
  busy,
  submitLabel,
  inStore = false,
  onSave,
  onDirtyChange,
}: {
  initial: BannerDraft
  message: ReactNode
  busy: boolean
  submitLabel: string
  /** Publicado ou agendado: a posição não tem rascunho, e mudá-la vale na hora. */
  inStore?: boolean
  onSave: (draft: BannerDraft) => Promise<BannerDraft | null>
  onDirtyChange?: (dirty: boolean) => void
}) {
  const { draft, set, errors, dirty, submit, formRef } = useDraftForm(initial, validateBannerDraft)
  useDirtyReport(dirty, onDirtyChange)

  return (
    <form
      ref={formRef}
      className={FORM_CLASS}
      noValidate
      onSubmit={(event) => void submit(event, onSave)}
    >
      <SelectField
        label="Posição"
        value={draft.placement}
        options={PLACEMENTS}
        hint={draft.placement === 'store_header' ? STORE_HEADER_HINT : undefined}
        onChange={(value) => set('placement', value as BannerPlacement)}
      />
      <Field
        label="Ordem"
        inputMode="numeric"
        hint="De 0 a 1000."
        value={draft.sortOrder}
        onChange={(value) => set('sortOrder', value)}
        error={errors.sortOrder}
      />
      <Field
        label="Título"
        maxLength={120}
        value={draft.title}
        onChange={(value) => set('title', value)}
        error={errors.title}
      />
      <Field
        label="Subtítulo"
        maxLength={500}
        value={draft.subtitle}
        onChange={(value) => set('subtitle', value)}
        error={errors.subtitle}
      />
      <Field
        label="Destino"
        hint="Endereço https:// ou caminho da loja começando com /."
        value={draft.targetUrl}
        onChange={(value) => set('targetUrl', value)}
        error={errors.targetUrl}
      />
      {inStore && draft.placement !== initial.placement && (
        <p className={NOTICE_CLASS} role="status">
          A posição não tem rascunho: ao salvar, a mudança vale na hora na loja, mesmo sem publicar.
        </p>
      )}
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
