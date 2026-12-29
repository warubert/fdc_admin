'use client'

import { useRef, useState, type FormEvent } from 'react'
import { STORE_TIME_ZONE, unixToStoreLocalInput } from '../../shared/domain/storeTime'
import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass, formErrorClass, inputClass } from '../../shared/ui/styles'
import { useAppDispatch } from '../../store/hooks'
import {
  appendShipmentEvent,
  issueOrderIdempotencyKey,
  readOrderClock,
} from '../application/orderThunks'
import { APPENDABLE_EVENT_KINDS, type OrderDetail } from '../domain/order'
import { EVENT_KIND_LABELS } from '../domain/orderLabels'
import {
  toEventRequest,
  validateEventDraft,
  type EventDraft,
  type EventDraftErrors,
  type EventRequest,
} from '../domain/shipmentDraft'
import { nextIntent, type ShipmentIntent } from '../domain/shipmentIntent'
import { OrderField } from './OrderField'
import { eventFieldMessage, orderErrorMessage } from './orderMessages'
import { useFocusInvalid } from './useFocusInvalid'
import { useOrderActionDialog } from './useOrderActionDialog'

export interface ShipmentEventDialogProps {
  order: OrderDetail
  onClose: () => void
  onDone: () => void
  returnFocusFallback?: () => HTMLElement | null
}

export function ShipmentEventDialog({
  order,
  onClose,
  onDone,
  returnFocusFallback,
}: ShipmentEventDialogProps) {
  const dispatch = useAppDispatch()
  const [initialInstant] = useState(() =>
    unixToStoreLocalInput(Math.floor(dispatch(readOrderClock()) / 1000), STORE_TIME_ZONE),
  )
  const [draft, setDraft] = useState<EventDraft>({
    kind: '',
    occurredAt: initialInstant,
    description: '',
    carrier: '',
    trackingCode: '',
  })
  const [errors, setErrors] = useState<EventDraftErrors>({})
  const [uncertain, setUncertain] = useState(false)
  const intentRef = useRef<ShipmentIntent<EventRequest> | null>(null)
  const { formRef, reject } = useFocusInvalid()
  const dirty =
    uncertain ||
    draft.kind !== '' ||
    draft.description !== '' ||
    draft.carrier !== '' ||
    draft.trackingCode !== '' ||
    !initialInstant.startsWith(draft.occurredAt || '-')
  const { error, submitting, blocked, submitRef, cancelRef, requestClose, send } =
    useOrderActionDialog(dirty, onClose)

  function update(change: Partial<EventDraft>) {
    setDraft((current) => ({ ...current, ...change }))
    setErrors({})
  }

  const fieldError = (field: keyof EventDraftErrors) => {
    const found = errors[field]
    return found ? eventFieldMessage(field, found) : null
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting || blocked) return
    const found = validateEventDraft(draft, {
      now: dispatch(readOrderClock()),
      lastOccurredAt: order.shipment?.events.at(-1)?.occurredAt ?? null,
    })
    setErrors(found)
    if (Object.keys(found).length > 0) return reject()
    const intent = nextIntent(intentRef.current, toEventRequest(draft, STORE_TIME_ZONE), () =>
      dispatch(issueOrderIdempotencyKey()),
    )
    intentRef.current = intent
    const done = await send(
      () =>
        dispatch(
          appendShipmentEvent({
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

  const correction = [
    ['carrier', 'Transportadora'],
    ['trackingCode', 'Código de rastreio'],
  ] as const

  return (
    <Dialog
      title={`Acrescentar evento ao pedido nº ${order.number}`}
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
        <OrderField label="Tipo" error={fieldError('kind')}>
          {(control) => (
            <select
              {...control}
              className={inputClass}
              value={draft.kind}
              disabled={submitting}
              onChange={(event) => update({ kind: event.target.value as EventDraft['kind'] })}
            >
              <option value="">Selecione</option>
              {APPENDABLE_EVENT_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {EVENT_KIND_LABELS[kind]}
                </option>
              ))}
            </select>
          )}
        </OrderField>
        <OrderField label="Quando" error={fieldError('occurredAt')} hint="Horário da loja.">
          {(control) => (
            <input
              {...control}
              className={inputClass}
              type="datetime-local"
              step={1}
              value={draft.occurredAt}
              readOnly={submitting}
              onChange={(event) => update({ occurredAt: event.target.value })}
            />
          )}
        </OrderField>
        <OrderField
          label="Descrição"
          error={fieldError('description')}
          hint="O comprador vê esta descrição."
        >
          {(control) => (
            <textarea
              {...control}
              className={inputClass}
              rows={3}
              value={draft.description}
              readOnly={submitting}
              onChange={(event) => update({ description: event.target.value })}
            />
          )}
        </OrderField>
        {draft.kind === 'info_corrected' &&
          correction.map(([name, label]) => (
            <OrderField key={name} label={label} error={fieldError(name)}>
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
            {uncertain ? 'Tentar de novo' : 'Acrescentar'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
