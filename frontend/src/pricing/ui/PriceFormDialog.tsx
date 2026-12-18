'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { Variant } from '../../catalog/domain/variant'
import type { CatalogError } from '../../catalog/domain/category'
import { selectCanWriteProducts } from '../../catalog/state/productSelectors'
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
import { loadVariantPrice, setVariantPrice } from '../application/priceThunks'
import { isZeroAmount, parsePriceInput, toPriceInputValue } from '../domain/money'
import type { Amount, PriceInputError } from '../domain/price'
import {
  PRICE_INPUT_ERRORS,
  ZERO_CONFIRMATION,
  priceSaveMessage,
  type PriceMessage,
} from './priceMessages'
import { PRICE_CONFIRM_CLASS } from './priceStyles'

const PRICE_HINT = 'Use vírgula para os centavos. Ex.: 129,90'

export interface PriceFormDialogProps {
  variant: Variant
  /** Preço vigente (`null` = sem preço): define o título e o valor inicial. */
  amount: Amount | null
  onClose: () => void
  /** Preço gravado (`204`); a linha já mostra o valor enviado. */
  onSaved: () => void
  /** A variante não existe mais (`404`): a página fecha o diálogo, avisa e recarrega a lista. */
  onUnavailable: (message: string) => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Diálogo de preço da variante: valida, normaliza e envia o valor exato (FR-009 a FR-016). */
export function PriceFormDialog({
  variant,
  amount,
  onClose,
  onSaved,
  onUnavailable,
  returnFocusFallback,
}: PriceFormDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const confirmDiscard = useConfirmDiscard()
  const canWrite = useAppSelector(selectCanWriteProducts)
  const [baseline] = useState(() => (amount === null ? '' : toPriceInputValue(amount)))
  const [text, setText] = useState(baseline)
  const [inputError, setInputError] = useState<PriceInputError | null>(null)
  const [message, setMessage] = useState<PriceMessage | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirmingZero, setConfirmingZero] = useState(false)
  // Incrementado a cada validação recusada; o foco volta ao campo após o render.
  const [rejections, setRejections] = useState(0)
  const submittingRef = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const prefix = useId()
  const ids = { field: `${prefix}-preco`, hint: `${prefix}-ajuda`, error: `${prefix}-erro` }
  const dirty = text !== baseline

  useUnsavedChanges(dirty)

  // Após uma recusa do servidor, o foco vai ao campo ou volta ao botão de envio.
  useEffect(() => {
    if (!message) return
    const next = !canWrite
      ? cancelRef.current
      : message.field === 'price'
        ? inputRef.current
        : submitRef.current
    next?.focus()
  }, [message, canWrite])

  useEffect(() => {
    if (rejections > 0) inputRef.current?.focus()
  }, [rejections])

  useEffect(() => {
    if (confirmingZero) confirmRef.current?.focus()
  }, [confirmingZero])

  async function requestClose() {
    if (await confirmDiscard()) onClose()
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canWrite) return
    // Sem alteração em "Alterar preço": nada a enviar.
    if (amount !== null && !dirty) {
      onClose()
      return
    }
    const parsed = parsePriceInput(text)
    if (!parsed.ok) {
      setInputError(parsed.error)
      setRejections((count) => count + 1)
      return
    }
    setInputError(null)
    if (isZeroAmount(parsed.amount)) {
      setConfirmingZero(true)
      return
    }
    void send(parsed.amount)
  }

  function confirmZero() {
    const parsed = parsePriceInput(text)
    if (submittingRef.current || !canWrite || !parsed.ok) return
    void send(parsed.amount)
  }

  async function send(value: Amount) {
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    const result = await dispatch(setVariantPrice({ variantId: variant.id, amount: value }))
    submittingRef.current = false
    setSubmitting(false)
    if (setVariantPrice.fulfilled.match(result)) {
      onSaved()
      return
    }
    setConfirmingZero(false)
    if (!result.meta.discarded) handleFailure(result.payload ?? { kind: 'unexpected' })
  }

  function handleFailure(error: CatalogError) {
    // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    const next = priceSaveMessage(error)
    if (error.kind === 'not_found') {
      onUnavailable(next.text)
      return
    }
    setMessage(next)
    // Resultado incerto: confere o preço da linha, sem reenviar a gravação.
    if (next.uncertain) void dispatch(loadVariantPrice({ variantId: variant.id }))
  }

  const priceMessage = message?.field === 'price' ? message : null
  const generalMessage = message?.field === 'general' ? message : null
  const errorText = inputError ? PRICE_INPUT_ERRORS[inputError] : (priceMessage?.text ?? null)
  const invalid = errorText !== null

  return (
    <Dialog
      title={amount === null ? 'Definir preço' : 'Alterar preço'}
      description={`Variante ${variant.sku}`}
      onRequestClose={() => void requestClose()}
      initialFocusRef={inputRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        className="flex flex-col gap-3.5"
        onSubmit={handleSubmit}
        aria-busy={submitting}
        noValidate
      >
        {confirmingZero ? (
          <p className={PRICE_CONFIRM_CLASS}>{ZERO_CONFIRMATION}</p>
        ) : (
          <div className={fieldClass}>
            <label htmlFor={ids.field} className={labelClass}>
              Preço (R$)
            </label>
            <input
              ref={inputRef}
              id={ids.field}
              className={inputClass}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={text}
              readOnly={submitting}
              aria-invalid={invalid ? true : undefined}
              aria-describedby={invalid ? `${ids.error} ${ids.hint}` : ids.hint}
              onChange={(event) => {
                setText(event.target.value)
                setInputError(null)
              }}
            />
            {invalid && (
              <p id={ids.error} className={fieldErrorClass}>
                {errorText}
              </p>
            )}
            <p id={ids.hint} className={fieldHintClass}>
              {PRICE_HINT}
            </p>
          </div>
        )}
        {generalMessage && (
          <p className={formErrorClass} role="alert">
            {generalMessage.text}
          </p>
        )}
        <div className={dialogActionsClass}>
          {confirmingZero ? (
            <>
              <button
                type="button"
                className={buttonClass()}
                disabled={submitting}
                onClick={() => setConfirmingZero(false)}
              >
                Voltar
              </button>
              <button
                ref={confirmRef}
                type="button"
                className={buttonClass({ variant: 'primary' })}
                disabled={submitting || !canWrite}
                onClick={confirmZero}
              >
                Confirmar preço zero
              </button>
            </>
          ) : (
            <>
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
                disabled={submitting || !canWrite}
              >
                Salvar preço
              </button>
            </>
          )}
        </div>
      </form>
    </Dialog>
  )
}
