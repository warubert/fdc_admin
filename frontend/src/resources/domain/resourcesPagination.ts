// Paginação e endereços da área de recursos. Sem dependência de React, Next, Redux ou HTTP.
import { pageOffset, parsePageParam } from '../../catalog/domain/listPagination'
import type { ResourceStatus, ResourceStatusFilter } from './resource'

export { parsePageParam }

export const RESOURCE_PAGE_SIZE = 25
/** Itens por consulta ao montar um índice de opções (máximo do contrato). */
export const RESOURCE_INDEX_PAGE_SIZE = 100
/** No máximo 10 consultas por índice: teto de 1.000 itens. */
export const RESOURCE_INDEX_MAX_PAGES = 10
export const RATE_HISTORY_PAGE_SIZE = 100
export const RATE_HISTORY_MAX_PAGES = 10
/** Linhas do histórico de taxas por página da tela (paginação local). */
export const RATE_ROWS_PER_PAGE = 25

export const RESOURCES_PATH = '/recursos'
export const WORK_CENTERS_PATH = '/recursos/centros'
export const MACHINES_PATH = '/recursos/maquinas'
export const JOB_FUNCTIONS_PATH = '/recursos/funcoes'
export const EMPLOYEES_PATH = '/recursos/colaboradores'

export const resourcePageOffset = (page: number) => pageOffset(page, RESOURCE_PAGE_SIZE)

const STATUS_PARAMS: Record<ResourceStatus, string> = { active: 'ativo', inactive: 'inativo' }
const STATUS_BY_PARAM = new Map<string, ResourceStatus>(
  Object.entries(STATUS_PARAMS).map(([status, param]) => [param, status as ResourceStatus]),
)

/** Ausente → "Todos"; desconhecido → "Todos" com `normalized` para corrigir o endereço. */
export function parseResourceStatusParam(raw: string | null | undefined): {
  status: ResourceStatusFilter
  normalized: boolean
} {
  if (raw === null || raw === undefined) return { status: null, normalized: false }
  const status = STATUS_BY_PARAM.get(raw)
  return status ? { status, normalized: false } : { status: null, normalized: true }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Identificador com formato de UUID; outro valor não é consultado. */
export const isResourceId = (value: string): boolean => UUID.test(value)

function listHref(
  path: string,
  { page, status }: { page: number; status: ResourceStatusFilter },
  extra: string[] = [],
): string {
  const params: string[] = []
  if (page > 1) params.push(`pagina=${page}`)
  if (status) params.push(`estado=${STATUS_PARAMS[status]}`)
  params.push(...extra)
  return params.length === 0 ? path : `${path}?${params.join('&')}`
}

export const workCentersHref = (query: { page: number; status: ResourceStatusFilter }) =>
  listHref(WORK_CENTERS_PATH, query)

export const jobFunctionsHref = (query: { page: number; status: ResourceStatusFilter }) =>
  listHref(JOB_FUNCTIONS_PATH, query)

export const employeesHref = (query: { page: number; status: ResourceStatusFilter }) =>
  listHref(EMPLOYEES_PATH, query)

export const machinesHref = (query: {
  page: number
  status: ResourceStatusFilter
  workCenterId: string | null
}) =>
  listHref(
    MACHINES_PATH,
    query,
    query.workCenterId ? [`centro=${encodeURIComponent(query.workCenterId)}`] : [],
  )

export const workCenterHref = (id: string) => `${WORK_CENTERS_PATH}/${encodeURIComponent(id)}`
export const machineHref = (id: string) => `${MACHINES_PATH}/${encodeURIComponent(id)}`
