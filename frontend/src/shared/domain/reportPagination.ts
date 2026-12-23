// Paginação dos relatórios (research R5): 50 linhas por página, com o `total` da API e o
// deslocamento máximo do contrato. Também o formato de página e a chave estável da consulta.
import { MAX_LIST_OFFSET } from '../../catalog/domain/listPagination'

export const REPORT_PAGE_SIZE = 50

/** Última página que o deslocamento máximo permite pedir. */
export const MAX_REPORT_PAGE = Math.floor(MAX_LIST_OFFSET / REPORT_PAGE_SIZE) + 1

export interface ReportPage<T> {
  items: T[]
  limit: number
  offset: number
  total: number
}

export interface ReportQuery {
  from: string
  to: string
  variantId: string | null
  page: number
}

export const reportOffset = (page: number) => (page - 1) * REPORT_PAGE_SIZE

export function lastReportPage(total: number): number {
  return Math.min(MAX_REPORT_PAGE, Math.max(1, Math.ceil(total / REPORT_PAGE_SIZE)))
}

export function hasNextReportPage(page: number, count: number, total: number): boolean {
  return reportOffset(page) + count < total && page < MAX_REPORT_PAGE
}

export function reportQueryKey({ from, to, variantId, page }: ReportQuery): string {
  return [from, to, variantId ?? '', page].join('|')
}
