import { createAuthorizedClient } from '../../api/client'
import type { components, paths as ShippingPaths } from '../../api/generated/shipping'
import {
  COMMON_ERRORS,
  errorCode,
  isRecord,
  type StatusMap,
} from '../../catalog/infrastructure/catalogHttp'
import { isAmount } from '../../catalog/domain/money'
import type { CredentialStore } from '../../identity/application/ports'
import type { Result, ShippingGateway } from '../application/ports'
import type { ShippingError, ShippingSettings } from '../domain/shippingSettings'

export interface HttpShippingGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

type SettingsDto = components['schemas']['ShippingSettings']
type RegionDto = components['schemas']['Region']
type MethodDto = components['schemas']['Method']

const GET_ERRORS: StatusMap = COMMON_ERRORS
const PUT_ERRORS: StatusMap = { ...COMMON_ERRORS, 413: 'validation', 422: 'validation' }
const OVERLAP: ReadonlySet<'shipping_regions_overlap'> = new Set(['shipping_regions_overlap'])

const SETTINGS = '/api/v1/admin/shipping/settings'

const isMoney = (value: unknown): boolean =>
  isRecord(value) && isAmount(value.amount) && value.currency === 'BRL'

const isPostalCode = (value: unknown): boolean => typeof value === 'string' && /^\d{8}$/.test(value)

const isTextOrNull = (value: unknown): boolean => value === null || typeof value === 'string'

const isMethodDto = (value: unknown): value is MethodDto =>
  isRecord(value) &&
  typeof value.code === 'string' &&
  typeof value.name === 'string' &&
  isMoney(value.fee) &&
  (value.free_shipping_min_subtotal === null || isMoney(value.free_shipping_min_subtotal)) &&
  Number.isSafeInteger(value.transit_min_days) &&
  Number.isSafeInteger(value.transit_max_days)

const isRegionDto = (value: unknown): value is RegionDto =>
  isRecord(value) &&
  typeof value.name === 'string' &&
  isPostalCode(value.postal_code_start) &&
  isPostalCode(value.postal_code_end) &&
  Array.isArray(value.methods) &&
  value.methods.every(isMethodDto)

const isSettingsDto = (value: unknown): value is SettingsDto =>
  isRecord(value) &&
  Number.isSafeInteger(value.version) &&
  Number.isSafeInteger(value.preparation_days) &&
  Array.isArray(value.regions) &&
  value.regions.every(isRegionDto) &&
  isTextOrNull(value.updated_at) &&
  isTextOrNull(value.updated_by_user_id)

const toSettings = (dto: SettingsDto): ShippingSettings => ({
  version: dto.version,
  preparationDays: dto.preparation_days,
  regions: dto.regions.map((region) => ({
    name: region.name,
    postalCodeStart: region.postal_code_start,
    postalCodeEnd: region.postal_code_end,
    methods: region.methods.map((method) => ({
      code: method.code,
      name: method.name,
      fee: method.fee.amount,
      freeShippingMinSubtotal: method.free_shipping_min_subtotal?.amount ?? null,
      transitMinDays: method.transit_min_days,
      transitMaxDays: method.transit_max_days,
    })),
  })),
  updatedAt: dto.updated_at,
  updatedByUserId: dto.updated_by_user_id,
})

async function attempt<T>(run: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await run()
  } catch (error) {
    // Falha de transporte do fetch é TypeError; cancelamento é descartado pelo thunk.
    return { ok: false, error: { kind: error instanceof TypeError ? 'network' : 'unexpected' } }
  }
}

function failureFrom(response: Response, map: StatusMap, body: unknown): Result<never> {
  const kind = map[response.status] ?? 'unexpected'
  let reason: ShippingError['reason']
  if (kind === 'validation') {
    reason = response.status === 413 ? 'payload_too_large' : errorCode(body, OVERLAP)
  }
  return { ok: false, error: reason ? { kind, reason } : { kind } }
}

function settingsResult(
  data: unknown,
  error: unknown,
  response: Response,
  map: StatusMap,
): Result<ShippingSettings> {
  if (response.status !== 200) return failureFrom(response, map, error)
  return isSettingsDto(data)
    ? { ok: true, value: toSettings(data) }
    : { ok: false, error: { kind: 'unexpected' } }
}

/**
 * Gateway do frete sobre o cliente tipado autenticado. Só a consulta é repetida após renovar a
 * sessão; nada é registrado em log.
 */
export function createHttpShippingGateway(options: HttpShippingGatewayOptions): ShippingGateway {
  const client = createAuthorizedClient<ShippingPaths>(options)

  return {
    getSettings: (signal) =>
      attempt(async () => {
        const { data, error, response } = await client.GET(SETTINGS, { signal })
        return settingsResult(data, error, response, GET_ERRORS)
      }),

    replaceSettings: (input) =>
      attempt(async () => {
        const { data, error, response } = await client.PUT(SETTINGS, { body: input })
        return settingsResult(data, error, response, PUT_ERRORS)
      }),
  }
}
