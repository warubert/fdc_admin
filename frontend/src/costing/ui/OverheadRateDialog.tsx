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
import { createOverheadRate, issueOverheadIdempotencyKey } from '../application/overheadRateThunks'
import {
  EMPTY_OVERHEAD_RATE_DRAFT,
  validateOverheadRate,
  type OverheadRateDraft,
  type OverheadRateDraftErrors,
} from '../domain/overheadRateDraft'
import { nextOverheadIntent, type OverheadIntent } from '../domain/overheadRateIntent'
import { selectCanManageCosting } from '../state/costingSelectors'
import { overheadOutcomeOf } from './overheadOutcome'
import { EFFECTIVE_FROM_ERRORS, HOURLY_RATE_ERRORS, overheadErrorMessage } from './overheadMessages'

export interface OverheadRateDialogProps {
  onClose: () => void
  onAdded: () => void
  /** Recusa ou resultado incerto: o histórico precisa ser recarregado. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** "Incluir taxa": uma chave de idempotência por intenção (research R5). */
export function OverheadRateDialog({
  onClose,
  onAdded,
  onRefresh,
  returnFocusFallback,
}: OverheadRateDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const canManage = useAppSelector(selectCanManageCosting)
  const [draft, setDraft] = useState<OverheadRateDraft>(EMPTY_OVERHEAD_RATE_DRAFT)
  const [errors, setErrors] = useState<OverheadRateDraftErrors>({})
  const [message, setMessage] = useState<string | null>(null)
  const [retry, setRetry] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const intentRef = useRef<OverheadIntent | null>(null)
  const valueRef = useRef<HTMLInputElement>(null)
  const dateRef = useRef<HTMLInputElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const ids = {
    value: useId(),
    valueError: useId(),
    valueHint: useId(),
    date: useId(),
    dateError: useId(),
  }
  const dirty =
    draft.hourlyRate !== EMPTY_OVERHEAD_RATE_DRAFT.hourlyRate ||
    draft.effectiveFrom !== EMPTY_OVERHEAD_RATE_DRAFT.effectiveFrom

  useUnsavedChanges(dirty)

  useEffect(() => {
    if (message) (canManage ? submitRef : cancelRef).current?.focus()
  }, [message, canManage])

  async function requestClose() {
    if (!dirty || (await confirmDiscard())) onClose()
  }

  function update(patch: Partial<OverheadRateDraft>, cleared: keyof OverheadRateDraftErrors) {
    setDraft((current) => ({ ...current, ...patch }))
    setRetry(false)
    setErrors((current) => {
      const next = { ...current }
      delete next[cleared]
      return next
    })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canManage) return
    const validation = validateOverheadRate(draft)
    if (!validation.ok) {
      setErrors(validation.errors)
      ;(validation.errors.hourlyRate ? valueRef : dateRef).current?.focus()
      return
    }
    setErrors({})
    const intent = nextOverheadIntent(intentRef.current, validation.request, () =>
      dispatch(issueOverheadIdempotencyKey()),
    )
    intentRef.current = intent
    void send(intent)
  }

  async function send(intent: OverheadIntent) {
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    const outcome = overheadOutcomeOf(
      await dispatch(createOverheadRate({ idempotencyKey: intent.key, request: intent.request })),
    )
    submittingRef.current = false
    setSubmitting(false)
    if (outcome.kind === 'done') {
      intentRef.current = null
      onAdded()
      return
    }
    if (outcome.kind === 'discarded') return
    const { error } = outcome
    // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    const next = overheadErrorMessage('create', error)
    // A chave recusada por reuso não serve mais; as demais ficam para o reenvio idêntico.
    if (error.code === 'idempotency_key_reused') intentRef.current = null
    setMessage(next.text)
    setRetry(next.uncertain)
    onRefresh()
  }

  const valueError = errors.hourlyRate ? HOURLY_RATE_ERRORS[errors.hourlyRate] : null
  const dateError = errors.effectiveFrom ? EFFECTIVE_FROM_ERRORS[errors.effectiveFrom] : null

  return (
    <Dialog
      title="Incluir taxa de overhead"
      onRequestClose={() => void requestClose()}
      initialFocusRef={valueRef}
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
          <label htmlFor={ids.value} className={labelClass}>
            Valor por hora (R$)
          </label>
          <input
            ref={valueRef}
            id={ids.value}
            className={inputClass}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={draft.hourlyRate}
            readOnly={submitting}
            aria-invalid={valueError ? true : undefined}
            aria-describedby={[valueError ? ids.valueError : null, ids.valueHint]
              .filter(Boolean)
              .join(' ')}
            onChange={(event) => update({ hourlyRate: event.target.value }, 'hourlyRate')}
          />
          {valueError && (
            <p id={ids.valueError} className={fieldErrorClass}>
              {valueError}
            </p>
          )}
          <p id={ids.valueHint} className={fieldHintClass}>
            Use vírgula para os centavos, com até seis casas decimais.
          </p>
        </div>
        <div className={fieldClass}>
          <label htmlFor={ids.date} className={labelClass}>
            Início da vigência
          </label>
          <input
            ref={dateRef}
            id={ids.date}
            className={inputClass}
            type="date"
            value={draft.effectiveFrom}
            readOnly={submitting}
            aria-invalid={dateError ? true : undefined}
            aria-describedby={dateError ? ids.dateError : undefined}
            onChange={(event) => update({ effectiveFrom: event.target.value }, 'effectiveFrom')}
          />
          {dateError && (
            <p id={ids.dateError} className={fieldErrorClass}>
              {dateError}
            </p>
          )}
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
            {retry ? 'Tentar de novo' : 'Incluir taxa'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
