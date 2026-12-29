import type { RequestScope } from '../../identity/application/ports'
import type {
  ShippingError,
  ShippingSettings,
  ShippingSettingsInput,
} from '../domain/shippingSettings'

export type Result<T, E = ShippingError> = { ok: true; value: T } | { ok: false; error: E }

/** Porta para a API de frete; nunca lança exceções para respostas HTTP ou rede. */
export interface ShippingGateway {
  getSettings(signal?: AbortSignal): Promise<Result<ShippingSettings>>
  /** Substitui tudo. Nunca repetido. */
  replaceSettings(input: ShippingSettingsInput): Promise<Result<ShippingSettings>>
}

export interface ShippingDeps {
  shippingGateway: ShippingGateway
  requestScope: RequestScope
}
