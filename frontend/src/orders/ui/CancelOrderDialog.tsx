'use client'

import { useState, type FormEvent } from 'react'
import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass, formErrorClass, inputClass } from '../../shared/ui/styles'
import { useAppDispatch } from '../../store/hooks'
import { cancelOrder } from '../application/orderThunks'
import {
  NOTE_MAX_LENGTH,
  toCancelRequest,
  validateCancelDraft,
  type CancelDraft,
  type CancelDraftErrors,
} from '../domain/cancelDraft'
import { STORE_CANCEL_REASONS, type OrderDetail } from '../domain/order'
import { canOfferCancel } from '../domain/orderActions'
import { CANCEL_REASON_LABELS } from '../domain/orderLabels'
import { OrderField } from './OrderField'
import { cancelFieldMessage, orderErrorMessage } from './orderMessages'
import { useFocusInvalid } from './useFocusInvalid'
import { useOrderActionDialog } from './useOrderActionDialog'

export interface CancelOrderDialogProps {
  order: OrderDetail
  onClose: () => void
  onDone: () => void
  onUncertain: () => void
  returnFocusFallback?: () => HTMLElement | null
}

export function CancelOrderDialog({
  order,
  onClose,
  onDone,
  onUncertain,
  returnFocusFallback,
}: CancelOrderDialogProps) {
  const dispatch = useAppDispatch()
  const [draft, setDraft] = useState<CancelDraft>({ reason: '', note: '' })
  const [errors, setErrors] = useState<CancelDraftErrors>({})
  const { formRef, reject } = useFocusInvalid()
  const dirty = draft.reason !== '' || draft.note !== ''
  const { error, submitting, blocked, submitRef, cancelRef, requestClose, send } =
    useOrderActionDialog(dirty, onClose)

  function update(change: Partial<CancelDraft>) {
    setDraft((current) => ({ ...current, ...change }))
    setErrors({})
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validateCancelDraft(draft)
    setErrors(found)
    if (Object.keys(found).length > 0) return reject()
    const done = await send(
      () => dispatch(cancelOrder({ orderId: order.id, request: toCancelRequest(draft) })),
      (failure) => {
        if (failure.kind !== 'network') return false
        onUncertain()
        return true
      },
    )
    if (done) onDone()
  }

  return (
    <Dialog
      title={`Cancelar pedido nº ${order.number}`}
      onRequestClose={() => void requestClose()}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        ref={formRef}
        className="flex flex-col gap-3.5"
        onSubmit={(event) => void handleSubmit(event)}
        aria-busy={submitting}
        noValidate
      >
        <OrderField
          label="Motivo"
          error={errors.reason && cancelFieldMessage('reason', errors.reason)}
        >
          {(control) => (
            <select
              {...control}
              className={inputClass}
              value={draft.reason}
              disabled={submitting}
              onChange={(event) => update({ reason: event.target.value as CancelDraft['reason'] })}
            >
              <option value="">Selecione</option>
              {STORE_CANCEL_REASONS.map((reason) => (
                <option key={reason} value={reason}>
                  {CANCEL_REASON_LABELS[reason]}
                </option>
              ))}
            </select>
          )}
        </OrderField>
        <OrderField
          label="Observação"
          error={errors.note && cancelFieldMessage('note', errors.note)}
          hint={`${draft.note.length}/${NOTE_MAX_LENGTH}`}
        >
          {(control) => (
            <textarea
              {...control}
              className={inputClass}
              rows={3}
              value={draft.note}
              readOnly={submitting}
              onChange={(event) => update({ note: event.target.value })}
            />
          )}
        </OrderField>
        {error && (
          <p className={formErrorClass} role="alert">
            {orderErrorMessage(error)}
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
            Voltar
          </button>
          <button
            ref={submitRef}
            type="submit"
            className={buttonClass({ variant: 'danger' })}
            disabled={submitting || blocked || !canOfferCancel(order)}
          >
            Cancelar pedido
          </button>
        </div>
      </form>
    </Dialog>
  )
}
