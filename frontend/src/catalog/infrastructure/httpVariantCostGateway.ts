import { createAuthorizedClient } from '../../api/client'
import type { paths as CatalogPaths } from '../../api/generated/catalog'
import type { CredentialStore } from '../../identity/application/ports'
import { isUnitCost } from '../../materials/domain/unitCost'
import type { Result, VariantCostGateway } from '../application/ports'
import { isAmount } from '../domain/money'
import type { VariantCostLine, VariantCosts } from '../domain/variantCosts'
import {
  attempt,
  COMMON_ERRORS,
  errorFrom,
  failure,
  isRecord,
  noContent,
  type StatusMap,
} from './catalogHttp'

export interface HttpVariantCostGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

const GET_ERRORS: StatusMap = { ...COMMON_ERRORS, 404: 'not_found' }
const SAVE_ERRORS: StatusMap = { ...GET_ERRORS, 422: 'validation' }

const COSTS = '/api/v1/admin/catalog/variants/{variant_id}/costs'

const QUANTITY = /^[0-9]+(\.[0-9]{1,6})?$/
const PERCENT = /^[0-9]+(\.[0-9]{1,2})?$/
const SIGNED_AMOUNT = /^-?[0-9]+(\.[0-9]{1,2})?$/

const isText = (value: unknown): value is string => typeof value === 'string'
const isNullable =
  <T>(check: (value: unknown) => value is T) =>
  (value: unknown): value is T | null =>
    value === null || check(value)
const matches =
  (pattern: RegExp) =>
  (value: unknown): value is string =>
    typeof value === 'string' && pattern.test(value)

const nullableAmount = isNullable(isAmount)
const nullableSigned = isNullable(matches(SIGNED_AMOUNT))

function toLine(value: unknown): VariantCostLine | null {
  if (
    !isRecord(value) ||
    !isText(value.material_id) ||
    !isNullable(isText)(value.material_name) ||
    !isNullable(isText)(value.base_unit) ||
    !matches(QUANTITY)(value.quantity) ||
    !isNullable(isUnitCost)(value.unit_cost) ||
    !nullableAmount(value.cost)
  ) {
    return null
  }
  return {
    materialId: value.material_id,
    materialName: value.material_name,
    baseUnit: value.base_unit,
    quantity: value.quantity,
    unitCost: value.unit_cost,
    cost: value.cost,
  }
}

/** Ficha da variante pedida, ou `null` se algum campo estiver fora do contrato. */
function toCosts(value: unknown, variantId: string): VariantCosts | null {
  if (!isRecord(value) || value.variant_id !== variantId || value.currency !== 'BRL') return null
  const { materials, materials_without_cost: withoutCost } = value
  if (!Array.isArray(materials) || !Array.isArray(withoutCost) || !withoutCost.every(isText)) {
    return null
  }
  const lines = materials.map(toLine)
  if (lines.some((line) => line === null)) return null
  if (
    !isAmount(value.labor_cost) ||
    !isAmount(value.machine_cost) ||
    !matches(PERCENT)(value.loss_percent) ||
    !nullableAmount(value.materials_cost) ||
    !nullableAmount(value.loss_cost) ||
    !nullableAmount(value.total_cost) ||
    !nullableAmount(value.effective_price) ||
    !nullableSigned(value.margin) ||
    !nullableSigned(value.margin_percent)
  ) {
    return null
  }
  return {
    variantId,
    lines: lines as VariantCostLine[],
    laborCost: value.labor_cost,
    machineCost: value.machine_cost,
    lossPercent: value.loss_percent,
    materialsCost: value.materials_cost,
    lossCost: value.loss_cost,
    totalCost: value.total_cost,
    effectivePrice: value.effective_price,
    margin: value.margin,
    marginPercent: value.margin_percent,
    materialsWithoutCost: withoutCost,
  }
}

/** Ficha de custos sobre o cliente tipado; o `PUT` nunca é repetido. Nada vai para log. */
export function createHttpVariantCostGateway(
  options: HttpVariantCostGatewayOptions,
): VariantCostGateway {
  const client = createAuthorizedClient<CatalogPaths>(options)
  return {
    get: (variantId, signal) =>
      attempt(async (): Promise<Result<VariantCosts>> => {
        const { data, response } = await client.GET(COSTS, {
          params: { path: { variant_id: variantId } },
          signal,
        })
        if (response.status !== 200) return errorFrom(response, GET_ERRORS)
        const costs = toCosts(data as unknown, variantId)
        return costs ? { ok: true, value: costs } : failure({ kind: 'unexpected' })
      }),

    save: (variantId, input) =>
      attempt(async () => {
        const { response } = await client.PUT(COSTS, {
          params: { path: { variant_id: variantId } },
          body: {
            materials: input.materials.map((line) => ({
              material_id: line.materialId,
              quantity: line.quantity,
            })),
            labor_cost: input.laborCost,
            machine_cost: input.machineCost,
            loss_percent: input.lossPercent,
          },
        })
        return noContent(response, SAVE_ERRORS)
      }),
  }
}
