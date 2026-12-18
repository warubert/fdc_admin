'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { CatalogError } from '../../catalog/domain/category'
import type { Variant } from '../../catalog/domain/variant'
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
import { issueIdempotencyKey, recordStockMovement } from '../application/stockThunks'
import { nextIntent, type MovementIntent } from '../domain/idempotency'
import {
  acceptsUnitCost,
  NOTE_MAX_LENGTH,
  parseQuantity,
  projectedBalance,
  validateMovementDraft,
  type MovementDraft,
  type MovementDraftErrors,
} from '../domain/movementDraft'
import { MANUAL_REASONS, type MovementType } from '../domain/stock'
import { formatQuantity, movementTypeLabel, reasonLabel } from '../domain/stockFormat'
import { selectCanAdjustStock, selectCanSendUnitCost } from '../state/stockSelectors'
import { movementFieldMessage, movementSaveMessage, type MovementMessage } from './stockMessages'
import { STOCK_WARNING_CLASS } from './stockStyles'

const TYPES: readonly MovementType[] = ['inbound', 'outbound', 'adjustment']
const INITIAL_DRAFT: MovementDraft = {
  type: 'inbound',
  quantityText: '',
  reason: '',
  note: '',
  unitCostText: '',
}

export interface MovementFormDialogProps {
  variant: Variant
  /** Saldo atual (só orientação: o servidor decide). */
  balance: number
  onClose: () => void
  /** Movimento confirmado pelo servidor; a página atualiza o histórico e avisa. */
  onRecorded: () => void
  /** Resultado incerto: a página recarrega saldo e histórico; a chave é reutilizada ao reenviar. */
  onUncertain: () => void
  /** A variante não existe mais (`404`): a página fecha o diálogo, avisa e relocaliza. */
  onUnavailable: (message: string) => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Diálogo "Registrar movimento": valida, normaliza e envia com a chave da intenção (US3). */
export function MovementFormDialog({
  variant,
  balance,
  onClose,
  onRecorded,
  onUncertain,
  onUnavailable,
  returnFocusFallback,
}: MovementFormDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const canAdjust = useAppSelector(selectCanAdjustStock)
  const canSendUnitCost = useAppSelector(selectCanSendUnitCost)
  const [draft, setDraft] = useState<MovementDraft>(INITIAL_DRAFT)
  const [errors, setErrors] = useState<MovementDraftErrors>({})
  const [message, setMessage] = useState<MovementMessage | null>(null)
  const [submitting, setSubmitting] = useState(false)
  // Incrementado a cada validação recusada; o foco vai ao primeiro campo inválido após o render.
  const [rejections, setRejections] = useState(0)
  const submittingRef = useRef(false)
  // Intenção corrente: a chave nasce uma vez e só é reutilizada com o mesmo pedido normalizado.
  const intentRef = useRef<MovementIntent | null>(null)
  const typeRef = useRef<HTMLInputElement>(null)
  const quantityRef = useRef<HTMLInputElement>(null)
  const reasonRef = useRef<HTMLSelectElement>(null)
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const unitCostRef = useRef<HTMLInputElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const prefix = useId()
  const id = (name: string) => `${prefix}-${name}`
  const dirty = (Object.keys(INITIAL_DRAFT) as (keyof MovementDraft)[]).some(
    (key) => draft[key] !== INITIAL_DRAFT[key],
  )

  useUnsavedChanges(dirty)

  useEffect(() => {
    if (rejections === 0) return
    const target = errors.quantity
      ? quantityRef
      : errors.reason
        ? reasonRef
        : errors.note
          ? noteRef
          : unitCostRef
    target.current?.focus()
    // Só reage a uma nova recusa, não a cada alteração dos erros.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rejections])

  useEffect(() => {
    if (!message) return
    ;(canAdjust ? submitRef : cancelRef).current?.focus()
  }, [message, canAdjust])

  async function requestClose() {
    if (!dirty || (await confirmDiscard())) onClose()
  }

  function update(change: Partial<MovementDraft>, cleared: (keyof MovementDraftErrors)[] = []) {
    setDraft((current) => ({ ...current, ...change }))
    if (cleared.length > 0) {
      setErrors((current) => {
        const next = { ...current }
        for (const key of cleared) delete next[key]
        return next
      })
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canAdjust) return
    const validation = validateMovementDraft(draft, { canSendUnitCost })
    if (!validation.ok) {
      setErrors(validation.errors)
      setRejections((count) => count + 1)
      return
    }
    setErrors({})
    const intent = nextIntent(intentRef.current, validation.request, () =>
      dispatch(issueIdempotencyKey()),
    )
    intentRef.current = intent
    void send(intent)
  }

  async function send(intent: MovementIntent) {
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    const result = await dispatch(
      recordStockMovement({
        variantId: variant.id,
        request: intent.request,
        idempotencyKey: intent.key,
      }),
    )
    submittingRef.current = false
    setSubmitting(false)
    if (recordStockMovement.fulfilled.match(result)) {
      intentRef.current = null
      onRecorded()
      return
    }
    if (!result.meta.discarded) handleFailure(result.payload ?? { kind: 'unexpected' })
  }

  function handleFailure(error: CatalogError) {
    // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    const next = movementSaveMessage(error)
    if (error.kind === 'not_found') {
      onUnavailable(next.text)
      return
    }
    setMessage(next)
    // Resultado incerto: confere saldo e histórico, sem reenviar sozinho.
    if (next.uncertain) onUncertain()
  }

  const quantity = parseQuantity(draft.quantityText, draft.type)
  const preview =
    draft.type === 'adjustment' && quantity.ok
      ? projectedBalance(balance, { type: 'adjustment', quantity: quantity.quantity })
      : null
  const showUnitCost =
    canSendUnitCost &&
    (draft.type === 'inbound' ||
      (draft.type === 'adjustment' &&
        quantity.ok &&
        acceptsUnitCost('adjustment', quantity.quantity)))
  const noteLabel =
    draft.reason === 'other' ? 'Observação (obrigatória para Outro)' : 'Observação (opcional)'
  const quantityHint =
    draft.type === 'adjustment'
      ? 'Diferença com sinal. Ex.: -2 ou +5.'
      : 'Unidades inteiras, maior que zero.'

  const fieldError = <K extends keyof MovementDraftErrors>(field: K) => {
    const error = errors[field]
    return error ? movementFieldMessage(field, error) : null
  }
  const quantityError = fieldError('quantity')
  const reasonError = fieldError('reason')
  const noteError = fieldError('note')
  const unitCostError = fieldError('unitCost')
  const describedBy = (field: string, error: string | null, hint?: string) =>
    [error ? id(`${field}-erro`) : null, hint].filter(Boolean).join(' ') || undefined

  return (
    <Dialog
      title="Registrar movimento"
      description={`${variant.sku} · Saldo atual: ${formatQuantity(balance)}`}
      onRequestClose={() => void requestClose()}
      initialFocusRef={typeRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        className="flex flex-col gap-3.5"
        onSubmit={handleSubmit}
        aria-busy={submitting}
        noValidate
      >
        <fieldset className="flex flex-col gap-1.5" disabled={submitting}>
          <legend className={labelClass}>Tipo</legend>
          <div className="flex flex-wrap gap-4">
            {TYPES.map((type) => (
              <label key={type} className="flex items-center gap-2 text-sm">
                <input
                  ref={type === 'inbound' ? typeRef : undefined}
                  type="radio"
                  name={id('tipo')}
                  value={type}
                  checked={draft.type === type}
                  onChange={() => update({ type }, ['quantity'])}
                />
                {movementTypeLabel(type)}
              </label>
            ))}
          </div>
        </fieldset>

        <div className={fieldClass}>
          <label htmlFor={id('quantidade')} className={labelClass}>
            Quantidade
          </label>
          <input
            ref={quantityRef}
            id={id('quantidade')}
            className={inputClass}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={draft.quantityText}
            readOnly={submitting}
            aria-invalid={quantityError ? true : undefined}
            aria-describedby={describedBy('quantidade', quantityError, id('quantidade-ajuda'))}
            onChange={(event) => update({ quantityText: event.target.value }, ['quantity'])}
          />
          {quantityError && (
            <p id={id('quantidade-erro')} className={fieldErrorClass}>
              {quantityError}
            </p>
          )}
          <p id={id('quantidade-ajuda')} className={fieldHintClass}>
            {quantityHint}
          </p>
          {preview !== null && (
            <p className={fieldHintClass}>
              Saldo previsto: {formatQuantity(preview)}
              {preview < 0 && (
                <span className={STOCK_WARNING_CLASS}> O saldo ficaria negativo.</span>
              )}
            </p>
          )}
        </div>

        <div className={fieldClass}>
          <label htmlFor={id('motivo')} className={labelClass}>
            Motivo
          </label>
          <select
            ref={reasonRef}
            id={id('motivo')}
            className={inputClass}
            value={draft.reason}
            disabled={submitting}
            aria-invalid={reasonError ? true : undefined}
            aria-describedby={describedBy('motivo', reasonError)}
            onChange={(event) =>
              update({ reason: event.target.value as MovementDraft['reason'] }, ['reason', 'note'])
            }
          >
            <option value="">Selecione…</option>
            {MANUAL_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {reasonLabel(reason)}
              </option>
            ))}
          </select>
          {reasonError && (
            <p id={id('motivo-erro')} className={fieldErrorClass}>
              {reasonError}
            </p>
          )}
        </div>

        <div className={fieldClass}>
          <label htmlFor={id('observacao')} className={labelClass}>
            {noteLabel}
          </label>
          <textarea
            ref={noteRef}
            id={id('observacao')}
            className={inputClass}
            rows={3}
            value={draft.note}
            readOnly={submitting}
            aria-invalid={noteError ? true : undefined}
            aria-describedby={describedBy('observacao', noteError, id('observacao-contador'))}
            onChange={(event) => update({ note: event.target.value }, ['note'])}
          />
          {noteError && (
            <p id={id('observacao-erro')} className={fieldErrorClass}>
              {noteError}
            </p>
          )}
          <p id={id('observacao-contador')} className={fieldHintClass}>
            {draft.note.length}/{NOTE_MAX_LENGTH}
          </p>
        </div>

        {showUnitCost && (
          <div className={fieldClass}>
            <label htmlFor={id('custo')} className={labelClass}>
              Custo unitário (R$)
            </label>
            <input
              ref={unitCostRef}
              id={id('custo')}
              className={inputClass}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={draft.unitCostText}
              readOnly={submitting}
              aria-invalid={unitCostError ? true : undefined}
              aria-describedby={describedBy('custo', unitCostError, id('custo-ajuda'))}
              onChange={(event) => update({ unitCostText: event.target.value }, ['unitCost'])}
            />
            {unitCostError && (
              <p id={id('custo-erro')} className={fieldErrorClass}>
                {unitCostError}
              </p>
            )}
            <p id={id('custo-ajuda')} className={fieldHintClass}>
              Opcional. Até seis casas decimais. Ex.: 12,345678
            </p>
          </div>
        )}

        {message && (
          <p className={formErrorClass} role="alert">
            {message.text}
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
            disabled={submitting || !canAdjust}
          >
            Registrar
          </button>
        </div>
      </form>
    </Dialog>
  )
}
