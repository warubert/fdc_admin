'use client'

import { useRef, useState, type FormEvent } from 'react'
import { STORE_TIME_ZONE, unixToStoreLocalInput } from '../../shared/domain/storeTime'
import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass, formErrorClass, inputClass } from '../../shared/ui/styles'
import { useAppDispatch } from '../../store/hooks'
import { issueOrderIdempotencyKey, readOrderClock, shipOrder } from '../application/orderThunks'
import type { OrderDetail } from '../domain/order'
import {
  toShipRequest,
  validateShipDraft,
  type ShipDraft,
  type ShipDraftErrors,
  type ShipRequest,
} from '../domain/shipmentDraft'
import { nextIntent, type ShipmentIntent } from '../domain/shipmentIntent'
import { OrderField } from './OrderField'
import { orderErrorMessage, shipFieldMessage } from './orderMessages'
import { useFocusInvalid } from './useFocusInvalid'
import { useOrderActionDialog } from './useOrderActionDialog'

export interface ShipOrderDialogProps {
  order: OrderDetail
  onClose: () => void
  onDone: () => void
  returnFocusFallback?: () => HTMLElement | null
}

export function ShipOrderDialog({
  order,
  onClose,
  onDone,
  returnFocusFallback,
}: ShipOrderDialogProps) {
  const dispatch = useAppDispatch()
  const [initialInstant] = useState(() =>
    unixToStoreLocalInput(Math.floor(dispatch(readOrderClock()) / 1000), STORE_TIME_ZONE),
  )
  const [draft, setDraft] = useState<ShipDraft>({
    carrier: '',
    trackingCode: '',
    shippedAt: initialInstant,
  })
  const [errors, setErrors] = useState<ShipDraftErrors>({})
  // Resultado incerto já visto: a intenção segue valendo e fechar pede confirmação.
  const [uncertain, setUncertain] = useState(false)
  const intentRef = useRef<ShipmentIntent<ShipRequest> | null>(null)
  const { formRef, reject } = useFocusInvalid()
  const dirty =
    uncertain ||
    draft.carrier !== '' ||
    draft.trackingCode !== '' ||
    // O navegador pode omitir os segundos zerados do `datetime-local`.
    !initialInstant.startsWith(draft.shippedAt || '-')
  const { error, submitting, blocked, submitRef, cancelRef, requestClose, send } =
    useOrderActionDialog(dirty, onClose)

  function update(change: Partial<ShipDraft>) {
    setDraft((current) => ({ ...current, ...change }))
    setErrors({})
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting || blocked) return
    const found = validateShipDraft(draft, {
      now: dispatch(readOrderClock()),
      confirmedAt: order.confirmedAt,
    })
    setErrors(found)
    if (Object.keys(found).length > 0) return reject()
    const intent = nextIntent(intentRef.current, toShipRequest(draft, STORE_TIME_ZONE), () =>
      dispatch(issueOrderIdempotencyKey()),
    )
    intentRef.current = intent
    const done = await send(
      () =>
        dispatch(
          shipOrder({
            orderId: order.id,
            request: intent.request,
            idempotencyKey: intent.key,
          }),
        ),
      (failure) => {
        if (failure.kind === 'network') setUncertain(true)
        return false
      },
    )
    if (done) {
      intentRef.current = null
      onDone()
    }
  }

  const fields = [
    ['carrier', 'Transportadora'],
    ['trackingCode', 'Código de rastreio'],
  ] as const

  return (
    <Dialog
      title={`Expedir pedido nº ${order.number}`}
      description="Expedir baixa o estoque de todos os itens."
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
        {fields.map(([name, label]) => (
          <OrderField
            key={name}
            label={label}
            error={errors[name] && shipFieldMessage(errors[name])}
          >
            {(control) => (
              <input
                {...control}
                className={inputClass}
                type="text"
                autoComplete="off"
                value={draft[name]}
                readOnly={submitting}
                onChange={(event) => update({ [name]: event.target.value })}
              />
            )}
          </OrderField>
        ))}
        <OrderField
          label="Expedido em"
          error={errors.shippedAt && shipFieldMessage(errors.shippedAt)}
          hint="Horário da loja."
        >
          {(control) => (
            <input
              {...control}
              className={inputClass}
              type="datetime-local"
              step={1}
              value={draft.shippedAt}
              readOnly={submitting}
              onChange={(event) => update({ shippedAt: event.target.value })}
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
            className={buttonClass({ variant: 'primary' })}
            disabled={submitting || blocked}
          >
            {uncertain ? 'Tentar de novo' : 'Expedir'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
