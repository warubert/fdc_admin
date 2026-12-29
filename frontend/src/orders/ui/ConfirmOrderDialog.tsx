'use client'

import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass, formErrorClass } from '../../shared/ui/styles'
import { useAppDispatch } from '../../store/hooks'
import { confirmOrder } from '../application/orderThunks'
import type { OrderDetail } from '../domain/order'
import { canOfferConfirm } from '../domain/orderActions'
import { orderErrorMessage } from './orderMessages'
import { useOrderActionDialog } from './useOrderActionDialog'

export interface ConfirmOrderDialogProps {
  order: OrderDetail
  onClose: () => void
  onDone: () => void
  /** Resultado incerto: o pedido já foi relido e a ação não se repete sozinha. */
  onUncertain: () => void
  returnFocusFallback?: () => HTMLElement | null
}

export function ConfirmOrderDialog({
  order,
  onClose,
  onDone,
  onUncertain,
  returnFocusFallback,
}: ConfirmOrderDialogProps) {
  const dispatch = useAppDispatch()
  const { error, submitting, blocked, submitRef, cancelRef, requestClose, send } =
    useOrderActionDialog(false, onClose)

  async function handleConfirm() {
    const done = await send(
      () => dispatch(confirmOrder({ orderId: order.id })),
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
      title={`Confirmar pedido nº ${order.number}`}
      description="A loja aceita o pedido e o estoque fica reservado até a expedição. Esta ação não registra pagamento: o pagamento continua pendente."
      onRequestClose={() => void requestClose()}
      initialFocusRef={cancelRef}
      returnFocusFallback={returnFocusFallback}
    >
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
          type="button"
          className={buttonClass({ variant: 'primary' })}
          disabled={submitting || blocked || !canOfferConfirm(order)}
          aria-busy={submitting || undefined}
          onClick={() => void handleConfirm()}
        >
          Confirmar
        </button>
      </div>
    </Dialog>
  )
}
