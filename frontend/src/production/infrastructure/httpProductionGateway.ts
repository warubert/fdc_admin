import { createAuthorizedClient } from '../../api/client'
import type { paths as ProductionPaths } from '../../api/generated/production'
import type { CredentialStore } from '../../identity/application/ports'
import type { ProductionGateway } from '../application/ports'
import type { OperationAction } from '../domain/productionOrder'
import type { RecordKind } from '../domain/productionRecord'
import {
  toAvailability,
  toMaterialUsage,
  toOperation,
  toOrder,
  toOrderSummaryList,
  toOutput,
  toOutputPage,
  toRecord,
  toRecordList,
} from './productionDto'
import {
  attempt,
  productionErrorFrom,
  unexpected,
  type ProductionOperation,
  type ProductionResult,
} from './productionHttp'

export interface HttpProductionGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

const ROOT = '/api/v1/admin/production'
const ORDERS = `${ROOT}/orders` as const
const ORDER = `${ROOT}/orders/{order_id}` as const

/** Rotas por tipo de apontamento (conferidas contra o contrato pelo tipo `keyof paths`). */
const LIST_PATH: Record<RecordKind, keyof ProductionPaths> = {
  consumption: '/api/v1/admin/production/orders/{order_id}/material-consumptions',
  loss: '/api/v1/admin/production/orders/{order_id}/material-losses',
  labor: '/api/v1/admin/production/orders/{order_id}/labor-entries',
  machine: '/api/v1/admin/production/orders/{order_id}/machine-entries',
  scrap: '/api/v1/admin/production/orders/{order_id}/scrap-entries',
}
const REVERSE_PATH: Record<RecordKind, keyof ProductionPaths> = {
  consumption:
    '/api/v1/admin/production/orders/{order_id}/material-consumptions/{entry_id}/reverse',
  loss: '/api/v1/admin/production/orders/{order_id}/material-losses/{entry_id}/reverse',
  labor: '/api/v1/admin/production/orders/{order_id}/labor-entries/{entry_id}/reverse',
  machine: '/api/v1/admin/production/orders/{order_id}/machine-entries/{entry_id}/reverse',
  scrap: '/api/v1/admin/production/orders/{order_id}/scrap-entries/{entry_id}/reverse',
}

const CREATE_OPERATION: Record<RecordKind, ProductionOperation> = {
  consumption: 'createConsumption',
  loss: 'createLoss',
  labor: 'createLabor',
  machine: 'createMachine',
  scrap: 'createScrap',
}
const REVERSE_OPERATION: Record<RecordKind, ProductionOperation> = {
  consumption: 'reverseConsumption',
  loss: 'reverseLoss',
  labor: 'reverseLabor',
  machine: 'reverseMachine',
  scrap: 'reverseScrap',
}

interface LooseResponse {
  data?: unknown
  error?: unknown
  response: Response
}
/** Cliente tipado, usado com caminhos por tipo de apontamento (união de rotas do contrato). */
interface LooseClient {
  GET(path: string, init: object): Promise<LooseResponse>
  POST(path: string, init: object): Promise<LooseResponse>
}

/** Corpo do pedido de cada tipo, no formato do contrato (opcionais vazios omitidos). */
function recordBody(kind: RecordKind, request: Record<string, unknown>): Record<string, unknown> {
  switch (kind) {
    case 'consumption':
      return {
        material_id: request.materialId,
        quantity: request.quantity,
        unit_code: request.unitCode,
        ...(request.reason === undefined ? {} : { reason: request.reason }),
        is_rework: request.isRework,
      }
    case 'loss':
      return {
        material_id: request.materialId,
        quantity: request.quantity,
        unit_code: request.unitCode,
        reason: request.reason,
      }
    case 'labor':
      return {
        operation_id: request.operationId,
        employee_id: request.employeeId,
        hours: request.hours,
        work_date: request.workDate,
        is_rework: request.isRework,
      }
    case 'machine':
      return {
        operation_id: request.operationId,
        machine_id: request.machineId,
        hours: request.hours,
        work_date: request.workDate,
        is_rework: request.isRework,
      }
    case 'scrap':
      return {
        ...(request.operationId === undefined ? {} : { operation_id: request.operationId }),
        quantity: request.quantity,
        reason: request.reason,
      }
  }
}

/**
 * Gateway de produção sobre o cliente tipado autenticado. Só as consultas são repetidas após
 * renovar a sessão; nenhuma escrita é repetida. Nada é registrado em log.
 */
