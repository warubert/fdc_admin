// Regras de entrega da loja (ADR-033): configuração, rascunho do formulário, validação local,
// sobreposição de faixas e corpo do PUT. Sem dependência de React, Next, Redux ou HTTP. A
// validação só orienta; o servidor é a autoridade.
import type { CatalogErrorKind } from '../../catalog/domain/category'
import { parsePriceInput, toPriceInputValue } from '../../catalog/domain/money'
import type { Amount, PriceInputError } from '../../catalog/domain/price'
import { formatPostalCode, normalizePostalCode } from './postalCode'

export const MAX_PREPARATION_DAYS = 30
export const MAX_TRANSIT_DAYS = 60
export const MAX_REGIONS = 200
export const MAX_METHODS_PER_REGION = 5
export const MAX_REGION_NAME = 80
export const MAX_METHOD_NAME = 60
/** O contrato aceita até 9999999.99: sete dígitos inteiros. */
const MAX_MONEY_INTEGER_DIGITS = 7

export interface ShippingMethod {
  /** Posição na região, atribuída pelo servidor. */
  readonly code: string
  readonly name: string
  readonly fee: Amount
  readonly freeShippingMinSubtotal: Amount | null
  readonly transitMinDays: number
  readonly transitMaxDays: number
}

export interface ShippingRegion {
  readonly name: string
  /** Oito dígitos. */
  readonly postalCodeStart: string
  readonly postalCodeEnd: string
  readonly methods: ShippingMethod[]
}

export interface ShippingSettings {
  /** `0` enquanto a loja nunca salvou. */
  readonly version: number
  readonly preparationDays: number
  readonly regions: ShippingRegion[]
  /** RFC 3339. */
  readonly updatedAt: string | null
  readonly updatedByUserId: string | null
}

export interface ShippingError {
  readonly kind: CatalogErrorKind
  readonly reason?:
    | 'shipping_regions_overlap'
    | 'payload_too_large'
    | 'carrier_token_invalid'
    | 'carrier_origin_not_found'
    | 'carrier_unavailable'
    | 'carrier_not_configured'
}

export interface MoneyInput {
  amount: Amount
  currency: 'BRL'
}

/** Corpo do `PUT`, no formato do contrato. */
export interface ShippingSettingsInput {
  preparation_days: number
  regions: {
    name: string
    postal_code_start: string
    postal_code_end: string
    methods: {
      name: string
      fee: MoneyInput
      free_shipping_min_subtotal: MoneyInput | null
      transit_min_days: number
      transit_max_days: number
    }[]
  }[]
}

// Rascunho do formulário: texto como digitado. `key` é só local (chaves do React e erros).

export interface MethodDraft {
  key: string
  name: string
  fee: string
  freeShippingMinSubtotal: string
  transitMinDays: string
  transitMaxDays: string
}

export interface RegionDraft {
  key: string
  name: string
  postalCodeStart: string
  postalCodeEnd: string
  methods: MethodDraft[]
}

export interface ShippingDraft {
  preparationDays: string
  regions: RegionDraft[]
}

export type NewKey = () => string

export function emptyMethodDraft(newKey: NewKey): MethodDraft {
  return {
    key: newKey(),
    name: '',
    fee: '',
    freeShippingMinSubtotal: '',
    transitMinDays: '',
    transitMaxDays: '',
  }
}

export function emptyRegionDraft(newKey: NewKey): RegionDraft {
  return {
    key: newKey(),
    name: '',
    postalCodeStart: '',
    postalCodeEnd: '',
    methods: [emptyMethodDraft(newKey)],
  }
}

export function toShippingDraft(settings: ShippingSettings, newKey: NewKey): ShippingDraft {
  return {
    preparationDays: String(settings.preparationDays),
    regions: settings.regions.map((region) => ({
      key: newKey(),
      name: region.name,
      postalCodeStart: formatPostalCode(region.postalCodeStart),
      postalCodeEnd: formatPostalCode(region.postalCodeEnd),
      methods: region.methods.map((method) => ({
        key: newKey(),
        name: method.name,
        fee: toPriceInputValue(method.fee),
        freeShippingMinSubtotal:
          method.freeShippingMinSubtotal === null
            ? ''
            : toPriceInputValue(method.freeShippingMinSubtotal),
        transitMinDays: String(method.transitMinDays),
        transitMaxDays: String(method.transitMaxDays),
      })),
    })),
  }
}

