'use client'

import { useRef, useState } from 'react'
import { selectMachineOptions } from '../../engineering/state/specificationSelectors'
import { useAppSelector, useAppStore } from '../../store/hooks'
import { validateMachineDraft, type MachineDraft, type MachineErrors } from '../domain/recordDrafts'
import { defaultWorkDate, maxWorkDate } from '../domain/workDate'
import { CheckboxField, RecordForm, SelectField, TextField } from './RecordForm'
import type { RecordDialogProps } from './recordDialogProps'
import { OPERATION_MESSAGES, quantityMessage, WORK_DATE_MESSAGES } from './recordMessages'
import { operationOptions, startedOperations } from './timeDialogHelpers'
import { useRecordSubmit } from './useRecordSubmit'

/** "Registrar máquina": máquinas do centro da operação escolhida. */
export function MachineDialog({
  order,
  page,
  onClose,
  onRecorded,
  onReload,
  returnFocusFallback,
}: RecordDialogProps) {
  const store = useAppStore()
  const [initial] = useState<MachineDraft>(() => ({
    operationId: '',
    machineId: '',
    hours: '',
    workDate: defaultWorkDate(),
    isRework: false,
  }))
  const [draft, setDraft] = useState<MachineDraft>(initial)
  const [errors, setErrors] = useState<MachineErrors>({})
  const { write, submit } = useRecordSubmit(order.id, 'machine', page, onRecorded)
  const firstRef = useRef<HTMLSelectElement>(null)
  const workCenterId =
    order.operations.find((operation) => operation.id === draft.operationId)?.workCenterId ?? null
  const machines = useAppSelector((state) => selectMachineOptions(state, workCenterId, null))

  function change(patch: Partial<MachineDraft>) {
    setDraft((current) => ({ ...current, ...patch }))
    write.clearFailure()
  }

  function handleSubmit() {
    const result = validateMachineDraft(draft, {
      startedOperationIds: startedOperations(order).map((operation) => operation.id),
      maxWorkDate: maxWorkDate(),
      machineIdsOfOperation: (operationId) => {
        const center = order.operations.find(
          (operation) => operation.id === operationId,
        )?.workCenterId
        return selectMachineOptions(store.getState(), center ?? null, null).map(
          (option) => option.id,
        )
      },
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
      title="Registrar máquina"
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
        onChange={(operationId) => change({ operationId, machineId: '' })}
      />
      <SelectField
        label="Máquina"
        placeholder="Escolha a máquina"
        value={draft.machineId}
        options={machines.map((option) => ({
          value: option.id,
          label: `${option.item.code} — ${option.item.name}`,
        }))}
        disabled={write.submitting || draft.operationId === ''}
        error={
          errors.machineId === 'required'
            ? 'Escolha a máquina.'
            : errors.machineId === 'not_in_work_center'
              ? 'A máquina não pertence ao centro da operação.'
              : null
        }
        onChange={(machineId) => change({ machineId })}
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
