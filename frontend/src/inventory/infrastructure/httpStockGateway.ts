import { createAuthorizedClient } from '../../api/client'
import type { paths as InventoryPaths } from '../../api/generated/inventory'
import type { CredentialStore } from '../../identity/application/ports'
import type { Result } from '../../catalog/application/ports'
import {
  attempt,
  COMMON_ERRORS,
  errorFrom,
  failure,
  isRecord,
  type StatusMap,
} from '../../catalog/infrastructure/catalogHttp'
import type { StockGateway } from '../application/ports'
import {
  MOVEMENT_TYPES,
  type MovementType,
  type StockBalance,
  type StockMovement,
  type StockSetResult,
} from '../domain/stock'

export interface HttpStockGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

// contracts/stock-gateway.md. `429` e qualquer status não documentado viram `unexpected`.
const BALANCE_ERRORS: StatusMap = { ...COMMON_ERRORS, 404: 'not_found' }
const LIST_ERRORS: StatusMap = { ...BALANCE_ERRORS, 422: 'validation' }
const SET_ERRORS: StatusMap = { ...LIST_ERRORS, 409: 'conflict' }

const BALANCE = '/api/v1/admin/inventory/variants/{variant_id}/stock'
const MOVEMENTS = '/api/v1/admin/inventory/variants/{variant_id}/movements'

const isInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value)

function toBalance(body: unknown, variantId: string): StockBalance | null {
  if (
    !isRecord(body) ||
    body.variant_id !== variantId ||
    !isInteger(body.quantity) ||
    body.quantity < 0
  ) {
    return null
  }
  return { variantId, quantity: body.quantity }
}

/** Movimento da variante pedida, ou `null` se algum campo estiver fora do contrato. */
function toMovement(body: unknown, variantId: string): StockMovement | null {
  if (!isRecord(body)) return null
  const { id, movement_type: type, quantity_delta: delta, reason, note, occurred_at: at } = body
  const balanceAfter = body.balance_after
  if (
    typeof id !== 'string' ||
    id === '' ||
    body.variant_id !== variantId ||
    typeof type !== 'string' ||
    !(MOVEMENT_TYPES as readonly string[]).includes(type) ||
    !isInteger(delta) ||
    delta === 0 ||
    typeof reason !== 'string' ||
    !(note === null || typeof note === 'string') ||
    !isInteger(balanceAfter) ||
    balanceAfter < 0 ||
    typeof at !== 'string' ||
    Number.isNaN(Date.parse(at))
  ) {
    return null
  }
  return {
    id,
    variantId,
    type: type as MovementType,
    delta,
    reason,
    note,
    balanceAfter,
    occurredAt: at,
    orderId: toOrderId(body.reference),
  }
}

/** Referência ausente ou de outro tipo não invalida o movimento. */
const toOrderId = (reference: unknown): string | null =>
  isRecord(reference) && reference.type === 'sales_order' && typeof reference.id === 'string'
    ? reference.id
    : null

/** Resultado de definir o estoque da variante pedida, ou `null` fora do contrato. */
function toSetResult(body: unknown, variantId: string): StockSetResult | null {
  if (!isRecord(body) || body.variant_id !== variantId) return null
  const { previous_quantity: previous, quantity, replayed } = body
  if (
    !isInteger(previous) ||
    previous < 0 ||
    !isInteger(quantity) ||
    quantity < 0 ||
    typeof replayed !== 'boolean'
  ) {
    return null
  }
  const movement = body.movement === null ? null : toMovement(body.movement, variantId)
  if (body.movement !== null && movement === null) return null
  return { variantId, previousQuantity: previous, quantity, movement, replayed }
}

/**
 * Gateway de estoque sobre o cliente tipado autenticado. Só as consultas são repetidas após
 * renovar a sessão; a definição do estoque nunca é repetida. Nada é registrado em log (nem a chave).
 */
export function createHttpStockGateway(options: HttpStockGatewayOptions): StockGateway {
  const client = createAuthorizedClient<InventoryPaths>(options)

  return {
    getBalance: (variantId, signal) =>
      attempt(async (): Promise<Result<StockBalance>> => {
        const { data, response } = await client.GET(BALANCE, {
          params: { path: { variant_id: variantId } },
          signal,
        })
        if (response.status !== 200) return errorFrom(response, BALANCE_ERRORS)
        const balance = toBalance(data as unknown, variantId)
        return balance ? { ok: true, value: balance } : failure({ kind: 'unexpected' })
      }),

    listMovements: (variantId, { limit, offset }, signal) =>
      attempt(async (): Promise<Result<StockMovement[]>> => {
        const { data, response } = await client.GET(MOVEMENTS, {
          params: { path: { variant_id: variantId }, query: { limit, offset } },
          signal,
        })
        if (response.status !== 200) return errorFrom(response, LIST_ERRORS)
        const body: unknown = data
        if (!Array.isArray(body)) return failure({ kind: 'unexpected' })
        const items = body.map((item) => toMovement(item, variantId))
        if (items.some((item) => item === null)) return failure({ kind: 'unexpected' })
        return { ok: true, value: items as StockMovement[] }
      }),

    setStock: (variantId, request, idempotencyKey) =>
      attempt(async (): Promise<Result<StockSetResult>> => {
        const { data, response } = await client.PUT(BALANCE, {
          params: {
            path: { variant_id: variantId },
            header: { 'Idempotency-Key': idempotencyKey },
          },
          body: {
            quantity: request.quantity,
            ...(request.note === null ? {} : { note: request.note }),
          },
        })
        if (response.status !== 200) return errorFrom(response, SET_ERRORS)
        const result = toSetResult(data as unknown, variantId)
        return result ? { ok: true, value: result } : failure({ kind: 'unexpected' })
      }),
  }
}