export function createHttpProductionGateway(
  options: HttpProductionGatewayOptions,
): ProductionGateway {
  const client = createAuthorizedClient<ProductionPaths>(options)
  const loose = client as unknown as LooseClient

  /** Escrita que devolve a ordem: confere o status de sucesso e o formato. */
  const orderWrite = (
    operation: ProductionOperation,
    send: () => Promise<{ data?: unknown; error?: unknown; response: Response }>,
    ok: number,
  ) =>
    attempt(async () => {
      const { data, error, response } = await send()
      if (response.status !== ok) return productionErrorFrom(response, error, operation)
      const value = toOrder(data)
      return value ? { ok: true as const, value } : unexpected()
    })

  const sameOrder =
    (id: string) => (result: ProductionResult<ReturnType<typeof toOrder> & object>) =>
      result.ok && result.value.id !== id ? unexpected() : result

  const orderTransition = (
    operation: ProductionOperation,
    id: string,
    send: () => Promise<{ data?: unknown; error?: unknown; response: Response }>,
  ) => orderWrite(operation, send, 200).then(sameOrder(id))

  return {
    listOrders: (query, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(ORDERS, {
          params: {
            query: {
              ...(query.status === null ? {} : { status: query.status }),
              ...(query.variantId === null ? {} : { variant_id: query.variantId }),
              ...(query.dueFrom === null ? {} : { due_from: query.dueFrom }),
              ...(query.dueTo === null ? {} : { due_to: query.dueTo }),
              limit: query.limit,
              offset: query.offset,
            },
          },
          signal,
        })
        if (response.status !== 200) return productionErrorFrom(response, error, 'listOrders')
        const value = toOrderSummaryList(data as unknown)
        return value ? { ok: true as const, value } : unexpected()
      }),

    getOrder: (id, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(ORDER, {
          params: { path: { order_id: id } },
          signal,
        })
        if (response.status !== 200) return productionErrorFrom(response, error, 'getOrder')
        const value = toOrder(data as unknown)
        return value && value.id === id ? { ok: true as const, value } : unexpected()
      }),

    createOrder: (key, request) =>
      orderWrite(
        'createOrder',
        () =>
          client.POST(ORDERS, {
            params: { header: { 'Idempotency-Key': key } },
            body: {
              variant_id: request.variantId,
              quantity: request.quantity,
              ...(request.dueDate === null ? {} : { due_date: request.dueDate }),
              ...(request.note === null ? {} : { note: request.note }),
            },
          }),
        201,
      ),

    updateOrder: (id, request) =>
      orderTransition('updateOrder', id, () =>
        client.PUT(ORDER, {
          params: { path: { order_id: id } },
          body: {
            revision: request.revision,
            quantity: request.quantity,
            due_date: request.dueDate,
            note: request.note,
          },
        }),
      ),

    refreshSpecification: (id, revision) =>
      orderTransition('refreshSpecification', id, () =>
        client.POST(`${ORDER}/refresh-specification`, {
          params: { path: { order_id: id } },
          body: { revision },
        }),
      ),

    planOrder: (id, revision) =>
      orderTransition('planOrder', id, () =>
        client.POST(`${ORDER}/plan`, { params: { path: { order_id: id } }, body: { revision } }),
      ),

    getAvailability: (id, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(`${ORDER}/availability`, {
          params: { path: { order_id: id } },
          signal,
        })
        if (response.status !== 200) return productionErrorFrom(response, error, 'getAvailability')
        const value = toAvailability(data as unknown)
        return value ? { ok: true as const, value } : unexpected()
      }),

    releaseOrder: (id) =>
      orderTransition('releaseOrder', id, () =>
        client.POST(`${ORDER}/release`, { params: { path: { order_id: id } } }),
      ),

    cancelOrder: (id, reason) =>
      orderTransition('cancelOrder', id, () =>
        client.POST(`${ORDER}/cancel`, { params: { path: { order_id: id } }, body: { reason } }),
      ),

    startOrder: (id) =>
      orderTransition('startOrder', id, () =>
        client.POST(`${ORDER}/start`, { params: { path: { order_id: id } } }),
      ),

    pauseOrder: (id, reason) =>
      orderTransition('pauseOrder', id, () =>
        client.POST(`${ORDER}/pause`, { params: { path: { order_id: id } }, body: { reason } }),
      ),

    resumeOrder: (id) =>
      orderTransition('resumeOrder', id, () =>
        client.POST(`${ORDER}/resume`, { params: { path: { order_id: id } } }),
      ),

    operationTransition: (id, operationId, action: OperationAction) =>
      attempt(async () => {
        const { data, error, response } = await client.POST(
          `${ORDER}/operations/{operation_id}/${action}` as `${typeof ORDER}/operations/{operation_id}/start`,
          { params: { path: { order_id: id, operation_id: operationId } } },
        )
        if (response.status !== 200) {
          return productionErrorFrom(response, error, 'operationTransition')
        }
        const value = toOperation(data as unknown)
        return value && value.id === operationId
          ? { ok: true as const, value: undefined }
          : unexpected()
      }),

    listRecords: (id, kind, { limit, offset }, signal) =>
      attempt(async () => {
        const { data, error, response } = await loose.GET(LIST_PATH[kind], {
          params: { path: { order_id: id }, query: { limit, offset } },
          signal,
        })
        if (response.status !== 200) return productionErrorFrom(response, error, 'listRecords')
        const value = toRecordList(kind, data)
        return value ? { ok: true as const, value } : unexpected()
      }),

    createRecord: (id, kind, key, request) =>
      attempt(async () => {
        const { data, error, response } = await loose.POST(LIST_PATH[kind], {
          params: { path: { order_id: id }, header: { 'Idempotency-Key': key } },
          body: recordBody(kind, request as unknown as Record<string, unknown>),
        })
        if (response.status !== 201) {
          return productionErrorFrom(response, error, CREATE_OPERATION[kind])
        }
        const value = toRecord(kind, data)
        return value ? { ok: true as const, value } : unexpected()
      }),

    reverseRecord: (id, kind, entryId, key, reason) =>
      attempt(async () => {
        const { data, error, response } = await loose.POST(REVERSE_PATH[kind], {
          params: {
            path: { order_id: id, entry_id: entryId },
            header: { 'Idempotency-Key': key },
          },
          body: { reason },
        })
        if (response.status !== 201) {
          return productionErrorFrom(response, error, REVERSE_OPERATION[kind])
        }
        const value = toRecord(kind, data)
        return value ? { ok: true as const, value } : unexpected()
      }),

    getMaterialUsage: (id, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(`${ORDER}/material-usage`, {
          params: { path: { order_id: id } },
          signal,
        })
        if (response.status !== 200) return productionErrorFrom(response, error, 'getMaterialUsage')
        const value = toMaterialUsage(data as unknown)
        return value ? { ok: true as const, value } : unexpected()
      }),

    listOutputs: (id, { limit, offset }, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(`${ORDER}/outputs`, {
          params: { path: { order_id: id }, query: { limit, offset } },
          signal,
        })
        if (response.status !== 200) return productionErrorFrom(response, error, 'listOutputs')
        const value = toOutputPage(data as unknown)
        return value ? { ok: true as const, value } : unexpected()
      }),

    createOutput: (id, key, quantity) =>
      attempt(async () => {
        const { data, error, response } = await client.POST(`${ORDER}/outputs`, {
          params: { path: { order_id: id }, header: { 'Idempotency-Key': key } },
          body: { quantity },
        })
        if (response.status !== 201) return productionErrorFrom(response, error, 'createOutput')
        const value = toOutput(data as unknown)
        return value ? { ok: true as const, value } : unexpected()
      }),

    reverseOutput: (id, entryId, key, reason) =>
      attempt(async () => {
        const { data, error, response } = await client.POST(`${ORDER}/outputs/{entry_id}/reverse`, {
          params: {
            path: { order_id: id, entry_id: entryId },
            header: { 'Idempotency-Key': key },
          },
          body: { reason },
        })
        if (response.status !== 201) return productionErrorFrom(response, error, 'reverseOutput')
        const value = toOutput(data as unknown)
        return value ? { ok: true as const, value } : unexpected()
      }),

    completeOrder: (id, reason) =>
      orderTransition('completeOrder', id, () =>
        client.POST(`${ORDER}/complete`, {
          params: { path: { order_id: id } },
          // O contrato exige o corpo; sem motivo vai `{}` (a API só o exige com peças faltando).
          body: (reason === undefined ? {} : { reason }) as { reason: string },
        }),
      ),

    closeOrder: (id, note) =>
      orderTransition('closeOrder', id, () =>
        client.POST(`${ORDER}/close`, {
          params: { path: { order_id: id } },
          body: note === undefined ? {} : { note },
        }),
      ),
  }
}
