'use client'

import { useState, type FormEvent } from 'react'
import { buttonClass, inputClass } from '../../shared/ui/styles'
import {
  FULFILLMENT_STATUSES,
  ORDER_STATUSES,
  type FulfillmentStatus,
  type OrderStatus,
} from '../domain/order'
import {
  EMPTY_FILTERS,
  validateFilterDraft,
  type OrderFilterErrors,
  type OrderFilters,
} from '../domain/orderFilters'
import { FULFILLMENT_STATUS_LABELS, ORDER_STATUS_LABELS } from '../domain/orderLabels'
import { OrderField } from './OrderField'
import { filterFieldMessage } from './orderMessages'
import { FILTERS_CLASS } from './orderStyles'
import { useFocusInvalid } from './useFocusInvalid'

const toDraft = (filters: OrderFilters) => ({
  status: (filters.status ?? '') as OrderStatus | '',
  fulfillmentStatus: (filters.fulfillmentStatus ?? '') as FulfillmentStatus | '',
  createdFrom: filters.createdFrom ?? '',
  createdTo: filters.createdTo ?? '',
  number: filters.number?.toString() ?? '',
})

/** Filtros aplicados por "Filtrar" (research R3); o filtro de cliente é preservado. */
export function OrderFiltersForm({
  filters,
  onApply,
}: {
  filters: OrderFilters
  onApply: (filters: OrderFilters) => void
}) {
  const [draft, setDraft] = useState(() => toDraft(filters))
  const [errors, setErrors] = useState<OrderFilterErrors>({})
  const { formRef, reject } = useFocusInvalid()

  const update = (change: Partial<typeof draft>) => {
    setDraft((current) => ({ ...current, ...change }))
    setErrors({})
  }
  const message = (field: keyof OrderFilterErrors) => {
    const found = errors[field]
    return found ? filterFieldMessage(found) : null
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validateFilterDraft(draft)
    setErrors(found)
    if (Object.keys(found).length > 0) return reject()
    onApply({
      status: draft.status || null,
      fulfillmentStatus: draft.fulfillmentStatus || null,
      createdFrom: draft.createdFrom || null,
      createdTo: draft.createdTo || null,
      number: draft.number.trim() ? Number(draft.number.trim()) : null,
      customerId: filters.customerId,
    })
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate aria-label="Filtros dos pedidos">
      <div className={FILTERS_CLASS}>
        <OrderField label="Estado do pedido">
          {(control) => (
            <select
              {...control}
              className={inputClass}
              value={draft.status}
              onChange={(event) =>
                update({ status: event.target.value as (typeof draft)['status'] })
              }
            >
              <option value="">Todos</option>
              {ORDER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {ORDER_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          )}
        </OrderField>
        <OrderField label="Atendimento">
          {(control) => (
            <select
              {...control}
              className={inputClass}
              value={draft.fulfillmentStatus}
              onChange={(event) =>
                update({
                  fulfillmentStatus: event.target.value as (typeof draft)['fulfillmentStatus'],
                })
              }
            >
              <option value="">Todos</option>
              {FULFILLMENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {FULFILLMENT_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          )}
        </OrderField>
        <OrderField label="Criado de" error={message('createdFrom')}>
          {(control) => (
            <input
              {...control}
              className={inputClass}
              type="date"
              value={draft.createdFrom}
              onChange={(event) => update({ createdFrom: event.target.value })}
            />
          )}
        </OrderField>
        <OrderField label="até" error={message('createdTo')}>
          {(control) => (
            <input
              {...control}
              className={inputClass}
              type="date"
              value={draft.createdTo}
              onChange={(event) => update({ createdTo: event.target.value })}
            />
          )}
        </OrderField>
        <OrderField label="Número" error={message('number')}>
          {(control) => (
            <input
              {...control}
              className={inputClass}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={draft.number}
              onChange={(event) => update({ number: event.target.value })}
            />
          )}
        </OrderField>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" className={buttonClass({ variant: 'primary' })}>
          Filtrar
        </button>
        <button
          type="button"
          className={buttonClass()}
          onClick={() => {
            update(toDraft(EMPTY_FILTERS))
            onApply(EMPTY_FILTERS)
          }}
        >
          Limpar
        </button>
      </div>
    </form>
  )
}
