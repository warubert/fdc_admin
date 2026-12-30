// Apenas para testes: gateway de produtos configurável por resposta, com registro de chamadas.
import type { Category } from '../../domain/category'
import type { Product, ProductInput } from '../../domain/product'
import type { ProductGateway, ProductPageRequest, Result } from '../ports'
import { okResult } from './fakeCategoryGateway'

export { failResult, okResult } from './fakeCategoryGateway'

type Responder<A extends unknown[], T> =
  Result<T> | Promise<Result<T>> | ((...args: A) => Result<T> | Promise<Result<T>>)

export interface FakeProductResponses {
  list: Responder<[ProductPageRequest, AbortSignal | undefined], Product[]>
  get: Responder<[string, AbortSignal | undefined], Product>
  create: Responder<[ProductInput], { id: string }>
  update: Responder<[string, ProductInput], void>
  activate: Responder<[string], void>
  archive: Responder<[string], void>
  listCategories: Responder<[string, AbortSignal | undefined], Category[]>
  replaceCategories: Responder<[string, readonly string[]], void>
}

export interface FakeProductGateway extends ProductGateway {
  calls: {
    list: (ProductPageRequest & { signal: AbortSignal | undefined })[]
    get: { id: string; signal: AbortSignal | undefined }[]
    create: ProductInput[]
    update: { id: string; input: ProductInput }[]
    activate: string[]
    archive: string[]
    listCategories: { id: string; signal: AbortSignal | undefined }[]
    replaceCategories: { id: string; categoryIds: string[] }[]
  }
  respond<K extends keyof FakeProductResponses>(method: K, responder: FakeProductResponses[K]): void
}

export const PRODUCT_ID = '3f0c9a4e-8a52-4f63-9a4d-1f2b3c4d5e6f'

export function product(overrides: Partial<Product> = {}): Product {
  return {
    id: PRODUCT_ID,
    name: 'Camiseta básica',
    slug: 'camiseta-basica',
    description: null,
    price: '129.90',
    status: 'draft',
    activeVariantCount: 0,
    photo: null,
    requiresHeight: true,
    package: null,
    ...overrides,
  }
}

/** `count` produtos numerados a partir de `start` (id `p-N`, nome `Produto N`). */
export function products(count: number, start = 1): Product[] {
  return Array.from({ length: count }, (_, index) =>
    product({
      id: `p-${start + index}`,
      name: `Produto ${start + index}`,
      slug: `produto-${start + index}`,
    }),
  )
}

/** Responde `list` fatiando `all` por `limit`/`offset` (e filtrando o estado), como a API. */
export function paginateProducts(all: readonly Product[]) {
  return ({ limit, offset, status }: ProductPageRequest) =>
    okResult(all.filter((item) => !status || item.status === status).slice(offset, offset + limit))
}

function run<A extends unknown[], T>(responder: Responder<A, T>, args: A) {
  return Promise.resolve(typeof responder === 'function' ? responder(...args) : responder)
}

export function createFakeProductGateway(
  responses: Partial<FakeProductResponses> = {},
): FakeProductGateway {
  const current: FakeProductResponses = {
    list: okResult([]),
    get: okResult(product()),
    create: okResult({ id: PRODUCT_ID }),
    update: okResult(undefined),
    activate: okResult(undefined),
    archive: okResult(undefined),
    listCategories: okResult([]),
    replaceCategories: okResult(undefined),
    ...responses,
  }
  const calls: FakeProductGateway['calls'] = {
    list: [],
    get: [],
    create: [],
    update: [],
    activate: [],
    archive: [],
    listCategories: [],
    replaceCategories: [],
  }

  return {
    calls,
    respond(method, responder) {
      current[method] = responder
    },
    list(page, signal) {
      calls.list.push({ ...page, signal })
      return run(current.list, [page, signal])
    },
    get(id, signal) {
      calls.get.push({ id, signal })
      return run(current.get, [id, signal])
    },
    create(input) {
      calls.create.push(input)
      return run(current.create, [input])
    },
    update(id, input) {
      calls.update.push({ id, input })
      return run(current.update, [id, input])
    },
    activate(id) {
      calls.activate.push(id)
      return run(current.activate, [id])
    },
    archive(id) {
      calls.archive.push(id)
      return run(current.archive, [id])
    },
    listCategories(id, signal) {
      calls.listCategories.push({ id, signal })
      return run(current.listCategories, [id, signal])
    },
    replaceCategories(id, categoryIds) {
      calls.replaceCategories.push({ id, categoryIds: [...categoryIds] })
      return run(current.replaceCategories, [id, categoryIds])
    },
  }
}
