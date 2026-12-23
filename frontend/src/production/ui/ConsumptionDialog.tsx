'use client'

import { useRef, useState } from 'react'
import {
  validateConsumptionDraft,
  type ConsumptionDraft,
  type ConsumptionErrors,
} from '../domain/recordDrafts'
import { MaterialQuantityFields } from './MaterialQuantityFields'
import { CheckboxField, RecordForm, TextAreaField } from './RecordForm'
import type { RecordDialogProps } from './recordDialogProps'
import { useMaterialUnits } from './useMaterialUnits'
import { useRecordSubmit } from './useRecordSubmit'

const EMPTY: ConsumptionDraft = {
  materialId: '',
  quantity: '',
  unitCode: '',
  reason: '',
  isRework: false,
}

/** "Registrar consumo": o motivo é opcional, mas a API o exige acima do planejado. */
export function ConsumptionDialog({
  order,
  names,
  page,
  onClose,
  onRecorded,
  onReload,
  returnFocusFallback,
}: RecordDialogProps) {
  const [draft, setDraft] = useState<ConsumptionDraft>(EMPTY)
  const [errors, setErrors] = useState<ConsumptionErrors>({})
  const units = useMaterialUnits(draft.materialId)
  const { write, submit } = useRecordSubmit(order.id, 'consumption', page, onRecorded)
  const materialRef = useRef<HTMLSelectElement>(null)

  function change(patch: Partial<ConsumptionDraft>) {
    setDraft((current) => ({ ...current, ...patch }))
    write.clearFailure()
  }

  function handleSubmit() {
    const result = validateConsumptionDraft(draft, { allowedUnits: units.allowed })
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    void submit(result.request)
  }

  return (
    <RecordForm
      title="Registrar consumo"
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
        hint="Obrigatório quando o consumo passa do planejado. Até 500 caracteres."
        disabled={write.submitting}
        invalid={write.failure?.field === 'reason'}
        error={errors.reason ? 'O motivo deve ter até 500 caracteres.' : null}
        onChange={(reason) => change({ reason })}
      />
      <CheckboxField
        label="Retrabalho"
        checked={draft.isRework}
        disabled={write.submitting}
        onChange={(isRework) => change({ isRework })}
      />
    </RecordForm>
  )
}
