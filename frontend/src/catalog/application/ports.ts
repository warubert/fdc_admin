import type { RequestScope } from '../../identity/application/ports'
import type { CatalogError, Category, CategoryInput } from '../domain/category'
import type { Product, ProductInput, ProductStatus } from '../domain/product'
import type { Variant, VariantInput } from '../domain/variant'
import type { VariantCostInput, VariantCosts } from '../domain/variantCosts'
import type { VariantPhoto } from '../domain/variantPhoto'

export type { CategoryInput } from '../domain/category'
export type { ProductInput } from '../domain/product'
export type { VariantInput } from '../domain/variant'

export type Result<T> = { ok: true; value: T } | { ok: false; error: CatalogError }

export interface PageRequest {
  limit: number
  offset: number
}

/** Porta para a API de categorias; nunca lança exceções para respostas HTTP ou rede. */
export interface CategoryGateway {
  list(page: PageRequest, signal?: AbortSignal): Promise<Result<Category[]>>
  create(input: CategoryInput): Promise<Result<{ id: string }>>
  update(id: string, input: CategoryInput): Promise<Result<void>>
  remove(id: string): Promise<Result<void>>
}

/** Consulta da lista de produtos; `status: null` = todos os estados. */
export interface ProductPageRequest extends PageRequest {
  status: ProductStatus | null
}

/** Porta para a API de produtos (contracts/product-gateways.md); nunca lança. */
export interface ProductGateway {
  list(page: ProductPageRequest, signal?: AbortSignal): Promise<Result<Product[]>>
  get(id: string, signal?: AbortSignal): Promise<Result<Product>>
  create(input: ProductInput): Promise<Result<{ id: string }>>
  update(id: string, input: ProductInput): Promise<Result<void>>
  activate(id: string): Promise<Result<void>>
  archive(id: string): Promise<Result<void>>
  /** Lista completa das categorias associadas, na ordem do servidor. */
  listCategories(id: string, signal?: AbortSignal): Promise<Result<Category[]>>
  /** Substitui todas as associações; lista vazia remove todas. */
  replaceCategories(id: string, categoryIds: readonly string[]): Promise<Result<void>>
}

/** Porta para a API de variantes (contracts/product-gateways.md); nunca lança. */
export interface VariantGateway {
  list(productId: string, page: PageRequest, signal?: AbortSignal): Promise<Result<Variant[]>>
  create(productId: string, input: VariantInput): Promise<Result<{ id: string }>>
  update(productId: string, variantId: string, input: VariantInput): Promise<Result<void>>
  archive(variantId: string): Promise<Result<void>>
}

/** Dependências por agregado: cada grupo de thunks pede só a porta que usa (ISP). */
export interface CategoryDeps {
  categoryGateway: CategoryGateway
  /** O mesmo escopo da identidade: abortado na troca de loja e no fim da sessão. */
  requestScope: RequestScope
}

export interface ProductDeps {
  productGateway: ProductGateway
  requestScope: RequestScope
}

export interface VariantDeps {
  variantGateway: VariantGateway
  requestScope: RequestScope
}

/** Porta para a ficha de custos da variante; nunca lança. */
export interface VariantCostGateway {
  get(variantId: string, signal?: AbortSignal): Promise<Result<VariantCosts>>
  /** Substitui a ficha inteira; o servidor responde sem corpo. */
  save(variantId: string, input: VariantCostInput): Promise<Result<void>>
}

export interface VariantCostDeps {
  variantCostGateway: VariantCostGateway
  requestScope: RequestScope
}

/** Porta para as fotos da variante; nunca lança. */
export interface VariantPhotoGateway {
  list(variantId: string, signal?: AbortSignal): Promise<Result<VariantPhoto[]>>
  /** Conteúdo da imagem (exige o token: não serve como `<img src>` direto). */
  download(variantId: string, photoId: string, signal?: AbortSignal): Promise<Result<Blob>>
  /** Envia o arquivo cru como corpo; nunca é repetido. */
  upload(variantId: string, file: Blob): Promise<Result<VariantPhoto>>
  /** Lista todas as fotos atuais, uma vez cada; a primeira vira a principal. */
  reorder(variantId: string, photoIds: readonly string[]): Promise<Result<void>>
  remove(variantId: string, photoId: string): Promise<Result<void>>
}

/** Cria e revoga object URLs (injetado para testes e para nunca vazar URLs). */
export interface ObjectUrls {
  create(blob: Blob): string
  revoke(url: string): void
}

export interface VariantPhotoDeps {
  variantPhotoGateway: VariantPhotoGateway
  objectUrls: ObjectUrls
  requestScope: RequestScope
}

export type CatalogDeps = CategoryDeps &
  ProductDeps &
  VariantDeps &
  VariantCostDeps &
  VariantPhotoDeps
