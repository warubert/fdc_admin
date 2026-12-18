import type { RequestScope } from '../../identity/application/ports'
import type { Result } from '../../catalog/application/ports'
import type { Amount, VariantPrice } from '../domain/price'

export type { Result } from '../../catalog/application/ports'

/** Porta para a API de preço (contracts/price-gateway.md); nunca lança. */
export interface PriceGateway {
  get(variantId: string, signal?: AbortSignal): Promise<Result<VariantPrice>>
  /** Substitui o preço vigente; `amount` já é o texto normalizado do contrato. */
  set(variantId: string, amount: Amount): Promise<Result<void>>
}

export interface PricingDeps {
  priceGateway: PriceGateway
  /** O mesmo escopo da identidade: abortado na troca de loja e no fim da sessão. */
  requestScope: RequestScope
}
