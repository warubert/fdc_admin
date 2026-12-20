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
import { createEmployee, loadEmployee, updateEmployee } from '../application/employeeThunks'
import { loadJobFunctionIndex } from '../application/jobFunctionThunks'
import type { Employee, JobFunction } from '../domain/resource'
import type { ResourceError } from '../domain/resourceError'
import {
  draftFromEmployee,
  isDraftDirty,
  toEmployeeInput,
  validateEmployeeDraft,
  type EmployeeDraft,
  type EmployeeDraftErrors,
} from '../domain/resourceDraft'
import {
  selectCanManageEmployees,
  selectJobFunctionIndex,
  selectJobFunctionIndexOptions,
} from '../state/resourceSelectors'
import { outcomeOf } from './outcome'
import {
  EMPLOYEE_FIELD_ERRORS,
  INDEX_TRUNCATED,
  resourceErrorMessage,
  type ResourceMessage,
} from './resourceMessages'
import { ReferenceSelect } from './ReferenceSelect'

const EMPTY_DRAFT: EmployeeDraft = { name: '', jobFunctionId: '', registrationCode: '' }

export type EmployeeSavedKind = 'created' | 'updated'

type ModeProps =
  | { mode: 'create' }
  | {
      mode: 'edit'
      employee: Employee
      /** O colaborador editado não existe mais (o `404` do `PUT` é ambíguo e foi reconsultado). */
      onGone: () => void
    }

export type EmployeeFormDialogProps = ModeProps & {
  onClose: () => void
  onSaved: (kind: EmployeeSavedKind, employee: Employee) => void
  /** Resultado incerto: os dados precisam ser recarregados para conferência. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

const functionLabel = (item: JobFunction) => item.name

/** Formulário de colaborador (dados pessoais); só funções ativas (e a atual, mesmo inativa). */
export function EmployeeFormDialog(props: EmployeeFormDialogProps) {
  const { onClose, onSaved, onRefresh, returnFocusFallback } = props
  const editing = props.mode === 'edit' ? props.employee : null
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const canManage = useAppSelector(selectCanManageEmployees)
  const index = useAppSelector(selectJobFunctionIndex)
  const options = useAppSelector((state) =>
    selectJobFunctionIndexOptions(state, editing?.jobFunctionId ?? null),
  )
  const [baseline] = useState<EmployeeDraft>(() =>
    editing ? draftFromEmployee(editing) : EMPTY_DRAFT,
  )
  const [draft, setDraft] = useState<EmployeeDraft>(baseline)
  const [fieldErrors, setFieldErrors] = useState<EmployeeDraftErrors>({})
  const [message, setMessage] = useState<ResourceMessage | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const registrationRef = useRef<HTMLInputElement>(null)
  const functionRef = useRef<HTMLSelectElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const ids = {
    name: useId(),
    nameError: useId(),
    registration: useId(),
    registrationError: useId(),
    jobFunction: useId(),
    jobFunctionError: useId(),
  }
  // Uma escolha que saiu das opções (função inativada) não vale mais.
  const chosen = options.some((option) => option.id === draft.jobFunctionId)
    ? draft.jobFunctionId
    : ''

  useUnsavedChanges(isDraftDirty(draft, baseline))

  useEffect(() => {
    if (!message) return
    const target = !canManage
      ? cancelRef.current
      : message.field === 'registration'
        ? registrationRef.current
        : message.field === 'reference'
          ? functionRef.current
          : submitRef.current
    target?.focus()
  }, [message, canManage])

  function update(patch: Partial<EmployeeDraft>) {
    setDraft((current) => ({ ...current, ...patch }))
  }

  async function requestClose() {
    if (await confirmDiscard()) onClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canManage) return
    const current = { ...draft, jobFunctionId: chosen }
    const errors = validateEmployeeDraft(current)
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      if (errors.name) nameRef.current?.focus()
      else if (errors.jobFunctionId) functionRef.current?.focus()
      else registrationRef.current?.focus()
      return
    }
    setFieldErrors({})
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    const input = toEmployeeInput(current)
    const result = editing
      ? await dispatch(updateEmployee({ id: editing.id, input }))
      : await dispatch(createEmployee(input))
    submittingRef.current = false
    setSubmitting(false)
    const outcome = outcomeOf(result)
    if (outcome.kind === 'done' && 'payload' in result && result.payload) {
      onSaved(editing ? 'updated' : 'created', result.payload as Employee)
    } else if (outcome.kind === 'failed') {
      await handleFailure(outcome.error)
    }
  }

  async function handleFailure(error: ResourceError) {
    // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    if (error.kind === 'not_found' && editing && props.mode === 'edit') {
      // O 404 do PUT é ambíguo: consulta o colaborador de novo para saber se foi ele que sumiu.
      const reload = await dispatch(loadEmployee({ id: editing.id }))
      if (loadEmployee.rejected.match(reload)) {
        if (reload.meta.discarded) return
        if (reload.payload?.kind === 'not_found') {
          props.onGone()
          return
        }
      }
    }
    const next = resourceErrorMessage('employee_save', error)
    setMessage(next)
    // Função inativada ou removida: as opções precisam refletir a situação atual.
    if (next.field === 'reference') void dispatch(loadJobFunctionIndex())
    if (next.uncertain) onRefresh()
  }

  const nameCode = fieldErrors.name
  const nameError = nameCode ? EMPLOYEE_FIELD_ERRORS.name[nameCode] : null
  const registrationCode = fieldErrors.registrationCode
  const registrationError =
    (registrationCode ? EMPLOYEE_FIELD_ERRORS.registrationCode[registrationCode] : null) ??
    (message?.field === 'registration' ? message.text : null)
  const functionCode = fieldErrors.jobFunctionId
  const functionError =
    (functionCode ? EMPLOYEE_FIELD_ERRORS.jobFunctionId[functionCode] : null) ??
    (message?.field === 'reference' ? message.text : null)
  const generalMessage = message?.field === 'general' ? message : null
  const indexError = index.load === 'failed' ? index.error : null

  return (
    <Dialog
      title={editing ? 'Editar colaborador' : 'Novo colaborador'}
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
        <ReferenceSelect
          id={ids.jobFunction}
          errorId={ids.jobFunctionError}
          label="Função (obrigatório)"
          placeholder="Escolha a função"
          value={chosen}
          options={options}
          optionLabel={functionLabel}
          error={functionError}
          selectRef={functionRef}
          onChange={(jobFunctionId) => update({ jobFunctionId })}
        />
        <div className={fieldClass}>
          <label htmlFor={ids.registration} className={labelClass}>
            Matrícula
          </label>
          <input
            ref={registrationRef}
            id={ids.registration}
            className={inputClass}
            type="text"
            autoComplete="off"
            value={draft.registrationCode}
            aria-invalid={registrationError ? true : undefined}
            aria-describedby={registrationError ? ids.registrationError : undefined}
            onChange={(event) => update({ registrationCode: event.target.value })}
          />
          {registrationError && (
            <p id={ids.registrationError} className={fieldErrorClass}>
              {registrationError}
            </p>
          )}
        </div>
        {index.truncated && <p className={fieldHintClass}>{INDEX_TRUNCATED}</p>}
        {indexError && (
          <div className="flex flex-wrap items-center gap-3">
            <p className={fieldErrorClass} role="alert">
              {resourceErrorMessage('query', indexError).text}
            </p>
            <button
              type="button"
              className={buttonClass({ size: 'sm' })}
              onClick={() => void dispatch(loadJobFunctionIndex())}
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
            {editing ? 'Salvar alterações' : 'Criar colaborador'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
