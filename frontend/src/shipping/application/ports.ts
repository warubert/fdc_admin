import type { RequestScope } from '../../identity/application/ports'
import type { Carrier, CarrierSettingsInput } from '../domain/carrier'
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
  getCarrier(signal?: AbortSignal): Promise<Result<Carrier>>
  /** Substitui tudo. Nunca repetido. */
  replaceCarrier(input: CarrierSettingsInput): Promise<Result<Carrier>>
  /** O backend testa o token no SuperFrete antes de guardar; pode levar alguns segundos. */
  connectCarrier(token: string): Promise<Result<Carrier>>
  disconnectCarrier(): Promise<Result<void>>
}

export interface ShippingDeps {
  shippingGateway: ShippingGateway
  requestScope: RequestScope
}
