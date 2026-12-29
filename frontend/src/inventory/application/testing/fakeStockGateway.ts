// Apenas para testes: gateway de estoque configurável por resposta, com registro de chamadas.
import { okResult } from '../../../catalog/application/testing/fakeCategoryGateway'
import type {
  StockBalance,
  StockMovement,
  StockSetRequest,
  StockSetResult,
} from '../../domain/stock'
import type { PageRequest, Result, StockGateway } from '../ports'

type Responder<A extends unknown[], T> =
  Result<T> | Promise<Result<T>> | ((...args: A) => Result<T> | Promise<Result<T>>)

export interface FakeStockResponses {
  getBalance: Responder<[string, AbortSignal | undefined], StockBalance>
  listMovements: Responder<[string, PageRequest, AbortSignal | undefined], StockMovement[]>
  setStock: Responder<[string, StockSetRequest, string], StockSetResult>
}

export interface FakeStockGateway extends StockGateway {
  calls: {
    getBalance: { variantId: string; signal: AbortSignal | undefined }[]
    listMovements: { variantId: string; page: PageRequest; signal: AbortSignal | undefined }[]
    setStock: { variantId: string; request: StockSetRequest; idempotencyKey: string }[]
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
    orderId: null,
    ...overrides,
  }
}

function run<A extends unknown[], T>(responder: Responder<A, T>, args: A) {
  return Promise.resolve(typeof responder === 'function' ? responder(...args) : responder)
}

/** Resultado coerente com o pedido, partindo de saldo 0. */
export function stockSetResult(
  variantId: string,
  request: StockSetRequest,
  overrides: Partial<StockSetResult> = {},
): StockSetResult {
  const movement =
    request.quantity === 0
      ? null
      : stockMovement({
          variantId,
          type: 'adjustment',
          delta: request.quantity,
          reason: 'inventory_count',
          note: request.note,
          balanceAfter: request.quantity,
        })
  return {
    variantId,
    previousQuantity: 0,
    quantity: request.quantity,
    movement,
    replayed: false,
    ...overrides,
  }
}

/** Padrão: saldo 0, histórico vazio e definição coerente com o pedido. */
export function createFakeStockGateway(
  responses: Partial<FakeStockResponses> = {},
): FakeStockGateway {
  const current: FakeStockResponses = {
    getBalance: (variantId) => okResult({ variantId, quantity: 0 }),
    listMovements: okResult([]),
    setStock: (variantId, request) => okResult(stockSetResult(variantId, request)),
    ...responses,
  }
  const calls: FakeStockGateway['calls'] = { getBalance: [], listMovements: [], setStock: [] }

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
    setStock(variantId, request, idempotencyKey) {
      calls.setStock.push({ variantId, request, idempotencyKey })
      return run(current.setStock, [variantId, request, idempotencyKey])
    },
  }
}
