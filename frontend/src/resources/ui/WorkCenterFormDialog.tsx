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
import { createWorkCenter, loadWorkCenter, updateWorkCenter } from '../application/workCenterThunks'
import {
  draftFromWorkCenter,
  isDraftDirty,
  toWorkCenterInput,
  validateWorkCenterDraft,
  type WorkCenterDraft,
  type WorkCenterDraftErrors,
} from '../domain/resourceDraft'
import type { WorkCenter } from '../domain/resource'
import type { ResourceError } from '../domain/resourceError'
import { selectCanManageResources } from '../state/resourceSelectors'
import { outcomeOf } from './outcome'
import {
  FIELD_ERRORS,
  RESOURCE_GONE,
  resourceErrorMessage,
  type ResourceMessage,
} from './resourceMessages'

const EMPTY_DRAFT: WorkCenterDraft = { name: '', code: '', description: '' }

export type WorkCenterSavedKind = 'created' | 'updated'

type ModeProps =
  | { mode: 'create' }
  | {
      mode: 'edit'
      workCenter: WorkCenter
      /** O centro editado não existe mais (o `404` do `PUT` não tem referências a distinguir). */
      onGone: () => void
    }

export type WorkCenterFormDialogProps = ModeProps & {
  onClose: () => void
  onSaved: (kind: WorkCenterSavedKind, workCenter: WorkCenter) => void
  /** Resultado incerto: os dados precisam ser recarregados para conferência. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Formulário de centro de trabalho em diálogo; rascunho e erros ficam no componente. */
export function WorkCenterFormDialog(props: WorkCenterFormDialogProps) {
  const { onClose, onSaved, onRefresh, returnFocusFallback } = props
  const editing = props.mode === 'edit' ? props.workCenter : null
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const canManage = useAppSelector(selectCanManageResources)
  const [baseline] = useState<WorkCenterDraft>(() =>
    editing ? draftFromWorkCenter(editing) : EMPTY_DRAFT,
  )
  const [draft, setDraft] = useState<WorkCenterDraft>(baseline)
  const [fieldErrors, setFieldErrors] = useState<WorkCenterDraftErrors>({})
  const [message, setMessage] = useState<ResourceMessage | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const codeRef = useRef<HTMLInputElement>(null)
  const descriptionRef = useRef<HTMLTextAreaElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const ids = {
    name: useId(),
    nameError: useId(),
    code: useId(),
    codeError: useId(),
    description: useId(),
    descriptionError: useId(),
  }

  useUnsavedChanges(isDraftDirty(draft, baseline))

  useEffect(() => {
    if (!message) return
    const target = !canManage
      ? cancelRef.current
      : message.field === 'code'
        ? codeRef.current
        : submitRef.current
    target?.focus()
  }, [message, canManage])

  function update(patch: Partial<WorkCenterDraft>) {
    setDraft((current) => ({ ...current, ...patch }))
  }

  async function requestClose() {
    if (await confirmDiscard()) onClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canManage) return
    const errors = validateWorkCenterDraft(draft)
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      if (errors.name) nameRef.current?.focus()
      else if (errors.code) codeRef.current?.focus()
      else descriptionRef.current?.focus()
      return
    }
    setFieldErrors({})
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    const input = toWorkCenterInput(draft)
    const result = editing
      ? await dispatch(updateWorkCenter({ id: editing.id, input }))
      : await dispatch(createWorkCenter(input))
    submittingRef.current = false
    setSubmitting(false)
    const outcome = outcomeOf(result)
    if (outcome.kind === 'done' && 'payload' in result && result.payload) {
      onSaved(editing ? 'updated' : 'created', result.payload as WorkCenter)
    } else if (outcome.kind === 'failed') {
      await handleFailure(outcome.error)
    }
  }

  async function handleFailure(error: ResourceError) {
    // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    if (error.kind === 'not_found' && editing && props.mode === 'edit') {
      // O 404 do PUT é ambíguo: consulta o centro de novo para saber se ele sumiu.
      const reload = await dispatch(loadWorkCenter({ id: editing.id }))
      if (loadWorkCenter.rejected.match(reload)) {
        if (reload.meta.discarded) return
        if (reload.payload?.kind === 'not_found') {
          props.onGone()
          return
        }
      }
      setMessage({ field: 'general', text: RESOURCE_GONE, uncertain: false })
      return
    }
    const next = resourceErrorMessage('work_center_save', error)
    setMessage(next)
    if (next.uncertain) onRefresh()
  }

  const fieldText = (field: 'name' | 'code' | 'description') => {
    const code = fieldErrors[field]
    return code ? (FIELD_ERRORS[field] as Record<string, string>)[code] : null
  }
  const nameError = fieldText('name')
  const codeError = fieldText('code') ?? (message?.field === 'code' ? message.text : null)
  const descriptionError = fieldText('description')
  const generalMessage = message?.field === 'general' ? message : null

  return (
    <Dialog
      title={editing ? 'Editar centro de trabalho' : 'Novo centro de trabalho'}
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
        <div className={fieldClass}>
          <label htmlFor={ids.description} className={labelClass}>
            Descrição
          </label>
          <textarea
            ref={descriptionRef}
            id={ids.description}
            className={inputClass}
            rows={3}
            value={draft.description}
            aria-invalid={descriptionError ? true : undefined}
            aria-describedby={descriptionError ? ids.descriptionError : undefined}
            onChange={(event) => update({ description: event.target.value })}
          />
          {descriptionError && (
            <p id={ids.descriptionError} className={fieldErrorClass}>
              {descriptionError}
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
            {editing ? 'Salvar alterações' : 'Criar centro de trabalho'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
