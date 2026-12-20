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
  formErrorClass,
  inputClass,
  labelClass,
} from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { createJobFunction, updateJobFunction } from '../application/jobFunctionThunks'
import type { JobFunction } from '../domain/resource'
import {
  draftFromJobFunction,
  isDraftDirty,
  toJobFunctionInput,
  validateJobFunctionDraft,
  type JobFunctionDraft,
  type JobFunctionDraftErrors,
} from '../domain/resourceDraft'
import { selectCanManageResources } from '../state/resourceSelectors'
import { outcomeOf } from './outcome'
import { FIELD_ERRORS, resourceErrorMessage, type ResourceMessage } from './resourceMessages'

const EMPTY_DRAFT: JobFunctionDraft = { name: '' }

export type JobFunctionSavedKind = 'created' | 'updated'

type ModeProps =
  | { mode: 'create' }
  | {
      mode: 'edit'
      jobFunction: JobFunction
      /** A função editada não existe mais (`404`). */
      onGone: () => void
    }

export type JobFunctionFormDialogProps = ModeProps & {
  onClose: () => void
  onSaved: (kind: JobFunctionSavedKind, jobFunction: JobFunction) => void
  /** Resultado incerto: a lista precisa ser recarregada para conferência. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Formulário de função em diálogo; rascunho e erros ficam no componente. */
export function JobFunctionFormDialog(props: JobFunctionFormDialogProps) {
  const { onClose, onSaved, onRefresh, returnFocusFallback } = props
  const editing = props.mode === 'edit' ? props.jobFunction : null
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const canManage = useAppSelector(selectCanManageResources)
  const [baseline] = useState<JobFunctionDraft>(() =>
    editing ? draftFromJobFunction(editing) : EMPTY_DRAFT,
  )
  const [draft, setDraft] = useState<JobFunctionDraft>(baseline)
  const [fieldErrors, setFieldErrors] = useState<JobFunctionDraftErrors>({})
  const [message, setMessage] = useState<ResourceMessage | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const ids = { name: useId(), nameError: useId() }

  useUnsavedChanges(isDraftDirty(draft, baseline))

  useEffect(() => {
    if (!message) return
    const target = !canManage
      ? cancelRef.current
      : message.field === 'name'
        ? nameRef.current
        : submitRef.current
    target?.focus()
  }, [message, canManage])

  async function requestClose() {
    if (await confirmDiscard()) onClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canManage) return
    const errors = validateJobFunctionDraft(draft)
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      nameRef.current?.focus()
      return
    }
    setFieldErrors({})
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    const input = toJobFunctionInput(draft)
    const result = editing
      ? await dispatch(updateJobFunction({ id: editing.id, input }))
      : await dispatch(createJobFunction(input))
    submittingRef.current = false
    setSubmitting(false)
    const outcome = outcomeOf(result)
    if (outcome.kind === 'done' && 'payload' in result && result.payload) {
      onSaved(editing ? 'updated' : 'created', result.payload as JobFunction)
      return
    }
    if (outcome.kind !== 'failed') return
    const { error } = outcome
    // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    if (error.kind === 'not_found' && props.mode === 'edit') {
      props.onGone()
      return
    }
    const next = resourceErrorMessage('job_function_save', error)
    setMessage(next)
    if (next.uncertain) onRefresh()
  }

  const nameCode = fieldErrors.name
  const nameError =
    (nameCode ? FIELD_ERRORS.name[nameCode] : null) ??
    (message?.field === 'name' ? message.text : null)
  const generalMessage = message?.field === 'general' ? message : null

  return (
    <Dialog
      title={editing ? 'Editar função' : 'Nova função'}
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
            onChange={(event) => setDraft({ name: event.target.value })}
          />
          {nameError && (
            <p id={ids.nameError} className={fieldErrorClass}>
              {nameError}
            </p>
          )}
        </div>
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
            {editing ? 'Salvar alterações' : 'Criar função'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
