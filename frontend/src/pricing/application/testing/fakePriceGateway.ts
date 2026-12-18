// Apenas para testes: gateway de preço configurável por resposta, com registro de chamadas.
import { failResult, okResult } from '../../../catalog/application/testing/fakeCategoryGateway'
import type { Amount, VariantPrice } from '../../domain/price'
import type { PriceGateway, Result } from '../ports'

type Responder<A extends unknown[], T> =
  Result<T> | Promise<Result<T>> | ((...args: A) => Result<T> | Promise<Result<T>>)

export interface FakePriceResponses {
  get: Responder<[string, AbortSignal | undefined], VariantPrice>
  set: Responder<[string, Amount], void>
}

export interface FakePriceGateway extends PriceGateway {
  calls: {
    get: { variantId: string; signal: AbortSignal | undefined }[]
    set: { variantId: string; amount: Amount }[]
  }
  respond<K extends keyof FakePriceResponses>(method: K, responder: FakePriceResponses[K]): void
}

export function variantPrice(overrides: Partial<VariantPrice> = {}): VariantPrice {
  return { variantId: 'v-1', amount: '129.90', currency: 'BRL', ...overrides }
}

function run<A extends unknown[], T>(responder: Responder<A, T>, args: A) {
  return Promise.resolve(typeof responder === 'function' ? responder(...args) : responder)
}

/** Padrão: nenhuma variante tem preço (`get` → `not_found`) e a gravação dá certo. */
export function createFakePriceGateway(
  responses: Partial<FakePriceResponses> = {},
): FakePriceGateway {
  const current: FakePriceResponses = {
    get: failResult('not_found'),
    set: okResult(undefined),
    ...responses,
  }
  const calls: FakePriceGateway['calls'] = { get: [], set: [] }

  return {
    calls,
    respond(method, responder) {
      current[method] = responder as never
    },
    get(variantId, signal) {
      calls.get.push({ variantId, signal })
      return run(current.get, [variantId, signal])
    },
    set(variantId, amount) {
      calls.set.push({ variantId, amount })
      return run(current.set, [variantId, amount])
    },
  }
}
