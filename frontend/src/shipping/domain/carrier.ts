// Frete pelo SuperFrete (ADR-039): situação da conexão, configuração, rascunho e corpo do PUT. O
// token nunca faz parte destes tipos: o backend não o devolve e a tela não o guarda.
import { toPriceInputValue } from '../../catalog/domain/money'
import type { Amount, PriceInputError } from '../../catalog/domain/price'
import { formatPostalCode, normalizePostalCode } from './postalCode'
import {
  moneyError,
  postalCodeError,
  toMoneyInput,
  type MoneyInput,
  type PostalCodeError,
} from './shippingSettings'

/** `rejected`: o SuperFrete recusou o token e a loja precisa colar outro. */
export type CarrierStatus = 'disconnected' | 'connected' | 'rejected'

export interface Carrier {
  /** Falso quando a plataforma não está configurada para o SuperFrete. */
  readonly available: boolean
  readonly enabled: boolean
  /** Oito dígitos. */
  readonly originPostalCode: string | null
  readonly freeShippingMinSubtotal: Amount | null
  readonly status: CarrierStatus
  /** RFC 3339. */
  readonly connectedAt: string | null
}

/** Corpo do `PUT`: substitui tudo, então os três campos vão sempre. */
export interface CarrierSettingsInput {
  enabled: boolean
  origin_postal_code: string | null
  free_shipping_min_subtotal: MoneyInput | null
}

export interface CarrierDraft {
  enabled: boolean
  originPostalCode: string
  freeShippingMinSubtotal: string
}

export interface CarrierDraftErrors {
  originPostalCode?: PostalCodeError
  freeShippingMinSubtotal?: PriceInputError
}

/** O SuperFrete é a primeira opção da cotação; senão a loja usa só a tabela por região. */
export const isCarrierInUse = (carrier: Carrier): boolean =>
  carrier.available && carrier.enabled && carrier.status === 'connected'

export function toCarrierDraft(carrier: Carrier): CarrierDraft {
  return {
    enabled: carrier.enabled,
    originPostalCode:
      carrier.originPostalCode === null ? '' : formatPostalCode(carrier.originPostalCode),
    freeShippingMinSubtotal:
      carrier.freeShippingMinSubtotal === null
        ? ''
        : toPriceInputValue(carrier.freeShippingMinSubtotal),
  }
}

const isBlank = (text: string) => text.trim() === ''

export function validateCarrierDraft(draft: CarrierDraft): CarrierDraftErrors {
  const postalCode =
    isBlank(draft.originPostalCode) && !draft.enabled
      ? undefined
      : postalCodeError(draft.originPostalCode)
  const minimum = isBlank(draft.freeShippingMinSubtotal)
    ? undefined
    : moneyError(draft.freeShippingMinSubtotal)
  return {
    ...(postalCode && { originPostalCode: postalCode }),
    ...(minimum && { freeShippingMinSubtotal: minimum }),
  }
}

/** Só para rascunhos sem erros. */
export function toCarrierInput(draft: CarrierDraft): CarrierSettingsInput {
  return {
    enabled: draft.enabled,
    origin_postal_code: normalizePostalCode(draft.originPostalCode),
    free_shipping_min_subtotal: isBlank(draft.freeShippingMinSubtotal)
      ? null
      : toMoneyInput(draft.freeShippingMinSubtotal),
  }
}
