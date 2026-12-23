// Apenas para testes: gateway do custo real e relatórios. Sem resposta configurada, a chamada
// falha: assim os testes provam que nada é consultado sem permissão.
import type { CatalogErrorKind } from '../../../catalog/domain/category'
import {
  createFake,
  type FakeGateway,
  type Responders,
} from '../../../resources/application/testing/fakeResourceGateways'
import type { CostingConflictCode } from '../../domain/costingError'
import type { ActualCostGateway, Result } from '../ports'

export const okResult = <T>(value: T): Result<T> => ({ ok: true, value })
export const failResult = (kind: CatalogErrorKind, code?: CostingConflictCode): Result<never> => ({
  ok: false,
  error: code ? { kind, code } : { kind },
})

export type FakeActualCostGateway = FakeGateway<ActualCostGateway>

const notConfigured = (operation: string) => () => {
  throw new Error(`ActualCostGateway.${operation} chamado sem configuração`)
}

export function createFakeActualCostGateway(
  responses: Partial<Responders<ActualCostGateway>> = {},
): FakeActualCostGateway {
  return createFake<ActualCostGateway>(
    {
      getActualCost: notConfigured('getActualCost'),
      getVariance: notConfigured('getVariance'),
      listOrderCostReport: notConfigured('listOrderCostReport'),
      listVariantCostReport: notConfigured('listVariantCostReport'),
    },
    responses,
  )
}
