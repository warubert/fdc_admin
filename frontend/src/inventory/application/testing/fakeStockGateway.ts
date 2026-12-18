// Apenas para testes: gateway de estoque configurável por resposta, com registro de chamadas.
import { okResult } from '../../../catalog/application/testing/fakeCategoryGateway'
import type { MovementRequest, StockBalance, StockMovement } from '../../domain/stock'
import type { PageRequest, Result, StockGateway } from '../ports'

type Responder<A extends unknown[], T> =
  Result<T> | Promise<Result<T>> | ((...args: A) => Result<T> | Promise<Result<T>>)

export interface FakeStockResponses {
  getBalance: Responder<[string, AbortSignal | undefined], StockBalance>
  listMovements: Responder<[string, PageRequest, AbortSignal | undefined], StockMovement[]>
  record: Responder<[string, MovementRequest, string], StockMovement>
}

export interface FakeStockGateway extends StockGateway {
  calls: {
    getBalance: { variantId: string; signal: AbortSignal | undefined }[]
    listMovements: { variantId: string; page: PageRequest; signal: AbortSignal | undefined }[]
    record: { variantId: string; request: MovementRequest; idempotencyKey: string }[]
  }
  respond<K extends keyof FakeStockResponses>(method: K, responder: FakeStockResponses[K]): void
}

export function stockMovement(overrides: Partial<StockMovement> = {}): StockMovement {
  return {
    id: 'm-1',
    variantId: 'v-1',
    type: 'inbound',
    delta: 10,
    reason: 'opening_stock',
    note: null,
    balanceAfter: 10,
    occurredAt: '2026-12-18T17:05:00Z',
    ...overrides,
  }
}

function run<A extends unknown[], T>(responder: Responder<A, T>, args: A) {
  return Promise.resolve(typeof responder === 'function' ? responder(...args) : responder)
}

function movementFor(variantId: string, request: MovementRequest): StockMovement {
  const delta = request.type === 'outbound' ? -request.quantity : request.quantity
  return stockMovement({
    variantId,
    type: request.type,
    delta,
    reason: request.reason,
    note: request.note,
    balanceAfter: Math.max(0, delta),
  })
}

/** Padrão: saldo 0, histórico vazio e registro coerente com o pedido. */
export function createFakeStockGateway(
  responses: Partial<FakeStockResponses> = {},
): FakeStockGateway {
  const current: FakeStockResponses = {
    getBalance: (variantId) => okResult({ variantId, quantity: 0 }),
    listMovements: okResult([]),
    record: (variantId, request) => okResult(movementFor(variantId, request)),
    ...responses,
  }
  const calls: FakeStockGateway['calls'] = { getBalance: [], listMovements: [], record: [] }

  return {
    calls,
    respond(method, responder) {
      current[method] = responder as never
    },
    getBalance(variantId, signal) {
      calls.getBalance.push({ variantId, signal })
      return run(current.getBalance, [variantId, signal])
    },
    listMovements(variantId, page, signal) {
      calls.listMovements.push({ variantId, page, signal })
      return run(current.listMovements, [variantId, page, signal])
    },
    record(variantId, request, idempotencyKey) {
      calls.record.push({ variantId, request, idempotencyKey })
      return run(current.record, [variantId, request, idempotencyKey])
    },
  }
}
