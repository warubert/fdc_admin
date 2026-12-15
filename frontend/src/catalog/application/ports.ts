import type { RequestScope } from '../../identity/application/ports'
import type { CatalogError, Category, CategoryInput } from '../domain/category'

export type { CategoryInput } from '../domain/category'

export type Result<T> = { ok: true; value: T } | { ok: false; error: CatalogError }

/** Porta para a API de categorias; nunca lança exceções para respostas HTTP ou rede. */
export interface CategoryGateway {
  list(page: { limit: number; offset: number }, signal?: AbortSignal): Promise<Result<Category[]>>
  create(input: CategoryInput): Promise<Result<{ id: string }>>
  update(id: string, input: CategoryInput): Promise<Result<void>>
  remove(id: string): Promise<Result<void>>
}

export interface CatalogDeps {
  categoryGateway: CategoryGateway
  /** O mesmo escopo da identidade: abortado na troca de loja e no fim da sessão. */
  requestScope: RequestScope
}
