// Apenas para testes: gateway de estoque de materiais configurável, com registro de chamadas.
import { okResult } from '../../../catalog/application/testing/fakeCategoryGateway'
import type {
  MaterialBalance,
  MaterialMovement,
  MaterialMovementRequest,
} from '../../domain/materialStock'
import type { MaterialStockGateway, PageRequest, Result } from '../ports'

type Responder<A extends unknown[], T> =
  Result<T> | Promise<Result<T>> | ((...args: A) => Result<T> | Promise<Result<T>>)

export interface FakeMaterialStockResponses {
  getBalance: Responder<[string, AbortSignal | undefined], MaterialBalance>
  listMovements: Responder<[string, PageRequest, AbortSignal | undefined], MaterialMovement[]>
  record: Responder<[string, MaterialMovementRequest, string], MaterialMovement>
}

export interface FakeMaterialStockGateway extends MaterialStockGateway {
  calls: {
    getBalance: { materialId: string; signal: AbortSignal | undefined }[]
    listMovements: { materialId: string; page: PageRequest; signal: AbortSignal | undefined }[]
    record: { materialId: string; request: MaterialMovementRequest; idempotencyKey: string }[]
  }
  respond<K extends keyof FakeMaterialStockResponses>(
    method: K,
    responder: FakeMaterialStockResponses[K],
  ): void
}

export const STOCK_MATERIAL_ID = '11111111-1111-4111-8111-111111111111'

export function materialMovement(overrides: Partial<MaterialMovement> = {}): MaterialMovement {
  return {
    id: 'mov-1',
    materialId: STOCK_MATERIAL_ID,
    type: 'inbound',
    quantityDelta: '10',
    inputQuantity: '10',
    inputUnit: 'm',
    baseUnit: 'm',
    reason: 'opening_stock',
    note: null,
    balanceAfter: '10',
    occurredAt: '2026-12-18T17:05:00Z',
    ...overrides,
  }
}

function run<A extends unknown[], T>(responder: Responder<A, T>, args: A) {
  return Promise.resolve(typeof responder === 'function' ? responder(...args) : responder)
}

/** Padrão: saldo 0, histórico vazio e registro que devolve o pedido como movimento
 * (a quantidade informada vale também na unidade-base; testes de outra unidade respondem à mão). */
export function createFakeMaterialStockGateway(
  responses: Partial<FakeMaterialStockResponses> = {},
): FakeMaterialStockGateway {
  const current: FakeMaterialStockResponses = {
    getBalance: (materialId) => okResult({ materialId, quantity: '0', unit: 'm' as const }),
    listMovements: okResult([]),
    record: (materialId, request) => {
      const sign = request.type === 'outbound' ? '-' : ''
      const quantity = request.quantity.replace(/^-/, '')
      const signed = request.type === 'adjustment' ? request.quantity : `${sign}${quantity}`
      const delta = signed
      return okResult(
        materialMovement({
          materialId,
          type: request.type,
          quantityDelta: delta,
          inputQuantity: signed,
          inputUnit: request.unitCode,
          reason: request.reason,
          note: request.note,
          balanceAfter: delta.startsWith('-') ? '0' : delta,
        }),
      )
    },
    ...responses,
  }
  const calls: FakeMaterialStockGateway['calls'] = {
    getBalance: [],
    listMovements: [],
    record: [],
  }
  return {
    calls,
    respond(method, responder) {
      current[method] = responder as never
    },
    getBalance(materialId, signal) {
      calls.getBalance.push({ materialId, signal })
      return run(current.getBalance, [materialId, signal])
    },
    listMovements(materialId, page, signal) {
      calls.listMovements.push({ materialId, page, signal })
      return run(current.listMovements, [materialId, page, signal])
    },
    record(materialId, request, idempotencyKey) {
      calls.record.push({ materialId, request, idempotencyKey })
      return run(current.record, [materialId, request, idempotencyKey])
    },
  }
}
