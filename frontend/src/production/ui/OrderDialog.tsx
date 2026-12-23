'use client'

import { useId, useRef, useState, type FormEvent } from 'react'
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
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { createOrder, issueProductionIdempotencyKey, updateOrder } from '../application/orderThunks'
import {
  draftFromOrder,
  toCreateRequest,
  toUpdateRequest,
  validateOrderDraft,
  type OrderDraft,
  type OrderDraftErrors,
  type OrderDraftValue,
} from '../domain/orderDraft'
import { nextProductionIntent, type ProductionIntent } from '../domain/productionIntent'
import type { CreateOrderRequest, Order } from '../domain/productionOrder'
import { selectCanManageProduction } from '../state/productionSelectors'
import { useProductionWrite } from './useProductionWrite'

const QUANTITY_ERRORS: Record<NonNullable<OrderDraftErrors['quantity']>, string> = {
  required: 'Informe a quantidade.',
  out_of_range: 'A quantidade deve estar entre 1 e 1.000.000.',
  invalid: 'Use apenas números inteiros.',
}

export type OrderDialogProps = {
  onClose: () => void
  /** Pede a recarga da ordem aberta (conflito de revisão ou resultado incerto). */
  onReload?: () => void
  returnFocusFallback?: () => HTMLElement | null
} & (
  | { mode: 'create'; variantId: string; onCreated: (order: Order) => void }
  | { mode: 'edit'; order: Order; onSaved: () => void }
)

/**
 * Criar (pela variante) e editar a ordem. Na criação, uma chave de idempotência por intenção
 * (R5): a nova tentativa com os mesmos dados reutiliza a chave; dados alterados geram chave nova.
 * Na edição, a revisão vem da ordem lida e nada é repetido automaticamente.
 */
export function OrderDialog(props: OrderDialogProps) {
  const { onClose, onReload, returnFocusFallback } = props
  const dispatch = useAppDispatch()
  const confirmDiscard = useConfirmDiscard()
  const canManage = useAppSelector(selectCanManageProduction)
  const write = useProductionWrite()
  const initial: OrderDraft =
    props.mode === 'edit'
      ? draftFromOrder(props.order)
      : { quantityText: '', dueDate: '', note: '' }
  const [draft, setDraft] = useState<OrderDraft>(initial)
  const [errors, setErrors] = useState<OrderDraftErrors>({})
  const intentRef = useRef<ProductionIntent<CreateOrderRequest> | null>(null)
  const quantityRef = useRef<HTMLInputElement>(null)
  const quantityId = useId()
  const dueId = useId()
  const noteId = useId()
  const hintId = useId()
  const dirty =
    draft.quantityText !== initial.quantityText ||
    draft.dueDate !== initial.dueDate ||
    draft.note !== initial.note
  const title = props.mode === 'create' ? 'Nova ordem' : 'Editar ordem'
  const edit = props.mode === 'edit'

  useUnsavedChanges(dirty)

  async function requestClose() {
    if (write.submitting) return
    if (!dirty || (await confirmDiscard())) onClose()
  }

  function change(patch: Partial<OrderDraft>) {
    setDraft((current) => ({ ...current, ...patch }))
    write.clearFailure()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (write.submitting || !canManage) return
    const result = validateOrderDraft(draft)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    const value: OrderDraftValue = result.value
    if (props.mode === 'create') {
      const request = toCreateRequest(props.variantId, value)
      const intent = nextProductionIntent(intentRef.current, request, () =>
        dispatch(issueProductionIdempotencyKey()),
      )
      intentRef.current = intent
      const outcome = await write.run<Order>(() =>
        dispatch(createOrder({ key: intent.key, request })),
      )
      if (outcome?.kind === 'done') {
        intentRef.current = null
        props.onCreated(outcome.value)
      } else if (outcome?.kind === 'failed' && outcome.error.code === 'idempotency_key_reused') {
        // A chave recusada por reuso não serve mais; o reenvio usa uma nova.
        intentRef.current = null
      }
      return
    }
    const request = toUpdateRequest(props.order, value)
    const outcome = await write.run(() => dispatch(updateOrder({ id: props.order.id, request })))
    if (outcome?.kind === 'done') props.onSaved()
  }

  const failure = write.failure
  const submitLabel = failure?.retry ? 'Tentar de novo' : edit ? 'Salvar' : 'Criar ordem'

  return (
    <Dialog
      title={title}
      onRequestClose={() => void requestClose()}
      initialFocusRef={quantityRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        aria-label={title}
        className="flex flex-col gap-3.5"
        onSubmit={(event) => void handleSubmit(event)}
        aria-busy={write.submitting}
        noValidate
      >
        <div className={fieldClass}>
          <label htmlFor={quantityId} className={labelClass}>
            Quantidade
          </label>
          <input
            ref={quantityRef}
            id={quantityId}
            className={inputClass}
            inputMode="numeric"
            autoComplete="off"
            value={draft.quantityText}
            readOnly={write.submitting}
            aria-invalid={errors.quantity ? true : undefined}
            aria-describedby={errors.quantity ? `${quantityId}-error` : undefined}
            onChange={(event) => change({ quantityText: event.target.value })}
          />
          {errors.quantity && (
            <p id={`${quantityId}-error`} className={fieldErrorClass}>
              {QUANTITY_ERRORS[errors.quantity]}
            </p>
          )}
        </div>
        <div className={fieldClass}>
          <label htmlFor={dueId} className={labelClass}>
            Prazo (opcional)
          </label>
          <input
            id={dueId}
            type="date"
            className={inputClass}
            value={draft.dueDate}
            readOnly={write.submitting}
            aria-invalid={errors.dueDate ? true : undefined}
            onChange={(event) => change({ dueDate: event.target.value })}
          />
          {errors.dueDate && <p className={fieldErrorClass}>Informe uma data válida.</p>}
        </div>
        <div className={fieldClass}>
          <label htmlFor={noteId} className={labelClass}>
            Observação (opcional)
          </label>
          <textarea
            id={noteId}
            className={inputClass}
            rows={3}
            value={draft.note}
            readOnly={write.submitting}
            aria-invalid={errors.note ? true : undefined}
            aria-describedby={hintId}
            onChange={(event) => change({ note: event.target.value })}
          />
          <p id={hintId} className={fieldHintClass}>
            Até 1.000 caracteres.
          </p>
          {errors.note && (
            <p className={fieldErrorClass}>A observação deve ter até 1.000 caracteres.</p>
          )}
        </div>
        {failure && (
          <div className="flex flex-col items-start gap-2">
            <p className={formErrorClass} role="alert">
              {failure.text}
            </p>
            {failure.reload && onReload && (
              <button type="button" className={buttonClass()} onClick={onReload}>
                Recarregar ordem
              </button>
            )}
          </div>
        )}
        <div className={dialogActionsClass}>
          <button
            type="button"
            className={buttonClass()}
            disabled={write.submitting}
            onClick={() => void requestClose()}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className={buttonClass({ variant: 'primary' })}
            disabled={write.submitting || !canManage}
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
