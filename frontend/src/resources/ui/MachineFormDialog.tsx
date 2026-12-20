'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { useConfirmDiscard, useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { Dialog } from '../../shared/ui/Dialog'
import {
  buttonClass,
  dialogActionsClass,
  fieldClass,
  fieldErrorClass,
  fieldHintClass,
  formErrorClass,
  inputClass,
  labelClass,
} from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { createMachine, loadMachine, updateMachine } from '../application/machineThunks'
import { loadWorkCenterIndex } from '../application/workCenterThunks'
import type { Machine, WorkCenter } from '../domain/resource'
import type { ResourceError } from '../domain/resourceError'
import {
  draftFromMachine,
  isDraftDirty,
  toMachineInput,
  validateMachineDraft,
  type MachineDraft,
  type MachineDraftErrors,
} from '../domain/resourceDraft'
import {
  selectCanManageResources,
  selectWorkCenterIndex,
  selectWorkCenterIndexOptions,
} from '../state/resourceSelectors'
import { outcomeOf } from './outcome'
import {
  FIELD_ERRORS,
  INDEX_TRUNCATED,
  resourceErrorMessage,
  type ResourceMessage,
} from './resourceMessages'
import { ReferenceSelect } from './ReferenceSelect'

const EMPTY_DRAFT: MachineDraft = { name: '', code: '', workCenterId: '' }

export type MachineSavedKind = 'created' | 'updated'

type ModeProps =
  | { mode: 'create' }
  | {
      mode: 'edit'
      machine: Machine
      /** A máquina editada não existe mais (o `404` do `PUT` é ambíguo e foi reconsultado). */
      onGone: () => void
    }

