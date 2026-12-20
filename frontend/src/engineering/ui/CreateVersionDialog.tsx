'use client'

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { useConfirmDiscard, useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { Dialog } from '../../shared/ui/Dialog'
import {
  buttonClass,
  dialogActionsClass,
  fieldClass,
  fieldHintClass,
  formErrorClass,
  inputClass,
  labelClass,
} from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { createVersion, issueVersionIdempotencyKey } from '../application/specificationThunks'
import type { SpecificationVersion } from '../domain/specification'
import { NOTES_MAX, normalizeNotes } from '../domain/specificationDraft'
import { nextVersionIntent, type VersionIntent } from '../domain/versionIntent'
import { selectCanManageSpecifications } from '../state/specificationSelectors'
import { outcomeOf } from './outcome'
import { engineeringErrorMessage } from './specificationMessages'

export interface CreateVersionDialogProps {
  variantId: string
  /** Versão da própria variante a duplicar (revisão); `null` cria um rascunho vazio. */
  sourceVersionId: string | null
  title: string
  description?: ReactNode
  onClose: () => void
  /** A versão foi criada; quem abriu o diálogo leva à página dela. */
  onCreated: (versionId: string) => void
  /** Recusa ou resultado incerto: a lista de versões precisa ser recarregada. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

const REFRESH_REASONS = ['draft_already_exists', 'archived_variant', 'idempotency_key_reused']

/**
 * "Novo rascunho vazio" e "Criar revisão": uma chave de idempotência por intenção (research R6).
 * A nova tentativa com os mesmos dados reutiliza chave e corpo; dados alterados geram chave nova.
 */
export function CreateVersionDialog({
  variantId,
  sourceVersionId,
  title,
  description,
  onClose,
  onCreated,
  onRefresh,
  returnFocusFallback,
}: CreateVersionDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const canManage = useAppSelector(selectCanManageSpecifications)
  const [notes, setNotes] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [retry, setRetry] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const intentRef = useRef<VersionIntent | null>(null)
  const notesRef = useRef<HTMLTextAreaElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const notesId = useId()
  const hintId = useId()
  const dirty = notes !== ''

  useUnsavedChanges(dirty)

  useEffect(() => {
    if (message) (canManage ? submitRef : cancelRef).current?.focus()
  }, [message, canManage])

  async function requestClose() {
    if (!dirty || (await confirmDiscard())) onClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canManage) return
    const request = { variantId, sourceVersionId, notes: normalizeNotes(notes) }
    const intent = nextVersionIntent(intentRef.current, request, () =>
      dispatch(issueVersionIdempotencyKey()),
    )
    intentRef.current = intent
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    const outcome = outcomeOf<SpecificationVersion>(
      await dispatch(
        createVersion({
          variantId,
          idempotencyKey: intent.key,
          request: { sourceVersionId, notes: request.notes },
        }),
      ),
    )
    submittingRef.current = false
    setSubmitting(false)
    if (outcome.kind === 'done') {
      intentRef.current = null
      onCreated(outcome.value.id)
      return
    }
    if (outcome.kind === 'discarded') return
    const { error } = outcome
    // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    const next = engineeringErrorMessage('create', error)
    // A chave recusada por reuso não serve mais; as demais ficam para o reenvio idêntico.
    if (error.reason === 'idempotency_key_reused') intentRef.current = null
    setMessage(next.text)
    setRetry(next.uncertain)
    if (next.uncertain || (error.reason && REFRESH_REASONS.includes(error.reason))) onRefresh()
  }

  return (
    <Dialog
      title={title}
      description={description}
      onRequestClose={() => void requestClose()}
      initialFocusRef={notesRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        aria-label={title}
        className="flex flex-col gap-3.5"
        onSubmit={(event) => void handleSubmit(event)}
        aria-busy={submitting}
        noValidate
      >
        <div className={fieldClass}>
          <label htmlFor={notesId} className={labelClass}>
            Observação (opcional)
          </label>
          <textarea
            ref={notesRef}
            id={notesId}
            className={inputClass}
            rows={3}
            maxLength={NOTES_MAX}
            value={notes}
            readOnly={submitting}
            aria-describedby={hintId}
            onChange={(event) => {
              setNotes(event.target.value)
              setRetry(false)
            }}
          />
          <p id={hintId} className={fieldHintClass}>
            Até 1.000 caracteres.
          </p>
        </div>
        {message && (
          <p className={formErrorClass} role="alert">
            {message}
          </p>
        )}
        <div className={dialogActionsClass}>
          <button
            ref={cancelRef}
            type="button"
            className={buttonClass()}
            disabled={submitting}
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
            {retry ? 'Tentar de novo' : 'Criar rascunho'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
