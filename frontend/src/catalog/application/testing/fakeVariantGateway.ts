// Apenas para testes: gateway de variantes configurável por resposta, com registro de chamadas.
import type { Variant, VariantInput } from '../../domain/variant'
import type { PageRequest, Result, VariantGateway } from '../ports'
import { okResult } from './fakeCategoryGateway'
import { PRODUCT_ID } from './fakeProductGateway'

type Responder<A extends unknown[], T> =
  Result<T> | Promise<Result<T>> | ((...args: A) => Result<T> | Promise<Result<T>>)

export interface FakeVariantResponses {
  list: Responder<[string, PageRequest, AbortSignal | undefined], Variant[]>
  create: Responder<[string, VariantInput], { id: string }>
  update: Responder<[string, string, VariantInput], void>
  archive: Responder<[string], void>
}

export interface FakeVariantGateway extends VariantGateway {
  calls: {
    list: ({ productId: string; signal: AbortSignal | undefined } & PageRequest)[]
    create: { productId: string; input: VariantInput }[]
    update: { productId: string; variantId: string; input: VariantInput }[]
    archive: string[]
  }
  respond<K extends keyof FakeVariantResponses>(method: K, responder: FakeVariantResponses[K]): void
}

export function variant(overrides: Partial<Variant> = {}): Variant {
  return {
    id: 'v-1',
    productId: PRODUCT_ID,
    name: 'Camiseta azul M',
    sku: 'CAM-AZUL-M',
    options: [
      { name: 'Tamanho', value: 'M' },
      { name: 'Cor', value: 'Azul' },
    ],
    status: 'active',
    price: null,
    effectivePrice: '129.90',
    stockQuantity: 0,
    ...overrides,
  }
}

/** `count` variantes numeradas a partir de `start` (id `v-N`, nome `Variante N`, SKU `SKU-N`, sem opções). */
export function variants(count: number, start = 1): Variant[] {
  return Array.from({ length: count }, (_, index) =>
    variant({
      id: `v-${start + index}`,
      name: `Variante ${start + index}`,
      sku: `SKU-${start + index}`,
      options: [],
    }),
  )
}

/** Responde `list` fatiando `all` por `limit`/`offset`, como a API. */
export function paginateVariants(all: readonly Variant[]) {
  return (_productId: string, { limit, offset }: PageRequest) =>
    okResult(all.slice(offset, offset + limit))
}

function run<A extends unknown[], T>(responder: Responder<A, T>, args: A) {
  return Promise.resolve(typeof responder === 'function' ? responder(...args) : responder)
}

export function createFakeVariantGateway(
  responses: Partial<FakeVariantResponses> = {},
): FakeVariantGateway {
  const current: FakeVariantResponses = {
    list: okResult([]),
    create: okResult({ id: 'new-variant' }),
    update: okResult(undefined),
    archive: okResult(undefined),
    ...responses,
  }
  const calls: FakeVariantGateway['calls'] = { list: [], create: [], update: [], archive: [] }

  return {
    calls,
    respond(method, responder) {
      current[method] = responder
    },
    list(productId, page, signal) {
      calls.list.push({ productId, ...page, signal })
      return run(current.list, [productId, page, signal])
    },
    create(productId, input) {
      calls.create.push({ productId, input })
      return run(current.create, [productId, input])
    },
    update(productId, variantId, input) {
      calls.update.push({ productId, variantId, input })
      return run(current.update, [productId, variantId, input])
    },
    archive(variantId) {
      calls.archive.push(variantId)
      return run(current.archive, [variantId])
    },
  }
}
