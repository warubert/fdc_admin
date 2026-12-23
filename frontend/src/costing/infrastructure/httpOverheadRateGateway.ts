import { createAuthorizedClient } from '../../api/client'
import type { paths as CostingPaths } from '../../api/generated/costing'
import type { CredentialStore } from '../../identity/application/ports'
import type { OverheadRateGateway } from '../application/ports'
import { toEffectiveOverheadRate, toOverheadRate, toOverheadRateList } from './costingDto'
import { attempt, costingErrorFrom, unexpected } from './costingHttp'

export interface HttpOverheadRateGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

const RATES = '/api/v1/admin/costing/overhead-rates'
const EFFECTIVE = '/api/v1/admin/costing/overhead-rates/effective'
const CANCEL = '/api/v1/admin/costing/overhead-rates/{rate_id}/cancel'

/**
 * Gateway da taxa de overhead sobre o cliente tipado autenticado. Só as consultas são repetidas
 * após renovar a sessão; criar e cancelar nunca são repetidos. Nada é registrado em log.
 */
export function createHttpOverheadRateGateway(
  options: HttpOverheadRateGatewayOptions,
): OverheadRateGateway {
  const client = createAuthorizedClient<CostingPaths>(options)

  return {
    listOverheadRates: ({ limit, offset }, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(RATES, {
          params: { query: { limit, offset } },
          signal,
        })
        if (response.status !== 200) return costingErrorFrom(response, error, 'listOverheadRates')
        const value = toOverheadRateList(data as unknown)
        return value ? { ok: true as const, value } : unexpected()
      }),

    getEffectiveOverheadRate: (signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(EFFECTIVE, { signal })
        if (response.status !== 200) {
          return costingErrorFrom(response, error, 'getEffectiveOverheadRate')
        }
        const value = toEffectiveOverheadRate(data as unknown)
        return value ? { ok: true as const, value } : unexpected()
      }),

    createOverheadRate: (idempotencyKey, request) =>
      attempt(async () => {
        const { data, error, response } = await client.POST(RATES, {
          params: { header: { 'Idempotency-Key': idempotencyKey } },
          body: { hourly_rate: request.hourly_rate, effective_from: request.effective_from },
        })
        if (response.status !== 201) return costingErrorFrom(response, error, 'createOverheadRate')
        const value = toOverheadRate(data as unknown)
        return value ? { ok: true as const, value } : unexpected()
      }),

    cancelOverheadRate: (rateId) =>
      attempt(async () => {
        const { data, error, response } = await client.POST(CANCEL, {
          params: { path: { rate_id: rateId } },
        })
        if (response.status !== 200) return costingErrorFrom(response, error, 'cancelOverheadRate')
        const value = toOverheadRate(data as unknown)
        return value && value.id === rateId ? { ok: true as const, value } : unexpected()
      }),
  }
}
