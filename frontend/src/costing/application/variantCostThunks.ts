import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit'
import type { IdentityDeps } from '../../identity/application/ports'
import type { IdentityRootState } from '../../identity/state/types'
import { COSTING_PAGE_SIZE, costingPageOffset } from '../domain/costingPagination'
import type {
  ProductCostSummary,
  StandardCost,
  StandardCostSummary,
  VariantCost,
} from '../domain/variantCost'
import { costingThunks } from './costingThunk'
import type { CostingDeps } from './ports'

const createCostThunk = costingThunks<CostingDeps>()

/** Custo estimado, padrão vigente, preço e margens da variante. */
export const loadVariantCost = createCostThunk<VariantCost, { variantId: string }>(
  'costing/variantCost/load',
  ({ variantId }, extra) =>
    extra.variantCostGateway.getVariantCost(variantId, extra.requestScope.signal()),
)

/** Página `page` do histórico de custos padrão (mais recentes primeiro). */
export const loadStandardCostHistory = createCostThunk<
  StandardCostSummary[],
  { variantId: string; page: number }
>('costing/standardCosts/loadPage', ({ variantId, page }, extra) =>
  extra.variantCostGateway.listStandardCosts(
    variantId,
    { limit: COSTING_PAGE_SIZE, offset: costingPageOffset(page) },
    extra.requestScope.signal(),
  ),
)

/** Custo padrão completo (snapshot). */
export const loadStandardCost = createCostThunk<StandardCost, { id: string }>(
  'costing/standardCosts/load',
  ({ id }, extra) => extra.variantCostGateway.getStandardCost(id, extra.requestScope.signal()),
)

/** Uma fixação por chamada, sem corpo e com a chave da intenção; nunca repetida automaticamente. */
export const fixStandardCost = createCostThunk<
  StandardCost,
  { variantId: string; idempotencyKey: string }
>('costing/standardCosts/fix', ({ variantId, idempotencyKey }, extra) =>
  extra.variantCostGateway.fixStandardCost(variantId, idempotencyKey),
)

/** Resumo de custo do produto (faixas, contagens e uma linha por variante). */
export const loadProductCostSummary = createCostThunk<ProductCostSummary, { productId: string }>(
  'costing/productSummary/load',
  ({ productId }, extra) =>
    extra.variantCostGateway.getProductCostSummary(productId, extra.requestScope.signal()),
)

/** Chave de idempotência nova para uma intenção de escrita (gerador injetado no store). */
export const issueCostingIdempotencyKey =
  (): ThunkAction<string, IdentityRootState, IdentityDeps & CostingDeps, UnknownAction> =>
  (_dispatch, _getState, extra) =>
    extra.newIdempotencyKey()