const withoutKeys = (draft: ShippingDraft) =>
  JSON.stringify(draft, (name, value: unknown) => (name === 'key' ? undefined : value))

/** Compara o conteúdo, ignorando as chaves locais. */
export function isDraftEqual(a: ShippingDraft, b: ShippingDraft): boolean {
  return withoutKeys(a) === withoutKeys(b)
}

// Validação

export type TextError = 'required' | 'too_long' | 'duplicate'
export type NumberError = 'required' | 'not_integer' | 'out_of_range'
export type PostalCodeError = 'required' | 'invalid'

export interface RegionErrors {
  name?: TextError
  postalCodeStart?: PostalCodeError
  postalCodeEnd?: PostalCodeError
  range?: 'inverted' | 'overlap'
  /** Nomes das regiões com que a faixa se sobrepõe. */
  withRegions?: string[]
  methods?: 'too_many'
}

export interface MethodErrors {
  name?: TextError
  fee?: PriceInputError
  freeShippingMinSubtotal?: PriceInputError
  transitMinDays?: NumberError
  transitMaxDays?: NumberError
  transit?: 'inverted'
}

export interface ShippingDraftErrors {
  preparationDays?: NumberError
  regions?: 'too_many'
  /** Só regiões e modalidades com algum erro, indexadas pela `key`. */
  byRegion: Record<string, RegionErrors>
  byMethod: Record<string, MethodErrors>
}

export function hasErrors(errors: ShippingDraftErrors): boolean {
  return (
    errors.preparationDays !== undefined ||
    errors.regions !== undefined ||
    Object.keys(errors.byRegion).length > 0 ||
    Object.keys(errors.byMethod).length > 0
  )
}

export interface PostalRange {
  readonly key: string
  readonly name: string
  /** Oito dígitos: a comparação de texto de tamanho fixo ordena os CEPs. */
  readonly start: string
  readonly end: string
}

/** Faixas fechadas: um CEP de borda compartilhado já é sobreposição. */
export function findOverlaps(ranges: readonly PostalRange[]): Map<string, string[]> {
  const found = new Map<string, string[]>()
  const add = (key: string, name: string) => {
    const names = found.get(key)
    if (names) names.push(name)
    else found.set(key, [name])
  }
  const ordered = [...ranges].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0))
  let open: PostalRange[] = []
  for (const current of ordered) {
    open = open.filter((range) => range.end >= current.start)
    for (const range of open) {
      add(range.key, current.name)
      add(current.key, range.name)
    }
    open.push(current)
  }
  return found
}

function duplicates(names: readonly string[]): ReadonlySet<string> {
  const seen = new Set<string>()
  const repeated = new Set<string>()
  for (const name of names) {
    if (seen.has(name)) repeated.add(name)
    seen.add(name)
  }
  return repeated
}

function textError(
  text: string,
  max: number,
  repeated: ReadonlySet<string>,
): TextError | undefined {
  const trimmed = text.trim()
  if (trimmed === '') return 'required'
  if ([...trimmed].length > max) return 'too_long'
  return repeated.has(trimmed) ? 'duplicate' : undefined
}

function daysError(text: string, max: number): NumberError | undefined {
  const trimmed = text.trim()
  if (trimmed === '') return 'required'
  if (!/^-?\d+$/.test(trimmed)) return 'not_integer'
  const days = Number(trimmed)
  return days < 0 || days > max ? 'out_of_range' : undefined
}

export function moneyError(text: string): PriceInputError | undefined {
  const parsed = parsePriceInput(text)
  if (!parsed.ok) return parsed.error
  const [integer] = parsed.amount.split('.')
  return integer.length > MAX_MONEY_INTEGER_DIGITS ? 'too_large' : undefined
}

/** Só as chaves com valor; `null` quando não há erro. */
function compact<T extends object>(errors: T): T | null {
  const entries = Object.entries(errors).filter(([, value]) => value !== undefined)
  return entries.length === 0 ? null : (Object.fromEntries(entries) as T)
}

