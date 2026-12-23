// Apenas para testes: gateway de produção configurável por resposta, com registro de chamadas
// (inclusive chaves e corpos).
import type { CatalogErrorKind } from '../../../catalog/domain/category'
import {
  createFake,
  type FakeGateway,
  type Responders,
} from '../../../resources/application/testing/fakeResourceGateways'
import type { ProductionConflictCode } from '../../domain/productionError'
import type { PageRequest, ProductionGateway, Result } from '../ports'
import {
  availability,
  inProgressOrder,
  order,
  output,
  recordOf,
  usageLine,
  ENTRY_ID,
} from './productionFixtures'

export const okResult = <T>(value: T): Result<T> => ({ ok: true, value })
export const failResult = (
  kind: CatalogErrorKind,
  code?: ProductionConflictCode,
): Result<never> => ({
  ok: false,
  error: code === undefined ? { kind } : { kind, code },
})

export type FakeProductionGateway = FakeGateway<ProductionGateway>

/** Padrão: ordem em rascunho; apontamentos vazios; escritas devolvem a ordem/registro. */
export function createFakeProductionGateway(
  responses: Partial<Responders<ProductionGateway>> = {},
): FakeProductionGateway {
  return createFake<ProductionGateway>(
    {
      listOrders: okResult([]),
      getOrder: okResult(order()),
      createOrder: okResult(order()),
      updateOrder: okResult(order()),
      refreshSpecification: okResult(order()),
      planOrder: okResult(order()),
      getAvailability: okResult(availability()),
      releaseOrder: okResult(order()),
      cancelOrder: okResult(order()),
      startOrder: okResult(order()),
      pauseOrder: okResult(order()),
      resumeOrder: okResult(order()),
      operationTransition: okResult(undefined),
      listRecords: okResult([]),
      createRecord: (_id, kind) => okResult(recordOf(kind, { id: ENTRY_ID })),
      reverseRecord: (_id, kind) => okResult(recordOf(kind)),
      getMaterialUsage: okResult([usageLine()]),
      listOutputs: okResult({ items: [], total: 0 }),
      createOutput: okResult(output()),
      reverseOutput: okResult(output()),
      completeOrder: okResult(inProgressOrder({ status: 'completed' })),
      closeOrder: okResult(inProgressOrder({ status: 'closed' })),
    },
    responses,
  )
}

/** Fatia `all` por `limit`/`offset`, como a API. */
export const paginate =
  <T>(all: T[]) =>
  (...args: unknown[]) => {
    const page = args.find(
      (arg): arg is PageRequest =>
        typeof arg === 'object' && arg !== null && 'limit' in arg && 'offset' in arg,
    )!
    return okResult(all.slice(page.offset, page.offset + page.limit))
  }
