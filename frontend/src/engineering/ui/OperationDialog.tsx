'use client'

import { useId, useRef, useState, type FormEvent } from 'react'
import { useConfirmDiscard, useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { formatDecimalText } from '../../materials/domain/conversion'
import { ReferenceSelect } from '../../resources/ui/ReferenceSelect'
import { Dialog } from '../../shared/ui/Dialog'
import {
  buttonClass,
  dialogActionsClass,
  fieldClass,
  fieldErrorClass,
  inputClass,
  labelClass,
} from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { replaceSpecificationContent } from '../application/specificationThunks'
import type { SpecificationVersion } from '../domain/specification'
import {
  toContentRequest,
  withOperationAdded,
  withOperationReplaced,
} from '../domain/specificationContent'
import {
  toOperationInput,
  validateOperationDraft,
  type OperationDraft,
  type OperationDraftErrors,
} from '../domain/specificationDraft'
import {
  selectCanManageSpecifications,
  selectMachineOptions,
  selectWorkCenterOptions,
} from '../state/specificationSelectors'
import { FIELD_ERRORS } from './specificationMessages'
import { useWriteAction } from './useWriteAction'
import { WriteFailure } from './WriteFailure'

export interface OperationDialogProps {
  version: SpecificationVersion
  /** Posição da operação na versão (edição) ou `null` (nova operação). */
  index: number | null
  onClose: () => void
  onSaved: (version: SpecificationVersion) => void
  onReload: () => void
  returnFocusFallback?: () => HTMLElement | null
}

const EMPTY: OperationDraft = {
  sequence: '',
  name: '',
  workCenterId: null,
  machineId: null,
  setupMinutes: '0',
  runMinutesPerUnit: '0',
}

function toDraft(version: SpecificationVersion, index: number | null): OperationDraft {
  const current = index === null ? undefined : version.operations[index]
  if (!current) return EMPTY
  return {
    sequence: String(current.sequence),
    name: current.name,
    workCenterId: current.workCenterId,
    machineId: current.machineId,
    setupMinutes: formatDecimalText(current.setupMinutes),
    runMinutesPerUnit: formatDecimalText(current.runMinutesPerUnit),
  }
}

const sameDraft = (a: OperationDraft, b: OperationDraft) =>
  a.sequence === b.sequence &&
  a.name === b.name &&
  a.workCenterId === b.workCenterId &&
  a.machineId === b.machineId &&
  a.setupMinutes === b.setupMinutes &&
  a.runMinutesPerUnit === b.runMinutesPerUnit

/** "Adicionar operação" / "Editar operação": salva na hora o conteúdo inteiro. */
export function OperationDialog({
  version,
  index,
  onClose,
  onSaved,
  onReload,
  returnFocusFallback,
}: OperationDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const canManage = useAppSelector(selectCanManageSpecifications)
  const [baseline] = useState(() => toDraft(version, index))
  const [draft, setDraft] = useState<OperationDraft>(baseline)
  const centers = useAppSelector((state) => selectWorkCenterOptions(state, baseline.workCenterId))
  const machines = useAppSelector((state) =>
    selectMachineOptions(state, draft.workCenterId, baseline.machineId),
  )
  const [errors, setErrors] = useState<OperationDraftErrors>({})
  const write = useWriteAction()
  const sequenceRef = useRef<HTMLInputElement>(null)
  const ids = {
    sequence: useId(),
    sequenceError: useId(),
    name: useId(),
    nameError: useId(),
    center: useId(),
    centerError: useId(),
    machine: useId(),
    setup: useId(),
    setupError: useId(),
    run: useId(),
    runError: useId(),
  }
  const dirty = !sameDraft(draft, baseline)

  useUnsavedChanges(dirty)

  function update(patch: Partial<OperationDraft>) {
    setDraft((current) => ({ ...current, ...patch }))
    setErrors({})
  }

  function chooseCenter(id: string) {
    const workCenterId = id === '' ? null : id
    // A máquina só vale no centro da operação: a de outro centro é limpa.
    const available = selectMachineOptions(store.getState(), workCenterId, null)
    const keep = available.some((option) => option.id === draft.machineId)
    update({ workCenterId, machineId: keep ? draft.machineId : null })
  }

  async function requestClose() {
    if (!dirty || (await confirmDiscard())) onClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (write.submitting || !canManage) return
    const input = toOperationInput(draft)
    const found = validateOperationDraft(draft, {
      otherSequences: version.operations
        .filter((_, at) => at !== index)
        .map((entry) => entry.sequence),
      operationCount: version.operations.length,
      editing: index !== null,
    })
    if (Object.keys(found).length > 0 || !input) {
      setErrors(found)
      return
    }
    setErrors({})
    const base = toContentRequest(version)
    const request =
      index === null ? withOperationAdded(base, input) : withOperationReplaced(base, index, input)
    const outcome = await write.run<SpecificationVersion>('save', () =>
      dispatch(replaceSpecificationContent({ id: version.id, request })),
    )
    if (outcome?.kind === 'done') onSaved(outcome.value)
  }

  const title = index === null ? 'Adicionar operação' : 'Editar operação'
  const sequenceError = errors.sequence ? FIELD_ERRORS.sequence[errors.sequence] : null
  const nameError = errors.name ? FIELD_ERRORS.name[errors.name] : null
  const centerError = errors.workCenterId ? FIELD_ERRORS.workCenterId[errors.workCenterId] : null
  const setupError = errors.setupMinutes ? FIELD_ERRORS.minutes[errors.setupMinutes] : null
  const runError = errors.runMinutesPerUnit ? FIELD_ERRORS.minutes[errors.runMinutesPerUnit] : null

  return (
    <Dialog
      title={title}
      onRequestClose={() => void requestClose()}
      initialFocusRef={sequenceRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        aria-label={title}
        className="flex flex-col gap-3.5"
        onSubmit={(event) => void handleSubmit(event)}
        aria-busy={write.submitting}
        noValidate
      >
        <div className={fieldClass}>
          <label htmlFor={ids.sequence} className={labelClass}>
            Sequência
          </label>
          <input
            ref={sequenceRef}
            id={ids.sequence}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            className={inputClass}
            value={draft.sequence}
            readOnly={write.submitting}
            aria-invalid={sequenceError ? true : undefined}
            aria-describedby={sequenceError ? ids.sequenceError : undefined}
            onChange={(event) => update({ sequence: event.target.value })}
          />
          {sequenceError && (
            <p id={ids.sequenceError} className={fieldErrorClass}>
              {sequenceError}
            </p>
          )}
        </div>
        <div className={fieldClass}>
          <label htmlFor={ids.name} className={labelClass}>
            Nome da operação
          </label>
          <input
            id={ids.name}
            type="text"
            autoComplete="off"
            className={inputClass}
            value={draft.name}
            readOnly={write.submitting}
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? ids.nameError : undefined}
            onChange={(event) => update({ name: event.target.value })}
          />
          {nameError && (
            <p id={ids.nameError} className={fieldErrorClass}>
              {nameError}
            </p>
          )}
        </div>
        <ReferenceSelect
          id={ids.center}
          errorId={ids.centerError}
          label="Centro de trabalho"
          placeholder="Escolha o centro"
          value={draft.workCenterId ?? ''}
          options={centers}
          optionLabel={(center) => center.code}
          error={centerError}
          disabled={write.submitting}
          onChange={chooseCenter}
        />
        <div className={fieldClass}>
          <label htmlFor={ids.machine} className={labelClass}>
            Máquina
          </label>
          <select
            id={ids.machine}
            className={inputClass}
            value={draft.machineId ?? ''}
            disabled={write.submitting}
            onChange={(event) => update({ machineId: event.target.value || null })}
          >
            <option value="">Sem máquina</option>
            {machines.map((option) => (
              <option key={option.id} value={option.id}>
                {option.item.code}
                {option.inactive ? ' (inativo)' : ''}
              </option>
            ))}
          </select>
        </div>
        <div className={fieldClass}>
          <label htmlFor={ids.setup} className={labelClass}>
            Preparação por lote (min)
          </label>
          <input
            id={ids.setup}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            className={inputClass}
            value={draft.setupMinutes}
            readOnly={write.submitting}
            aria-invalid={setupError ? true : undefined}
            aria-describedby={setupError ? ids.setupError : undefined}
            onChange={(event) => update({ setupMinutes: event.target.value })}
          />
          {setupError && (
            <p id={ids.setupError} className={fieldErrorClass}>
              {setupError}
            </p>
          )}
        </div>
        <div className={fieldClass}>
          <label htmlFor={ids.run} className={labelClass}>
            Tempo por unidade (min)
          </label>
          <input
            id={ids.run}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            className={inputClass}
            value={draft.runMinutesPerUnit}
            readOnly={write.submitting}
            aria-invalid={runError ? true : undefined}
            aria-describedby={runError ? ids.runError : undefined}
            onChange={(event) => update({ runMinutesPerUnit: event.target.value })}
          />
          {runError && (
            <p id={ids.runError} className={fieldErrorClass}>
              {runError}
            </p>
          )}
        </div>
        {errors.form && (
          <p className={fieldErrorClass} role="alert">
            {FIELD_ERRORS.form[errors.form]}
          </p>
        )}
        <WriteFailure failure={write.failure} onReload={onReload} />
        <div className={dialogActionsClass}>
          <button
            type="button"
            className={buttonClass()}
            disabled={write.submitting}
            onClick={() => void requestClose()}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className={buttonClass({ variant: 'primary' })}
            disabled={write.submitting || !canManage}
          >
            Salvar
          </button>
        </div>
      </form>
    </Dialog>
  )
}