function methodErrors(method: MethodDraft, repeated: ReadonlySet<string>) {
  const transitMinDays = daysError(method.transitMinDays, MAX_TRANSIT_DAYS)
  const transitMaxDays = daysError(method.transitMaxDays, MAX_TRANSIT_DAYS)
  const inverted =
    !transitMinDays &&
    !transitMaxDays &&
    Number(method.transitMinDays) > Number(method.transitMaxDays)
  return compact<MethodErrors>({
    name: textError(method.name, MAX_METHOD_NAME, repeated),
    fee: moneyError(method.fee),
    freeShippingMinSubtotal:
      method.freeShippingMinSubtotal.trim() === ''
        ? undefined
        : moneyError(method.freeShippingMinSubtotal),
    transitMinDays,
    transitMaxDays,
    transit: inverted ? 'inverted' : undefined,
  })
}

export const postalCodeError = (text: string): PostalCodeError | undefined => {
  if (text.trim() === '') return 'required'
  return normalizePostalCode(text) === null ? 'invalid' : undefined
}

export function validateShippingDraft(draft: ShippingDraft): ShippingDraftErrors {
  const byRegion: Record<string, RegionErrors> = {}
  const byMethod: Record<string, MethodErrors> = {}
  const repeatedRegions = duplicates(draft.regions.map((region) => region.name.trim()))
  const ranges: PostalRange[] = []

  draft.regions.forEach((region, index) => {
    const start = normalizePostalCode(region.postalCodeStart)
    const end = normalizePostalCode(region.postalCodeEnd)
    const inverted = start !== null && end !== null && start > end
    if (start !== null && end !== null && !inverted) {
      const name = region.name.trim() || `Região ${index + 1}`
      ranges.push({ key: region.key, name, start, end })
    }
    const errors = compact<RegionErrors>({
      name: textError(region.name, MAX_REGION_NAME, repeatedRegions),
      postalCodeStart: postalCodeError(region.postalCodeStart),
      postalCodeEnd: postalCodeError(region.postalCodeEnd),
      range: inverted ? 'inverted' : undefined,
      methods: region.methods.length > MAX_METHODS_PER_REGION ? 'too_many' : undefined,
    })
    if (errors) byRegion[region.key] = errors

    const repeated = duplicates(region.methods.map((method) => method.name.trim()))
    for (const method of region.methods) {
      const found = methodErrors(method, repeated)
      if (found) byMethod[method.key] = found
    }
  })

  for (const [key, withRegions] of findOverlaps(ranges)) {
    byRegion[key] = { ...byRegion[key], range: 'overlap', withRegions }
  }

  const preparationDays = daysError(draft.preparationDays, MAX_PREPARATION_DAYS)
  return {
    ...(preparationDays && { preparationDays }),
    ...(draft.regions.length > MAX_REGIONS && { regions: 'too_many' as const }),
    byRegion,
    byMethod,
  }
}

export function toMoneyInput(text: string): MoneyInput {
  const parsed = parsePriceInput(text)
  if (!parsed.ok) throw new Error('rascunho não validado')
  return { amount: parsed.amount, currency: 'BRL' }
}

/** Corpo do `PUT`; só para rascunhos sem erros. */
export function toShippingInput(draft: ShippingDraft): ShippingSettingsInput {
  return {
    preparation_days: Number(draft.preparationDays.trim()),
    regions: draft.regions.map((region) => ({
      name: region.name.trim(),
      postal_code_start: normalizePostalCode(region.postalCodeStart) ?? '',
      postal_code_end: normalizePostalCode(region.postalCodeEnd) ?? '',
      methods: region.methods.map((method) => ({
        name: method.name.trim(),
        fee: toMoneyInput(method.fee),
        free_shipping_min_subtotal:
          method.freeShippingMinSubtotal.trim() === ''
            ? null
            : toMoneyInput(method.freeShippingMinSubtotal),
        transit_min_days: Number(method.transitMinDays.trim()),
        transit_max_days: Number(method.transitMaxDays.trim()),
      })),
    })),
  }
}
