import { createAuthorizedClient } from '../../api/client'
import type { paths as CatalogPaths } from '../../api/generated/catalog'
import type { CredentialStore } from '../../identity/application/ports'
import type { Result } from '../../catalog/application/ports'
import {
  attempt,
  COMMON_ERRORS,
  errorFrom,
  failure,
  isRecord,
  noContent,
  type StatusMap,
} from '../../catalog/infrastructure/catalogHttp'
import type { PriceGateway } from '../application/ports'
import { isAmount } from '../domain/money'
import type { VariantPrice } from '../domain/price'

export interface HttpPriceGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

// contracts/price-gateway.md. `429` e qualquer status não documentado viram `unexpected` (D1).
const GET_ERRORS: StatusMap = { ...COMMON_ERRORS, 404: 'not_found' }
const SET_ERRORS: StatusMap = { ...COMMON_ERRORS, 404: 'not_found', 422: 'validation' }

const PRICE = '/api/v1/admin/catalog/variants/{variant_id}/price'

/** `200` só vale com a variante pedida, valor em texto no padrão do contrato e moeda BRL. */
function toVariantPrice(body: unknown, variantId: string): VariantPrice | null {
  if (
    !isRecord(body) ||
    body.variant_id !== variantId ||
    body.currency !== 'BRL' ||
    !isAmount(body.amount)
  ) {
    return null
  }
  return { variantId, amount: body.amount, currency: 'BRL' }
}

/**
 * Gateway de preço sobre o cliente tipado autenticado. Só a consulta é repetida após renovar a
 * sessão; a gravação nunca é repetida. Nada é registrado em log.
 */
export function createHttpPriceGateway(options: HttpPriceGatewayOptions): PriceGateway {
  const client = createAuthorizedClient<CatalogPaths>(options)

  return {
    get: (variantId, signal) =>
      attempt(async (): Promise<Result<VariantPrice>> => {
        const { data, response } = await client.GET(PRICE, {
          params: { path: { variant_id: variantId } },
          signal,
        })
        if (response.status !== 200) return errorFrom(response, GET_ERRORS)
        const price = toVariantPrice(data as unknown, variantId)
        return price ? { ok: true, value: price } : failure({ kind: 'unexpected' })
      }),

    set: (variantId, amount) =>
      attempt(async () => {
        const { response } = await client.PUT(PRICE, {
          params: { path: { variant_id: variantId } },
          body: { amount },
        })
        return noContent(response, SET_ERRORS)
      }),
  }
}
