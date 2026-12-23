'use client'

import { useRef, useState } from 'react'
import { validateLossDraft, type LossDraft, type LossErrors } from '../domain/recordDrafts'
import { MaterialQuantityFields } from './MaterialQuantityFields'
import { RecordForm, TextAreaField } from './RecordForm'
import type { RecordDialogProps } from './recordDialogProps'
import { REASON_MESSAGES } from './recordMessages'
import { useMaterialUnits } from './useMaterialUnits'
import { useRecordSubmit } from './useRecordSubmit'

const EMPTY: LossDraft = { materialId: '', quantity: '', unitCode: '', reason: '' }

/** "Registrar perda": o motivo é obrigatório. */
export function LossDialog({
  order,
  names,
  page,
  onClose,
  onRecorded,
  onReload,
  returnFocusFallback,
}: RecordDialogProps) {
  const [draft, setDraft] = useState<LossDraft>(EMPTY)
  const [errors, setErrors] = useState<LossErrors>({})
  const units = useMaterialUnits(draft.materialId)
  const { write, submit } = useRecordSubmit(order.id, 'loss', page, onRecorded)
  const materialRef = useRef<HTMLSelectElement>(null)

  function change(patch: Partial<LossDraft>) {
    setDraft((current) => ({ ...current, ...patch }))
    write.clearFailure()
  }

  function handleSubmit() {
    const result = validateLossDraft(draft, { allowedUnits: units.allowed })
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    void submit(result.request)
  }

  return (
    <RecordForm
      title="Registrar perda"
      dirty={JSON.stringify(draft) !== JSON.stringify(EMPTY)}
      submitting={write.submitting}
      failure={write.failure}
      onSubmit={handleSubmit}
      onClose={onClose}
      onReload={onReload}
      initialFocusRef={materialRef}
      returnFocusFallback={returnFocusFallback}
    >
      <MaterialQuantityFields
        order={order}
        names={names}
        value={draft}
        onChange={change}
        units={units}
        errors={errors}
        disabled={write.submitting}
        materialRef={materialRef}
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
