// Filtros e página da lista no endereço (research R3). Sem React, Redux nem HTTP.
import { pageOffset, parsePageParam } from '../../catalog/domain/listPagination'
import {
  FULFILLMENT_STATUSES,
  ORDER_STATUSES,
  type FulfillmentStatus,
  type OrderStatus,
} from './order'

export const ORDERS_PAGE_SIZE = 25

export interface OrderFilters {
  readonly status: OrderStatus | null
  readonly fulfillmentStatus: FulfillmentStatus | null
  /** `AAAA-MM-DD`, data no fuso da loja, inclusiva. */
  readonly createdFrom: string | null
  readonly createdTo: string | null
  readonly number: number | null
  readonly customerId: string | null
}

export const EMPTY_FILTERS: OrderFilters = {
  status: null,
  fulfillmentStatus: null,
  createdFrom: null,
  createdTo: null,
  number: null,
  customerId: null,
}

export interface OrderFilterDraft {
  readonly createdFrom: string
  readonly createdTo: string
  readonly number: string
}

export interface OrderFilterErrors {
  createdFrom?: 'invalid_date'
  createdTo?: 'invalid_date' | 'before_from'
  number?: 'invalid'
}

export interface OrderQuery {
  readonly status?: OrderStatus
  readonly fulfillment_status?: FulfillmentStatus
  readonly created_from?: string
  readonly created_to?: string
  readonly number?: number
  readonly customer_id?: string
  readonly limit: number
  readonly offset: number
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const isUuid = (value: string) => UUID.test(value)

function isDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const time = Date.parse(`${text}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(text)
}

/** Inteiro a partir de 1; qualquer outra coisa → `null`. */
function parseNumber(text: string): number | null {
  const trimmed = text.trim()
  if (!/^[0-9]+$/.test(trimmed)) return null
  const value = Number(trimmed)
  return Number.isSafeInteger(value) && value >= 1 ? value : null
}

const oneOf = <T extends string>(values: readonly T[], raw: string | null): T | null =>
  raw !== null && (values as readonly string[]).includes(raw) ? (raw as T) : null

export function validateFilterDraft(draft: OrderFilterDraft): OrderFilterErrors {
  const errors: OrderFilterErrors = {}
  const { createdFrom, createdTo, number } = draft
  if (createdFrom !== '' && !isDate(createdFrom)) errors.createdFrom = 'invalid_date'
  if (createdTo !== '' && !isDate(createdTo)) errors.createdTo = 'invalid_date'
  else if (createdFrom !== '' && createdTo !== '' && isDate(createdFrom) && createdTo < createdFrom)
    errors.createdTo = 'before_from'
  if (number.trim() !== '' && parseNumber(number) === null) errors.number = 'invalid'
  return errors
}

/** Valores inválidos são ignorados; `normalized` pede a correção do endereço. */
export function parseOrderListParams(params: { get(name: string): string | null }): {
  filters: OrderFilters
  page: number
  normalized: boolean
} {
  let normalized = false
  function read<T>(name: string, parse: (raw: string) => T | null): T | null {
    const raw = params.get(name)
    if (raw === null) return null
    const value = parse(raw)
    if (value === null) normalized = true
    return value
  }

  const createdFrom = read('de', (raw) => (isDate(raw) ? raw : null))
  let createdTo = read('ate', (raw) => (isDate(raw) ? raw : null))
  if (createdFrom && createdTo && createdTo < createdFrom) {
    createdTo = null
    normalized = true
  }
  const filters: OrderFilters = {
    status: read('estado', (raw) => oneOf(ORDER_STATUSES, raw)),
    fulfillmentStatus: read('atendimento', (raw) => oneOf(FULFILLMENT_STATUSES, raw)),
    createdFrom,
    createdTo,
    number: read('numero', parseNumber),
    customerId: read('cliente', (raw) => (isUuid(raw) ? raw : null)),
  }
  const page = parsePageParam(params.get('pagina'))
  return { filters, page: page.page, normalized: normalized || page.normalized }
}

export function orderListQueryString(filters: OrderFilters, page: number): string {
  const params = new URLSearchParams()
  const entries: [string, string | number | null][] = [
    ['estado', filters.status],
    ['atendimento', filters.fulfillmentStatus],
    ['de', filters.createdFrom],
    ['ate', filters.createdTo],
    ['numero', filters.number],
    ['cliente', filters.customerId],
    ['pagina', page > 1 ? page : null],
  ]
  for (const [name, value] of entries) if (value !== null) params.set(name, String(value))
  return params.toString()
}

export const hasFilters = (filters: OrderFilters) => Object.values(filters).some((v) => v !== null)

export function toOrderQuery(filters: OrderFilters, page: number): OrderQuery {
  const { status, fulfillmentStatus, createdFrom, createdTo, number, customerId } = filters
  return {
    ...(status ? { status } : {}),
    ...(fulfillmentStatus ? { fulfillment_status: fulfillmentStatus } : {}),
    ...(createdFrom ? { created_from: createdFrom } : {}),
    ...(createdTo ? { created_to: createdTo } : {}),
    ...(number ? { number } : {}),
    ...(customerId ? { customer_id: customerId } : {}),
    limit: ORDERS_PAGE_SIZE,
    offset: pageOffset(page, ORDERS_PAGE_SIZE),
  }
}
