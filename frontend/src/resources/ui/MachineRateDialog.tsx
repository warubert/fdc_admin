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
import { addRate, issueRateIdempotencyKey } from '../application/rateThunks'
import { formatCivilDate } from '../domain/civilDate'
import type { CivilDate, RateOwner } from '../domain/rate'
import {
  EMPTY_MACHINE_RATE_DRAFT,
  machineRatePreview,
  validateMachineRateDraft,
  type MachineRateDraft,
  type MachineRateDraftErrors,
} from '../domain/rateDraft'
import { formatRateBrl } from '../domain/resourceFormat'
import { nextRateIntent, type RateIntent } from '../domain/rateIntent'
import { selectCanManageRates } from '../state/resourceSelectors'
import { outcomeOf } from './outcome'
import {
  MACHINE_RATE_FIELDS,
  RATE_FIELD_ERRORS,
  RATE_UTC_NOTE,
  resourceErrorMessage,
} from './resourceMessages'

export interface MachineRateDialogProps {
  owner: RateOwner
  /** Primeira data aceita (orientação; o servidor decide). */
  minimumStart: CivilDate
  onClose: () => void
  onAdded: () => void
  /** A máquina não existe mais (`404`). */
  onUnavailable: () => void
  /** Recusa ou resultado incerto: o histórico precisa ser recarregado. */
  onRefresh: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** "Incluir taxa de máquina": uma chave de idempotência por intenção (research R8). */
export function MachineRateDialog({
  owner,
  minimumStart,
  onClose,
  onAdded,
  onUnavailable,
  onRefresh,
  returnFocusFallback,
}: MachineRateDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const canManage = useAppSelector(selectCanManageRates)
  const [draft, setDraft] = useState<MachineRateDraft>(EMPTY_MACHINE_RATE_DRAFT)
  const [errors, setErrors] = useState<MachineRateDraftErrors>({})
  const [message, setMessage] = useState<string | null>(null)
  const [retry, setRetry] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const intentRef = useRef<RateIntent | null>(null)
  const depreciationRef = useRef<HTMLInputElement>(null)
  const energyRef = useRef<HTMLInputElement>(null)
  const maintenanceRef = useRef<HTMLInputElement>(null)
  const dateRef = useRef<HTMLInputElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const ids = {
    depreciation: useId(),
    depreciationError: useId(),
    energy: useId(),
    energyError: useId(),
    maintenance: useId(),
    maintenanceError: useId(),
    valueHint: useId(),
    date: useId(),
    dateError: useId(),
    dateHint: useId(),
  }
  const dirty = (Object.keys(draft) as (keyof MachineRateDraft)[]).some(
    (key) => draft[key] !== EMPTY_MACHINE_RATE_DRAFT[key],
  )

  useUnsavedChanges(dirty)

  useEffect(() => {
    if (message) (canManage ? submitRef : cancelRef).current?.focus()
  }, [message, canManage])

  async function requestClose() {
    if (!dirty || (await confirmDiscard())) onClose()
  }

  function update(patch: Partial<MachineRateDraft>, cleared: keyof MachineRateDraftErrors) {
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
    const validation = validateMachineRateDraft(draft)
    if (!validation.ok) {
      setErrors(validation.errors)
      const { errors: failed } = validation
      const target = failed.depreciation
        ? depreciationRef
        : failed.energy
          ? energyRef
          : failed.maintenance
            ? maintenanceRef
            : dateRef
      target.current?.focus()
      return
    }
    setErrors({})
    const intent = nextRateIntent(intentRef.current, owner, validation.request, () =>
      dispatch(issueRateIdempotencyKey()),
    )
    intentRef.current = intent
    void send(intent)
  }

  async function send(intent: RateIntent) {
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    const outcome = outcomeOf(await dispatch(addRate({ owner, intent })))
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
    if (error.kind === 'not_found') {
      onUnavailable()
      return
    }
    const next = resourceErrorMessage('rate_add', error)
    // A chave recusada por reuso não serve mais; as demais ficam para o reenvio idêntico.
    if (error.reason === 'idempotency_key_reused') intentRef.current = null
    setMessage(next.text)
    setRetry(next.uncertain)
    onRefresh()
  }

  const preview = machineRatePreview(draft)
  const dateError = errors.effectiveFrom ? RATE_FIELD_ERRORS.date[errors.effectiveFrom] : null
  const components = [
    {
      key: 'depreciation',
      field: 'depreciationText',
      ref: depreciationRef,
      id: ids.depreciation,
      errorId: ids.depreciationError,
    },
    {
      key: 'energy',
      field: 'energyText',
      ref: energyRef,
      id: ids.energy,
      errorId: ids.energyError,
    },
    {
      key: 'maintenance',
      field: 'maintenanceText',
      ref: maintenanceRef,
      id: ids.maintenance,
      errorId: ids.maintenanceError,
    },
  ] as const

  return (
    <Dialog
      title="Incluir taxa de máquina"
      onRequestClose={() => void requestClose()}
      initialFocusRef={depreciationRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        className="flex flex-col gap-3.5"
        onSubmit={handleSubmit}
        aria-busy={submitting}
        noValidate
      >
        {components.map(({ key, field, ref, id, errorId }) => {
          const error = errors[key] ? RATE_FIELD_ERRORS.value[errors[key]] : null
          return (
            <div key={key} className={fieldClass}>
              <label htmlFor={id} className={labelClass}>
                {MACHINE_RATE_FIELDS[key]}
              </label>
              <input
                ref={ref}
                id={id}
                className={inputClass}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={draft[field]}
                readOnly={submitting}
                aria-invalid={error ? true : undefined}
                aria-describedby={[error ? errorId : null, ids.valueHint].filter(Boolean).join(' ')}
                onChange={(event) => update({ [field]: event.target.value }, key)}
              />
              {error && (
                <p id={errorId} className={fieldErrorClass}>
                  {error}
                </p>
              )}
            </div>
          )
        })}
        <p id={ids.valueHint} className={fieldHintClass}>
          Use vírgula para os centavos, com até seis casas decimais.
        </p>
        {preview !== null && (
          <p className="text-sm font-bold" aria-live="polite">
            Total previsto: {formatRateBrl(preview)} por hora
            <span className="block text-xs font-normal text-muted">
              Prévia: o total oficial é calculado pelo servidor.
            </span>
          </p>
        )}
        <div className={fieldClass}>
          <label htmlFor={ids.date} className={labelClass}>
            Início da vigência
          </label>
          <input
            ref={dateRef}
            id={ids.date}
            className={inputClass}
            type="date"
            value={draft.effectiveFromText}
            readOnly={submitting}
            aria-invalid={dateError ? true : undefined}
            aria-describedby={[dateError ? ids.dateError : null, ids.dateHint]
              .filter(Boolean)
              .join(' ')}
            onChange={(event) => update({ effectiveFromText: event.target.value }, 'effectiveFrom')}
          />
          {dateError && (
            <p id={ids.dateError} className={fieldErrorClass}>
              {dateError}
            </p>
          )}
          <p id={ids.dateHint} className={fieldHintClass}>
            <span className="block">{RATE_UTC_NOTE}</span>
            <span className="block">Data mínima: {formatCivilDate(minimumStart)}</span>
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
            {retry ? 'Tentar de novo' : 'Salvar taxa'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
