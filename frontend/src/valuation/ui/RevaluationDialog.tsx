'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useConfirmDiscard, useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { formatMoney } from '../../shared/domain/decimalDisplay'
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
import { useAppDispatch } from '../../store/hooks'
import { issueValuationIdempotencyKey, revalueItem } from '../application/valuationThunks'
import type { RevaluationRequest, ValuationEntry, ValuationItemKind } from '../domain/valuation'
import {
  REASON_MAX_LENGTH,
  validateRevaluation,
  type RevaluationDraft,
  type RevaluationErrors,
} from '../domain/valuationDraft'
import { nextValuationIntent, type ValuationIntent } from '../domain/valuationIntent'
import { RETRY, revaluationFieldMessage } from './valuationMessages'
import { useValuationWrite } from './useValuationWrite'

export interface RevaluationDialogProps {
  itemKind: ValuationItemKind
  itemId: string
  /** Valor em estoque quando o diálogo abriu (a validação "igual ao atual" usa este). */
  currentValue: string
  onClose: () => void
  onDone: (entry: ValuationEntry) => void
  /** Resultado incerto: a página confere a valorização sem fechar o diálogo. */
  onUncertain: () => void
  returnFocusFallback?: () => HTMLElement | null
}

const isUncertainKind = (kind: string) =>
  kind === 'network' || kind === 'unexpected' || kind === 'unavailable'

/** Diálogo "Reavaliar": novo valor em estoque e motivo, com a chave da intenção. */
export function RevaluationDialog({
  itemKind,
  itemId,
  currentValue,
  onClose,
  onDone,
  onUncertain,
  returnFocusFallback,
}: RevaluationDialogProps) {
  const dispatch = useAppDispatch()
  const confirmDiscard = useConfirmDiscard()
  const { submitting, failure, run } = useValuationWrite('revaluation')
  const [draft, setDraft] = useState<RevaluationDraft>({ stockValue: '', reason: '' })
  const [errors, setErrors] = useState<RevaluationErrors>({})
  const [rejections, setRejections] = useState(0)
  const intentRef = useRef<ValuationIntent<RevaluationRequest> | null>(null)
  const valueRef = useRef<HTMLInputElement>(null)
  const reasonRef = useRef<HTMLTextAreaElement>(null)
  const prefix = useId()
  const id = (name: string) => `${prefix}-${name}`
  const dirty = draft.stockValue !== '' || draft.reason !== ''

  useUnsavedChanges(dirty)

  useEffect(() => {
    if (rejections === 0) return
    ;(errors.stockValue ? valueRef : reasonRef).current?.focus()
    // Só reage a uma nova recusa, não a cada alteração dos erros.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rejections])

  async function requestClose() {
    if (!dirty || (await confirmDiscard())) onClose()
  }

  function update(change: Partial<RevaluationDraft>, cleared: (keyof RevaluationErrors)[]) {
    setDraft((current) => ({ ...current, ...change }))
    setErrors((current) => {
      const next = { ...current }
      for (const key of cleared) delete next[key]
      return next
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    const validation = validateRevaluation(draft, currentValue)
    if (!validation.ok) {
      setErrors(validation.errors)
      setRejections((count) => count + 1)
      return
    }
    setErrors({})
    const intent = nextValuationIntent(intentRef.current, validation.request, () =>
      dispatch(issueValuationIdempotencyKey()),
    )
    intentRef.current = intent
    const outcome = await run<ValuationEntry>(() =>
      dispatch(
        revalueItem({
          kind: itemKind,
          itemId,
          idempotencyKey: intent.key,
          request: intent.request,
        }),
      ),
    )
    if (outcome === null) return
    if (outcome.kind === 'done') {
      intentRef.current = null
      onDone(outcome.value)
    } else if (outcome.kind === 'failed' && isUncertainKind(outcome.error.kind)) {
      onUncertain()
    }
  }

  const valueError = errors.stockValue
    ? revaluationFieldMessage('stockValue', errors.stockValue)
    : null
  const reasonError = errors.reason ? revaluationFieldMessage('reason', errors.reason) : null

  return (
    <Dialog
      title="Reavaliar"
      description={`Valor atual em estoque: ${formatMoney(currentValue)}`}
      onRequestClose={() => void requestClose()}
      initialFocusRef={valueRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        className="flex flex-col gap-3.5"
        onSubmit={(event) => void handleSubmit(event)}
        aria-busy={submitting}
        noValidate
      >
        <div className={fieldClass}>
          <label htmlFor={id('valor')} className={labelClass}>
            Novo valor em estoque (R$)
          </label>
          <input
            ref={valueRef}
            id={id('valor')}
            className={inputClass}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={draft.stockValue}
            readOnly={submitting}
            aria-invalid={valueError ? true : undefined}
            aria-describedby={valueError ? id('valor-erro') : undefined}
            onChange={(event) => update({ stockValue: event.target.value }, ['stockValue'])}
          />
          {valueError && (
            <p id={id('valor-erro')} className={fieldErrorClass}>
              {valueError}
            </p>
          )}
        </div>

        <div className={fieldClass}>
          <label htmlFor={id('motivo')} className={labelClass}>
            Motivo
          </label>
          <textarea
            ref={reasonRef}
            id={id('motivo')}
            className={inputClass}
            rows={3}
            maxLength={REASON_MAX_LENGTH}
            value={draft.reason}
            readOnly={submitting}
            aria-invalid={reasonError ? true : undefined}
            aria-describedby={[reasonError ? id('motivo-erro') : null, id('motivo-contador')]
              .filter(Boolean)
              .join(' ')}
            onChange={(event) => update({ reason: event.target.value }, ['reason'])}
          />
          {reasonError && (
            <p id={id('motivo-erro')} className={fieldErrorClass}>
              {reasonError}
            </p>
          )}
          <p id={id('motivo-contador')} className={fieldHintClass}>
            {draft.reason.length}/{REASON_MAX_LENGTH}
          </p>
        </div>

        {failure && (
          <p className={formErrorClass} role="alert">
            {failure.text}
          </p>
        )}
        <div className={dialogActionsClass}>
          <button
            type="button"
            className={buttonClass()}
            disabled={submitting}
            onClick={() => void requestClose()}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className={buttonClass({ variant: 'primary' })}
            disabled={submitting}
          >
            {failure?.uncertain ? RETRY : 'Registrar reavaliação'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
