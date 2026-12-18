// Apenas para testes: gateway de categorias de material configurável, com registro de chamadas.
import { okResult } from '../../../catalog/application/testing/fakeCategoryGateway'
import type { MaterialCategory, MaterialCategoryInput } from '../../domain/materialCategory'
import type { MaterialCategoryGateway, PageRequest, Result } from '../ports'

export { failResult, okResult } from '../../../catalog/application/testing/fakeCategoryGateway'

type Responder<A extends unknown[], T> =
  Result<T> | Promise<Result<T>> | ((...args: A) => Result<T> | Promise<Result<T>>)

export interface FakeMaterialCategoryResponses {
  list: Responder<[PageRequest, AbortSignal | undefined], MaterialCategory[]>
  create: Responder<[MaterialCategoryInput], MaterialCategory>
  rename: Responder<[string, MaterialCategoryInput], MaterialCategory>
  remove: Responder<[string], void>
}

export interface FakeMaterialCategoryGateway extends MaterialCategoryGateway {
  calls: {
    list: { limit: number; offset: number; signal: AbortSignal | undefined }[]
    create: MaterialCategoryInput[]
    rename: { id: string; input: MaterialCategoryInput }[]
    remove: string[]
  }
  respond<K extends keyof FakeMaterialCategoryResponses>(
    method: K,
    responder: FakeMaterialCategoryResponses[K],
  ): void
}

export function materialCategory(id: string, name = id): MaterialCategory {
  return { id, name }
}

export function materialCategories(count: number): MaterialCategory[] {
  return Array.from({ length: count }, (_, index) =>
    materialCategory(`mc-${index + 1}`, `Categoria ${index + 1}`),
  )
}

/** Responde `list` com a fatia da lista completa pedida por `limit`/`offset`. */
export function paginateMaterialCategories(all: MaterialCategory[]) {
  return ({ limit, offset }: PageRequest) => okResult(all.slice(offset, offset + limit))
}

function run<A extends unknown[], T>(responder: Responder<A, T>, args: A) {
  return Promise.resolve(typeof responder === 'function' ? responder(...args) : responder)
}

/** Padrão: lista vazia; criar e renomear devolvem a categoria coerente com o pedido. */
export function createFakeMaterialCategoryGateway(
  responses: Partial<FakeMaterialCategoryResponses> = {},
): FakeMaterialCategoryGateway {
  const current: FakeMaterialCategoryResponses = {
    list: okResult([]),
    create: (input) => okResult(materialCategory('mc-new', input.name)),
    rename: (id, input) => okResult(materialCategory(id, input.name)),
    remove: okResult(undefined),
    ...responses,
  }
  const calls: FakeMaterialCategoryGateway['calls'] = {
    list: [],
    create: [],
    rename: [],
    remove: [],
  }
  return {
    calls,
    respond(method, responder) {
      current[method] = responder as never
    },
    list(page, signal) {
      calls.list.push({ ...page, signal })
      return run(current.list, [page, signal])
    },
    create(input) {
      calls.create.push(input)
      return run(current.create, [input])
    },
    rename(id, input) {
      calls.rename.push({ id, input })
      return run(current.rename, [id, input])
    },
    remove(id) {
      calls.remove.push(id)
      return run(current.remove, [id])
    },
  }
}