export type MachineFormDialogProps = ModeProps & {
  onClose: () => void
  onSaved: (kind: MachineSavedKind, machine: Machine) => void
  /** Resultado incerto: os dados precisam ser recarregados para conferência. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

const centerLabel = (center: WorkCenter) => `${center.code} · ${center.name}`

/** Formulário de máquina em diálogo; só centros ativos (e o atual, mesmo inativo). */
export function MachineFormDialog(props: MachineFormDialogProps) {
  const { onClose, onSaved, onRefresh, returnFocusFallback } = props
  const editing = props.mode === 'edit' ? props.machine : null
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const canManage = useAppSelector(selectCanManageResources)
  const index = useAppSelector(selectWorkCenterIndex)
  const options = useAppSelector((state) =>
    selectWorkCenterIndexOptions(state, editing?.workCenterId ?? null),
  )
  const [baseline] = useState<MachineDraft>(() =>
    editing ? draftFromMachine(editing) : EMPTY_DRAFT,
  )
  const [draft, setDraft] = useState<MachineDraft>(baseline)
  const [fieldErrors, setFieldErrors] = useState<MachineDraftErrors>({})
  const [message, setMessage] = useState<ResourceMessage | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const codeRef = useRef<HTMLInputElement>(null)
  const centerRef = useRef<HTMLSelectElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const ids = {
    name: useId(),
    nameError: useId(),
    code: useId(),
    codeError: useId(),
    center: useId(),
    centerError: useId(),
  }
  // Uma escolha que saiu das opções (centro inativado) não vale mais.
  const chosen = options.some((option) => option.id === draft.workCenterId)
    ? draft.workCenterId
    : ''

  useUnsavedChanges(isDraftDirty(draft, baseline))

  useEffect(() => {
    if (!message) return
    const target = !canManage
      ? cancelRef.current
      : message.field === 'code'
        ? codeRef.current
        : message.field === 'reference'
          ? centerRef.current
          : submitRef.current
    target?.focus()
  }, [message, canManage])

  function update(patch: Partial<MachineDraft>) {
    setDraft((current) => ({ ...current, ...patch }))
  }

  async function requestClose() {
    if (await confirmDiscard()) onClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canManage) return
    const current = { ...draft, workCenterId: chosen }
    const errors = validateMachineDraft(current)
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      if (errors.name) nameRef.current?.focus()
      else if (errors.code) codeRef.current?.focus()
      else centerRef.current?.focus()
      return
    }
    setFieldErrors({})
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    const input = toMachineInput(current)
    const result = editing
      ? await dispatch(updateMachine({ id: editing.id, input }))
      : await dispatch(createMachine(input))
    submittingRef.current = false
    setSubmitting(false)
    const outcome = outcomeOf(result)
    if (outcome.kind === 'done' && 'payload' in result && result.payload) {
      onSaved(editing ? 'updated' : 'created', result.payload as Machine)
    } else if (outcome.kind === 'failed') {
      await handleFailure(outcome.error)
    }
  }

  async function handleFailure(error: ResourceError) {
    // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    if (error.kind === 'not_found' && editing && props.mode === 'edit') {
      // O 404 do PUT é ambíguo: consulta a máquina de novo para saber se foi ela que sumiu.
      const reload = await dispatch(loadMachine({ id: editing.id }))
      if (loadMachine.rejected.match(reload)) {
        if (reload.meta.discarded) return
        if (reload.payload?.kind === 'not_found') {
          props.onGone()
          return
        }
      }
    }
    const next = resourceErrorMessage('machine_save', error)
    setMessage(next)
    // Centro inativado ou removido: as opções precisam refletir a situação atual.
    if (next.field === 'reference') void dispatch(loadWorkCenterIndex())
    if (next.uncertain) onRefresh()
  }

  const fieldText = (field: 'name' | 'code' | 'workCenterId') => {
    const code = fieldErrors[field]
    return code ? (FIELD_ERRORS[field] as Record<string, string>)[code] : null
  }
  const nameError = fieldText('name')
  const codeError = fieldText('code') ?? (message?.field === 'code' ? message.text : null)
  const centerError =
    fieldText('workCenterId') ?? (message?.field === 'reference' ? message.text : null)
  const generalMessage = message?.field === 'general' ? message : null
  const indexError = index.load === 'failed' ? index.error : null

  return (
    <Dialog
      title={editing ? 'Editar máquina' : 'Nova máquina'}
      onRequestClose={() => void requestClose()}
      initialFocusRef={nameRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        className="flex flex-col gap-3.5"
        onSubmit={handleSubmit}
        aria-busy={submitting}
        noValidate
      >
        <div className={fieldClass}>
          <label htmlFor={ids.name} className={labelClass}>
            Nome (obrigatório)
          </label>
          <input
            ref={nameRef}
            id={ids.name}
            className={inputClass}
            type="text"
            autoComplete="off"
            value={draft.name}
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
        <div className={fieldClass}>
          <label htmlFor={ids.code} className={labelClass}>
            Código (obrigatório)
          </label>
          <input
            ref={codeRef}
            id={ids.code}
            className={inputClass}
            type="text"
            autoComplete="off"
            value={draft.code}
            aria-invalid={codeError ? true : undefined}
            aria-describedby={codeError ? ids.codeError : undefined}
            onChange={(event) => update({ code: event.target.value })}
          />
          {codeError && (
            <p id={ids.codeError} className={fieldErrorClass}>
              {codeError}
            </p>
          )}
        </div>
        <ReferenceSelect
          id={ids.center}
          errorId={ids.centerError}
          label="Centro de trabalho (obrigatório)"
          placeholder="Escolha o centro"
          value={chosen}
          options={options}
          optionLabel={centerLabel}
          error={centerError}
          selectRef={centerRef}
          onChange={(workCenterId) => update({ workCenterId })}
        />
        {index.truncated && <p className={fieldHintClass}>{INDEX_TRUNCATED}</p>}
        {indexError && (
          <div className="flex flex-wrap items-center gap-3">
            <p className={fieldErrorClass} role="alert">
              {resourceErrorMessage('query', indexError).text}
            </p>
            <button
              type="button"
              className={buttonClass({ size: 'sm' })}
              onClick={() => void dispatch(loadWorkCenterIndex())}
            >
              Tentar novamente
            </button>
          </div>
        )}
        {generalMessage && (
          <p className={formErrorClass} role="alert">
            {generalMessage.text}
          </p>
        )}
        <div className={dialogActionsClass}>
          <button
            ref={cancelRef}
            type="button"
            className={buttonClass()}
            onClick={() => void requestClose()}
          >
            Cancelar
          </button>
          <button
            ref={submitRef}
            type="submit"
            className={buttonClass({ variant: 'primary' })}
            disabled={submitting || !canManage}
          >
            {editing ? 'Salvar alterações' : 'Criar máquina'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
