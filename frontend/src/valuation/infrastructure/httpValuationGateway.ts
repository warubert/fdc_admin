import { createAuthorizedClient } from '../../api/client'
import type { paths as InventoryPaths } from '../../api/generated/inventory'
import type { CredentialStore } from '../../identity/application/ports'
import type { ValuationGateway } from '../application/ports'
import type { ValuationEntry } from '../domain/valuation'
import { toEntryList, toItemValuation, toValuationEntry, toValuationList } from './valuationDto'
import {
  attempt,
  unexpected,
  valuationErrorFrom,
  type ValuationOperation,
  type ValuationResult,
} from './valuationHttp'

export interface HttpValuationGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

const LIST = '/api/v1/admin/inventory/valuation'
const VARIANT_ITEM = '/api/v1/admin/inventory/variants/{variant_id}/valuation'
const MATERIAL_ITEM = '/api/v1/admin/inventory/materials/{material_id}/valuation'
const VARIANT_ENTRIES = '/api/v1/admin/inventory/variants/{variant_id}/valuation/entries'
const MATERIAL_ENTRIES = '/api/v1/admin/inventory/materials/{material_id}/valuation/entries'
const VARIANT_OPENING = '/api/v1/admin/inventory/variants/{variant_id}/opening-valuation'
const MATERIAL_OPENING = '/api/v1/admin/inventory/materials/{material_id}/opening-valuation'
const VARIANT_REVALUATIONS = '/api/v1/admin/inventory/variants/{variant_id}/revaluations'
const MATERIAL_REVALUATIONS = '/api/v1/admin/inventory/materials/{material_id}/revaluations'

interface Raw {
  data?: unknown
  error?: unknown
  response: Response
}

/** Lançamento gravado: `201` (novo) e `200` (repetição idêntica) são sucesso. */
function entryResult(
  { data, error, response }: Raw,
  operation: ValuationOperation,
  expected: { kind: 'variant' | 'material'; id: string },
): ValuationResult<ValuationEntry> {
  if (response.status !== 201 && response.status !== 200) {
    return valuationErrorFrom(response, error, operation)
  }
  const value = toValuationEntry(data, expected)
  return value ? { ok: true, value } : unexpected()
}

/**
 * Gateway de valorização sobre o cliente tipado autenticado. Só as consultas são repetidas após
 * renovar a sessão; as escritas nunca são repetidas. Nada é registrado em log.
 */
export function createHttpValuationGateway(options: HttpValuationGatewayOptions): ValuationGateway {
  const client = createAuthorizedClient<InventoryPaths>(options)

  return {
    listValuation: ({ itemKind, hasCost, limit, offset }, signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(LIST, {
          params: {
            query: {
              ...(itemKind === undefined ? {} : { item_kind: itemKind }),
              ...(hasCost === undefined ? {} : { has_cost: hasCost }),
              limit,
              offset,
            },
          },
          signal,
        })
        if (response.status !== 200) return valuationErrorFrom(response, error, 'listValuation')
        const value = toValuationList(data as unknown)
        return value ? { ok: true as const, value } : unexpected()
      }),

    getItemValuation: (kind, itemId, signal) =>
      attempt(async () => {
        const { data, error, response } =
          kind === 'variant'
            ? await client.GET(VARIANT_ITEM, { params: { path: { variant_id: itemId } }, signal })
            : await client.GET(MATERIAL_ITEM, { params: { path: { material_id: itemId } }, signal })
        if (response.status !== 200) return valuationErrorFrom(response, error, 'getItemValuation')
        const value = toItemValuation(data as unknown, { kind, id: itemId })
        return value ? { ok: true as const, value } : unexpected()
      }),

    listValuationEntries: (kind, itemId, { limit, offset }, signal) =>
      attempt(async () => {
        const query = { limit, offset }
        const { data, error, response } =
          kind === 'variant'
            ? await client.GET(VARIANT_ENTRIES, {
                params: { path: { variant_id: itemId }, query },
                signal,
              })
            : await client.GET(MATERIAL_ENTRIES, {
                params: { path: { material_id: itemId }, query },
                signal,
              })
        if (response.status !== 200) {
          return valuationErrorFrom(response, error, 'listValuationEntries')
        }
        const value = toEntryList(data as unknown, { kind, id: itemId })
        return value ? { ok: true as const, value } : unexpected()
      }),

    openingValuation: (kind, itemId, idempotencyKey, request) =>
      attempt(async () => {
        const header = { 'Idempotency-Key': idempotencyKey }
        const result =
          kind === 'variant'
            ? await client.POST(VARIANT_OPENING, {
                params: { path: { variant_id: itemId }, header },
                body: { unit_cost: request.unit_cost },
              })
            : await client.POST(MATERIAL_OPENING, {
                params: { path: { material_id: itemId }, header },
                body: {
                  unit_cost: request.unit_cost,
                  ...(request.unit_code === undefined ? {} : { unit_code: request.unit_code }),
                },
              })
        return entryResult(result, 'openingValuation', { kind, id: itemId })
      }),

    revalue: (kind, itemId, idempotencyKey, request) =>
      attempt(async () => {
        const header = { 'Idempotency-Key': idempotencyKey }
        const body = { stock_value: request.stock_value, reason: request.reason }
        const result =
          kind === 'variant'
            ? await client.POST(VARIANT_REVALUATIONS, {
                params: { path: { variant_id: itemId }, header },
                body,
              })
            : await client.POST(MATERIAL_REVALUATIONS, {
                params: { path: { material_id: itemId }, header },
                body,
              })
        return entryResult(result, 'revalue', { kind, id: itemId })
      }),
  }
}
