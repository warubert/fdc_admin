import type { ActualCost, Variance } from '../domain/actualCost'
import { costingThunks } from './costingThunk'
import type { CostingDeps } from './ports'

const createActualCostThunk = costingThunks<CostingDeps>()

/** Custo real (provisório ou congelado) da ordem. */
export const loadActualCost = createActualCostThunk<ActualCost, { orderId: string }>(
  'costing/actualCost/load',
  ({ orderId }, extra) =>
    extra.actualCostGateway.getActualCost(orderId, extra.requestScope.signal()),
)

/** Variação padrão × real da ordem. */
export const loadVariance = createActualCostThunk<Variance, { orderId: string }>(
  'costing/variance/load',
  ({ orderId }, extra) => extra.actualCostGateway.getVariance(orderId, extra.requestScope.signal()),
)
