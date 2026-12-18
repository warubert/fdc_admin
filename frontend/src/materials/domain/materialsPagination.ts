// Paginação e endereços da área de materiais. Sem dependência de React, Next, Redux ou HTTP.
import { pageOffset as commonPageOffset, parsePageParam } from '../../catalog/domain/listPagination'
import type { MaterialStatus } from './material'

export { parsePageParam }

export const MATERIAL_PAGE_SIZE = 25
export const MATERIAL_CATEGORY_PAGE_SIZE = 25
/** Itens por consulta ao montar o índice de categorias (máximo do contrato). */
export const MATERIAL_CATEGORY_INDEX_PAGE_SIZE = 100
/** Consultas no máximo para o índice: teto de 1.000 categorias. */
export const MATERIAL_CATEGORY_INDEX_MAX_PAGES = 10

export const MATERIALS_PATH = '/materiais'
export const MATERIAL_CATEGORIES_PATH = '/materiais/categorias'

export const materialPageOffset = (page: number) => commonPageOffset(page, MATERIAL_PAGE_SIZE)
export const materialCategoryPageOffset = (page: number) =>
  commonPageOffset(page, MATERIAL_CATEGORY_PAGE_SIZE)

const STATUS_PARAMS: Record<MaterialStatus, string> = { active: 'ativo', inactive: 'inativo' }

const STATUS_BY_PARAM = new Map<string, MaterialStatus>(
  Object.entries(STATUS_PARAMS).map(([status, param]) => [param, status as MaterialStatus]),
)

/** Ausente → `null` ("Todos"); desconhecido → `null` com `normalized` para corrigir o endereço. */
export function parseMaterialStatusParam(raw: string | null | undefined): {
  status: MaterialStatus | null
  normalized: boolean
} {
  if (raw === null || raw === undefined) return { status: null, normalized: false }
  const status = STATUS_BY_PARAM.get(raw)
  return status ? { status, normalized: false } : { status: null, normalized: true }
}

/** Endereço da lista; a primeira página e "Todos" não levam parâmetro. */
export function materialsHref({
  page,
  status,
}: {
  page: number
  status: MaterialStatus | null
}): string {
  const params: string[] = []
  if (page > 1) params.push(`pagina=${page}`)
  if (status) params.push(`estado=${STATUS_PARAMS[status]}`)
  return params.length === 0 ? MATERIALS_PATH : `${MATERIALS_PATH}?${params.join('&')}`
}

export function materialCategoriesHref(page: number): string {
  return page > 1 ? `${MATERIAL_CATEGORIES_PATH}?pagina=${page}` : MATERIAL_CATEGORIES_PATH
}

export function materialHref(id: string): string {
  return `${MATERIALS_PATH}/${encodeURIComponent(id)}`
}
