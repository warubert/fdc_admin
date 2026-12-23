'use client'

import { useRef, useState } from 'react'
import { validateScrapDraft, type ScrapDraft, type ScrapErrors } from '../domain/recordDrafts'
import { RecordForm, SelectField, TextAreaField, TextField } from './RecordForm'
import type { RecordDialogProps } from './recordDialogProps'
import { piecesMessage, REASON_MESSAGES } from './recordMessages'
import { useRecordSubmit } from './useRecordSubmit'

const EMPTY: ScrapDraft = { quantity: '', reason: '', operationId: '' }

/** "Registrar refugo": peças inteiras, motivo obrigatório e operação opcional. */
export function ScrapDialog({
  order,
  page,
  onClose,
  onRecorded,
  onReload,
  returnFocusFallback,
}: RecordDialogProps) {
  const [draft, setDraft] = useState<ScrapDraft>(EMPTY)
  const [errors, setErrors] = useState<ScrapErrors>({})
  const { write, submit } = useRecordSubmit(order.id, 'scrap', page, onRecorded)
  const quantityRef = useRef<HTMLInputElement>(null)

  function change(patch: Partial<ScrapDraft>) {
    setDraft((current) => ({ ...current, ...patch }))
    write.clearFailure()
  }

  function handleSubmit() {
    const result = validateScrapDraft(draft)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    void submit(result.request)
  }

  return (
    <RecordForm
      title="Registrar refugo"
      dirty={JSON.stringify(draft) !== JSON.stringify(EMPTY)}
      submitting={write.submitting}
      failure={write.failure}
      onSubmit={handleSubmit}
      onClose={onClose}
      onReload={onReload}
      initialFocusRef={quantityRef}
      returnFocusFallback={returnFocusFallback}
    >
      <TextField
        label="Peças"
        inputMode="numeric"
        value={draft.quantity}
        inputRef={quantityRef}
        disabled={write.submitting}
        error={errors.quantity ? piecesMessage(errors.quantity) : null}
        onChange={(quantity) => change({ quantity })}
      />
      <SelectField
        label="Operação (opcional)"
        placeholder="Sem operação"
        value={draft.operationId}
        options={order.operations.map((operation) => ({
          value: operation.id,
          label: `${operation.sequence}. ${operation.name}`,
        }))}
        disabled={write.submitting}
        onChange={(operationId) => change({ operationId })}
      />
      <TextAreaField
        label="Motivo"
        value={draft.reason}
        hint="Até 500 caracteres."
        disabled={write.submitting}
        error={errors.reason ? REASON_MESSAGES[errors.reason] : null}
        onChange={(reason) => change({ reason })}
      />
    </RecordForm>
  )
}
