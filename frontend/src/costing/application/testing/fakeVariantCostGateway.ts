// Apenas para testes: gateway de custo da variante configurável por resposta, com registro de
// chamadas.
import type { CatalogErrorKind } from '../../../catalog/domain/category'
import {
  createFake,
  type FakeGateway,
  type Responders,
} from '../../../resources/application/testing/fakeResourceGateways'
import type { CostingConflictCode } from '../../domain/costingError'
import type { PageRequest, Result, VariantCostGateway } from '../ports'
import {
  NEW_STANDARD_COST_ID,
  productCostSummary,
  standardCost,
  variantCost,
} from './costingFixtures'

export const okResult = <T>(value: T): Result<T> => ({ ok: true, value })
export const failResult = (kind: CatalogErrorKind, code?: CostingConflictCode): Result<never> => ({
  ok: false,
  error: code ? { kind, code } : { kind },
})

/** Responde `listStandardCosts` com a fatia da lista completa pedida por `limit`/`offset`. */
export function paginate<T>(all: T[]) {
  return (_variantId: string, { limit, offset }: PageRequest) =>
    okResult(all.slice(offset, offset + limit))
}

export type FakeVariantCostGateway = FakeGateway<VariantCostGateway>

/** Padrão: variante com custo completo, sem histórico; fixar devolve o padrão novo. */
export function createFakeVariantCostGateway(
  responses: Partial<Responders<VariantCostGateway>> = {},
): FakeVariantCostGateway {
  return createFake<VariantCostGateway>(
    {
      getVariantCost: (variantId) => okResult(variantCost({ variantId })),
      listStandardCosts: okResult([]),
      fixStandardCost: (variantId) =>
        okResult(standardCost({ id: NEW_STANDARD_COST_ID, variantId })),
      getStandardCost: (id) => okResult(standardCost({ id })),
      getProductCostSummary: (productId) => okResult(productCostSummary({ productId })),
    },
    responses,
  )
}
