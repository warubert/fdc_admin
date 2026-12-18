// Lista de produtos e página de variantes. Sem dependência de React, Next, Redux ou HTTP.
import type { ProductStatus } from './product'

/** Itens por página da lista de produtos (data-model.md → Lista de produtos). */
export const PRODUCT_PAGE_SIZE = 25
/** Itens por página das variantes na página do produto. */
export const VARIANT_PAGE_SIZE = 25

export const PRODUCTS_PATH = '/produtos'

/** Termos do endereço, em português. */
const STATUS_PARAMS: Record<ProductStatus, string> = {
  draft: 'rascunho',
  active: 'ativo',
  archived: 'arquivado',
}

const STATUS_BY_PARAM = new Map<string, ProductStatus>(
  Object.entries(STATUS_PARAMS).map(([status, param]) => [param, status as ProductStatus]),
)

/**
 * Lê o filtro de estado do endereço. Ausente → `null` ("Todos"); valor desconhecido → `null` com
 * `normalized` para a tela corrigir o endereço.
 */
export function parseStatusParam(raw: string | null | undefined): {
  status: ProductStatus | null
  normalized: boolean
} {
  if (raw === null || raw === undefined) return { status: null, normalized: false }
  const status = STATUS_BY_PARAM.get(raw)
  return status ? { status, normalized: false } : { status: null, normalized: true }
}

/** Endereço da lista; a primeira página e "Todos" não levam parâmetro. */
export function productsHref({
  page,
  status,
}: {
  page: number
  status: ProductStatus | null
}): string {
  const params: string[] = []
  if (page > 1) params.push(`pagina=${page}`)
  if (status) params.push(`estado=${STATUS_PARAMS[status]}`)
  return params.length === 0 ? PRODUCTS_PATH : `${PRODUCTS_PATH}?${params.join('&')}`
}
