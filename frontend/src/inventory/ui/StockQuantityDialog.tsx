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
import { issueIdempotencyKey, setVariantStock } from '../application/stockThunks'
import { nextIntent, type StockSetIntent } from '../domain/idempotency'
import type { StockSetResult } from '../domain/stock'
import {
  draftFromBalance,
  isStockDraftDirty,
  NOTE_MAX_LENGTH,
  parseStockQuantity,
  stockDifference,
  validateStockDraft,
  type StockDraft,
  type StockDraftErrors,
} from '../domain/stockDraft'
import { formatDelta, formatQuantity } from '../domain/stockFormat'
import { selectCanAdjustStock } from '../state/stockSelectors'
import { stockFieldMessage, stockSetMessage, type StockSetMessage } from './stockMessages'

export interface StockQuantityDialogProps {
  variant: Variant
  /** Saldo atual: valor inicial do campo e base da diferença (só orientação). */
  balance: number
  onClose: () => void
  /** Quantidade confirmada pelo servidor; a página atualiza o histórico e avisa. */
  onSaved: (result: StockSetResult) => void
  /** Resultado incerto: a página recarrega saldo e histórico; a chave é reutilizada ao reenviar. */
  onUncertain: () => void
  /** A variante não existe mais (`404`): a página fecha o diálogo, avisa e relocaliza. */
  onUnavailable: (message: string) => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Diálogo "Definir quantidade": o estoque é um número; a diferença vira ajuste no histórico. */
export function StockQuantityDialog({
  variant,
  balance,
  onClose,
  onSaved,
  onUncertain,
  onUnavailable,
  returnFocusFallback,
}: StockQuantityDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const canAdjust = useAppSelector(selectCanAdjustStock)
  const [draft, setDraft] = useState<StockDraft>(() => draftFromBalance(balance))
  const [errors, setErrors] = useState<StockDraftErrors>({})
  const [message, setMessage] = useState<StockSetMessage | null>(null)
  const [submitting, setSubmitting] = useState(false)
  // Incrementado a cada validação recusada; o foco vai ao primeiro campo inválido após o render.
  const [rejections, setRejections] = useState(0)
  const submittingRef = useRef(false)
  // Intenção corrente: a chave nasce uma vez e só é reutilizada com o mesmo pedido normalizado.
  const intentRef = useRef<StockSetIntent | null>(null)
  const quantityRef = useRef<HTMLInputElement>(null)
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const prefix = useId()
  const id = (name: string) => `${prefix}-${name}`
  const dirty = isStockDraftDirty(draft, balance)

  useUnsavedChanges(dirty)

  useEffect(() => {
    if (rejections === 0) return
    ;(errors.quantity ? quantityRef : noteRef).current?.focus()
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

  function update(change: Partial<StockDraft>, cleared: keyof StockDraftErrors) {
    setDraft((current) => ({ ...current, ...change }))
    setErrors((current) => {
      const next = { ...current }
      delete next[cleared]
      return next
    })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canAdjust) return
    const validation = validateStockDraft(draft)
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

  async function send(intent: StockSetIntent) {
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    const result = await dispatch(
      setVariantStock({
        variantId: variant.id,
        request: intent.request,
        idempotencyKey: intent.key,
      }),
    )
    submittingRef.current = false
    setSubmitting(false)
    if (setVariantStock.fulfilled.match(result)) {
      intentRef.current = null
      onSaved(result.payload)
      return
    }
    if (!result.meta.discarded) handleFailure(result.payload ?? { kind: 'unexpected' })
  }

  function handleFailure(error: CatalogError) {
    // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    const next = stockSetMessage(error)
    if (error.kind === 'not_found') {
      onUnavailable(next.text)
      return
    }
    setMessage(next)
    // Resultado incerto: confere saldo e histórico, sem reenviar sozinho.
    if (next.uncertain) onUncertain()
  }

  const parsed = parseStockQuantity(draft.quantityText)
  const difference = parsed.ok ? stockDifference(balance, parsed.quantity) : null
  const quantityError = errors.quantity ? stockFieldMessage('quantity', errors.quantity) : null
  const noteError = errors.note ? stockFieldMessage('note', errors.note) : null
  const describedBy = (field: string, error: string | null, hint: string) =>
    [error ? id(`${field}-erro`) : null, hint].filter(Boolean).join(' ')

  return (
    <Dialog
      title="Definir quantidade"
      description={`${variant.sku} · Saldo atual: ${formatQuantity(balance)}`}
      onRequestClose={() => void requestClose()}
      initialFocusRef={quantityRef}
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
            onChange={(event) => update({ quantityText: event.target.value }, 'quantity')}
          />
          {quantityError && (
            <p id={id('quantidade-erro')} className={fieldErrorClass}>
              {quantityError}
            </p>
          )}
          <p id={id('quantidade-ajuda')} className={fieldHintClass}>
            Unidades inteiras, a partir de zero. A diferença fica registrada no histórico como
            contagem de inventário.
          </p>
          {difference !== null && (
            <p className={fieldHintClass}>
              {difference === 0
                ? 'Sem diferença em relação ao saldo atual.'
                : `Diferença: ${formatDelta(difference)}`}
            </p>
          )}
        </div>

        <div className={fieldClass}>
          <label htmlFor={id('observacao')} className={labelClass}>
            Observação (opcional)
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
            onChange={(event) => update({ note: event.target.value }, 'note')}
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
            Salvar
          </button>
        </div>
      </form>
    </Dialog>
  )
}
