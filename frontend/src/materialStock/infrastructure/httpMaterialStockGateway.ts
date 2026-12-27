import { createAuthorizedClient } from '../../api/client'
import type { paths as MaterialsPaths } from '../../api/generated/materials'
import type { Result } from '../../catalog/application/ports'
import {
  attempt,
  errorFrom,
  failure,
  isRecord,
  type StatusMap,
} from '../../catalog/infrastructure/catalogHttp'
import type { CredentialStore } from '../../identity/application/ports'
import { isUnitCode } from '../../materials/domain/unit'
import type { MaterialStockGateway } from '../application/ports'
import { isDecimalText } from '../domain/decimalText'
import {
  MOVEMENT_TYPES,
  type MaterialBalance,
  type MaterialMovement,
  type MovementType,
} from '../domain/materialStock'

export interface HttpMaterialStockGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

// contracts/material-stock-gateway.md. Qualquer status não listado (inclusive `429` e `5xx`)
// vira `unexpected`.
const BALANCE_ERRORS: StatusMap = { 401: 'unauthorized', 403: 'forbidden', 404: 'not_found' }
const LIST_ERRORS: StatusMap = { ...BALANCE_ERRORS, 422: 'validation' }
const RECORD_ERRORS: StatusMap = { ...LIST_ERRORS, 409: 'conflict' }

const BALANCE = '/api/v1/admin/inventory/materials/{material_id}/stock'
const MOVEMENTS = '/api/v1/admin/inventory/materials/{material_id}/movements'

const unexpected = () => failure({ kind: 'unexpected' })

function toBalance(body: unknown, materialId: string): MaterialBalance | null {
  if (
    !isRecord(body) ||
    body.material_id !== materialId ||
    !isDecimalText(body.quantity, 'unsigned') ||
    !isUnitCode(body.unit)
  ) {
    return null
  }
  return { materialId, quantity: body.quantity, unit: body.unit }
}

/** Movimento do material pedido, ou `null` se algum campo estiver fora do contrato. */
function toMovement(body: unknown, materialId: string): MaterialMovement | null {
  if (!isRecord(body)) return null
  const { id, movement_type: type, reason, note, occurred_at: at } = body
  if (
    typeof id !== 'string' ||
    id === '' ||
    body.material_id !== materialId ||
    typeof type !== 'string' ||
    !(MOVEMENT_TYPES as readonly string[]).includes(type) ||
    !isDecimalText(body.quantity_delta, 'signed') ||
    !isDecimalText(body.input_quantity, 'signed') ||
    !isUnitCode(body.input_unit) ||
    !isUnitCode(body.base_unit) ||
    typeof reason !== 'string' ||
    !(note === null || typeof note === 'string') ||
    !isDecimalText(body.balance_after, 'unsigned') ||
    typeof at !== 'string' ||
    Number.isNaN(Date.parse(at))
  ) {
    return null
  }
  return {
    id,
    materialId,
    type: type as MovementType,
    quantityDelta: body.quantity_delta,
    inputQuantity: body.input_quantity,
    inputUnit: body.input_unit,
    baseUnit: body.base_unit,
    reason,
    note,
    balanceAfter: body.balance_after,
    occurredAt: at,
  }
}

/**
 * Gateway de estoque de materiais sobre os clientes tipados autenticados. Só as consultas são
 * repetidas após renovar a sessão; o registro nunca é repetido. Nada é registrado em log (nem a
 * chave de idempotência).
 */
export function createHttpMaterialStockGateway(
  options: HttpMaterialStockGatewayOptions,
): MaterialStockGateway {
  const materials = createAuthorizedClient<MaterialsPaths>(options)

  return {
    getBalance: (materialId, signal) =>
      attempt(async (): Promise<Result<MaterialBalance>> => {
        const { data, response } = await materials.GET(BALANCE, {
          params: { path: { material_id: materialId } },
          signal,
        })
        if (response.status !== 200) return errorFrom(response, BALANCE_ERRORS)
        const balance = toBalance(data as unknown, materialId)
        return balance ? { ok: true, value: balance } : unexpected()
      }),

    listMovements: (materialId, { limit, offset }, signal) =>
      attempt(async (): Promise<Result<MaterialMovement[]>> => {
        const { data, response } = await materials.GET(MOVEMENTS, {
          params: { path: { material_id: materialId }, query: { limit, offset } },
          signal,
        })
        if (response.status !== 200) return errorFrom(response, LIST_ERRORS)
        const body: unknown = data
        if (!Array.isArray(body)) return unexpected()
        const items = body.map((item) => toMovement(item, materialId))
        if (items.some((item) => item === null)) return unexpected()
        return { ok: true, value: items as MaterialMovement[] }
      }),

    record: (materialId, request, idempotencyKey) =>
      attempt(async (): Promise<Result<MaterialMovement>> => {
        const { data, response } = await materials.POST(MOVEMENTS, {
          params: {
            path: { material_id: materialId },
            header: { 'Idempotency-Key': idempotencyKey },
          },
          body: {
            movement_type: request.type,
            quantity: request.quantity,
            unit_code: request.unitCode,
            reason: request.reason,
            ...(request.note === null ? {} : { note: request.note }),
          },
        })
        if (response.status !== 200 && response.status !== 201) {
          return errorFrom(response, RECORD_ERRORS)
        }
        const movement = toMovement(data as unknown, materialId)
        return movement ? { ok: true, value: movement } : unexpected()
      }),
  }
}
