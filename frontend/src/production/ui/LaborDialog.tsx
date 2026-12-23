'use client'

import { useRef, useState } from 'react'
import { validateLaborDraft, type LaborDraft, type LaborErrors } from '../domain/recordDrafts'
import { defaultWorkDate, maxWorkDate } from '../domain/workDate'
import { CheckboxField, RecordForm, SelectField, TextField } from './RecordForm'
import type { RecordDialogProps } from './recordDialogProps'
import { OPERATION_MESSAGES, quantityMessage, WORK_DATE_MESSAGES } from './recordMessages'
import { operationOptions, startedOperations, type EmployeeOption } from './timeDialogHelpers'
import { useRecordSubmit } from './useRecordSubmit'

/** "Registrar mão de obra": só operações iniciadas, colaborador, horas e data de trabalho. */
export function LaborDialog({
  order,
  page,
  employees,
  onClose,
  onRecorded,
  onReload,
  returnFocusFallback,
}: RecordDialogProps & { employees: readonly EmployeeOption[] | null }) {
  const [initial] = useState<LaborDraft>(() => ({
    operationId: '',
    employeeId: '',
    hours: '',
    workDate: defaultWorkDate(),
    isRework: false,
  }))
  const [draft, setDraft] = useState<LaborDraft>(initial)
  const [errors, setErrors] = useState<LaborErrors>({})
  const { write, submit } = useRecordSubmit(order.id, 'labor', page, onRecorded)
  const firstRef = useRef<HTMLSelectElement>(null)

  function change(patch: Partial<LaborDraft>) {
    setDraft((current) => ({ ...current, ...patch }))
    write.clearFailure()
  }

  function handleSubmit() {
    const result = validateLaborDraft(draft, {
      startedOperationIds: startedOperations(order).map((operation) => operation.id),
      maxWorkDate: maxWorkDate(),
    })
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    void submit(result.request)
  }

  return (
    <RecordForm
      title="Registrar mão de obra"
      dirty={JSON.stringify(draft) !== JSON.stringify(initial)}
      submitting={write.submitting}
      failure={write.failure}
      onSubmit={handleSubmit}
      onClose={onClose}
      onReload={onReload}
      initialFocusRef={firstRef}
      returnFocusFallback={returnFocusFallback}
    >
      <SelectField
        label="Operação"
        placeholder="Escolha a operação"
        value={draft.operationId}
        options={operationOptions(order)}
        selectRef={firstRef}
        disabled={write.submitting}
        error={errors.operationId ? OPERATION_MESSAGES[errors.operationId] : null}
        onChange={(operationId) => change({ operationId })}
      />
      <SelectField
        label="Colaborador"
        placeholder={employees === null ? 'Carregando colaboradores…' : 'Escolha o colaborador'}
        value={draft.employeeId}
        options={(employees ?? []).map((employee) => ({
          value: employee.id,
          label: employee.name,
        }))}
        disabled={write.submitting || employees === null}
        error={errors.employeeId ? 'Escolha o colaborador.' : null}
        onChange={(employeeId) => change({ employeeId })}
      />
      <TextField
        label="Horas"
        inputMode="decimal"
        value={draft.hours}
        disabled={write.submitting}
        error={errors.hours ? quantityMessage(errors.hours, 'horas') : null}
        onChange={(hours) => change({ hours })}
      />
      <TextField
        label="Data de trabalho"
        type="date"
        max={maxWorkDate()}
        value={draft.workDate}
        disabled={write.submitting}
        error={errors.workDate ? WORK_DATE_MESSAGES[errors.workDate] : null}
        onChange={(workDate) => change({ workDate })}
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
