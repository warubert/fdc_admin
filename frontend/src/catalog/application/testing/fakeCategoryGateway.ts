// Apenas para testes: gateway de categorias configurável por resposta, com registro de chamadas.
import type { CatalogError, Category, CategoryInput } from '../../domain/category'
import type { CategoryGateway, Result } from '../ports'

type Responder<A extends unknown[], T> =
  Result<T> | Promise<Result<T>> | ((...args: A) => Result<T> | Promise<Result<T>>)

export interface FakeCategoryResponses {
  list: Responder<[{ limit: number; offset: number }, AbortSignal | undefined], Category[]>
  create: Responder<[CategoryInput], { id: string }>
  update: Responder<[string, CategoryInput], void>
  remove: Responder<[string], void>
}

export interface FakeCategoryGateway extends CategoryGateway {
  calls: {
    list: { limit: number; offset: number; signal: AbortSignal | undefined }[]
    create: CategoryInput[]
    update: { id: string; input: CategoryInput }[]
    remove: string[]
  }
  respond<K extends keyof FakeCategoryResponses>(
    method: K,
    responder: FakeCategoryResponses[K],
  ): void
}

export const okResult = <T>(value: T): Result<T> => ({ ok: true, value })
export const failResult = (kind: CatalogError['kind']): Result<never> => ({
  ok: false,
  error: { kind },
})

export function category(id: string, name = id, parentId: string | null = null): Category {
  return { id, name, slug: id, parentId }
}

/** `count` categorias numeradas a partir de `start` (id e slug `cat-N`, nome `Categoria N`). */
export function categories(count: number, start = 1): Category[] {
  return Array.from({ length: count }, (_, index) =>
    category(`cat-${start + index}`, `Categoria ${start + index}`),
  )
}

/** Responde `list` fatiando `all` por `limit`/`offset`, como a API. */
export function paginate(all: readonly Category[]) {
  return ({ limit, offset }: { limit: number; offset: number }) =>
    okResult(all.slice(offset, offset + limit))
}

function run<A extends unknown[], T>(responder: Responder<A, T>, args: A) {
  return Promise.resolve(typeof responder === 'function' ? responder(...args) : responder)
}

export function createFakeCategoryGateway(
  responses: Partial<FakeCategoryResponses> = {},
): FakeCategoryGateway {
  const current: FakeCategoryResponses = {
    list: okResult([]),
    create: okResult({ id: 'new-id' }),
    update: okResult(undefined),
    remove: okResult(undefined),
    ...responses,
  }
  const calls: FakeCategoryGateway['calls'] = { list: [], create: [], update: [], remove: [] }

  return {
    calls,
    respond(method, responder) {
      current[method] = responder
    },
    list(page, signal) {
      calls.list.push({ ...page, signal })
      return run(current.list, [page, signal])
    },
    create(input) {
      calls.create.push(input)
      return run(current.create, [input])
    },
    update(id, input) {
      calls.update.push({ id, input })
      return run(current.update, [id, input])
    },
    remove(id) {
      calls.remove.push(id)
      return run(current.remove, [id])
    },
  }
}
