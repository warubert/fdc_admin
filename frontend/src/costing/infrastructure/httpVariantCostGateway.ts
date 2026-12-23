import { createAuthorizedClient } from '../../api/client'
import type { paths as CostingPaths } from '../../api/generated/costing'
import type { CredentialStore } from '../../identity/application/ports'
import type { VariantCostGateway } from '../application/ports'
import type { StandardCost } from '../domain/variantCost'
import {
  toProductCostSummary,
  toStandardCost,
  toStandardCostList,
  toVariantCost,
} from './costingDto'
import { attempt, costingErrorFrom, unexpected, type CostingResult } from './costingHttp'

export interface HttpVariantCostGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

const COST = '/api/v1/admin/costing/variants/{variant_id}/cost'
const STANDARD_COSTS = '/api/v1/admin/costing/variants/{variant_id}/standard-costs'
const STANDARD_COST = '/api/v1/admin/costing/standard-costs/{standard_cost_id}'
const SUMMARY = '/api/v1/admin/costing/products/{product_id}/cost-summary'

/**
 * Gateway de custo da variante sobre o cliente tipado autenticado. Só as consultas são repetidas
 * após renovar a sessão; a fixação do padrão nunca é repetida. Nada é registrado em log.
 */
export function createHttpVariantCostGateway(
  options: HttpVariantCostGatewayOptions,
): VariantCostGateway {
  const client = createAuthorizedClient<CostingPaths>(options)

  return {
    getVariantCost: (variantId, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(COST, {
          params: { path: { variant_id: variantId } },
          signal,
        })
        if (response.status !== 200) return costingErrorFrom(response, error, 'getVariantCost')
        const value = toVariantCost(data as unknown, variantId)
        return value ? { ok: true as const, value } : unexpected()
      }),

    listStandardCosts: (variantId, { limit, offset }, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(STANDARD_COSTS, {
          params: { path: { variant_id: variantId }, query: { limit, offset } },
          signal,
        })
        if (response.status !== 200) return costingErrorFrom(response, error, 'listStandardCosts')
        const value = toStandardCostList(data as unknown, variantId)
        return value ? { ok: true as const, value } : unexpected()
      }),

    fixStandardCost: (variantId, idempotencyKey) =>
      attempt(async (): Promise<CostingResult<StandardCost>> => {
        const { data, error, response } = await client.POST(STANDARD_COSTS, {
          params: {
            path: { variant_id: variantId },
            header: { 'Idempotency-Key': idempotencyKey },
          },
        })
        if (response.status !== 201) return costingErrorFrom(response, error, 'fixStandardCost')
        const value = toStandardCost(data as unknown)
        return value && value.variantId === variantId ? { ok: true, value } : unexpected()
      }),

    getStandardCost: (standardCostId, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(STANDARD_COST, {
          params: { path: { standard_cost_id: standardCostId } },
          signal,
        })
        if (response.status !== 200) return costingErrorFrom(response, error, 'getStandardCost')
        const value = toStandardCost(data as unknown)
        return value && value.id === standardCostId ? { ok: true as const, value } : unexpected()
      }),

    getProductCostSummary: (productId, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(SUMMARY, {
          params: { path: { product_id: productId } },
          signal,
        })
        if (response.status !== 200) {
          return costingErrorFrom(response, error, 'getProductCostSummary')
        }
        const value = toProductCostSummary(data as unknown, productId)
        return value ? { ok: true as const, value } : unexpected()
      }),
  }
}
