// Endereços de produção (research R3). As páginas da ordem levam `?produto&variante` quando
// abertas pela variante, e a navegação entre subpáginas os preserva.
import { reportSearch, type ReportAddress } from '../../shared/domain/reportQueryString'
import type { OrderStatus } from '../domain/productionOrder'

export const PRODUCTION_PATH = '/producao'
export const PRODUCTION_REPORT_PATH = '/producao/relatorio'

/** Relatório de produção; período, filtro e página no endereço. */
export const outputReportHref = (params: ReportAddress = {}) =>
  `${PRODUCTION_REPORT_PATH}${reportSearch(params)}`

export interface VariantRef {
  readonly productId: string
  readonly variantId: string
}

export type OrderSection = 'resumo' | 'apontamentos' | 'materiais' | 'entregas' | 'custo'

const SECTION_SEGMENT: Record<OrderSection, string> = {
  resumo: '',
  apontamentos: '/apontamentos',
  materiais: '/materiais',
  entregas: '/entregas',
  custo: '/custo',
}

function query(params: Record<string, string | null | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== '') search.set(key, value)
  }
  const text = search.toString()
  return text === '' ? '' : `?${text}`
}

export interface OrdersListParams {
  status?: OrderStatus | null
  dueFrom?: string | null
  dueTo?: string | null
  page?: number
}

/** Lista geral; filtros e página (a partir da 2) vão na URL. */
export function ordersHref({ status, dueFrom, dueTo, page = 1 }: OrdersListParams = {}): string {
  return `${PRODUCTION_PATH}${query({
    estado: status,
    prazoDe: dueFrom,
    prazoAte: dueTo,
    pagina: page > 1 ? String(page) : null,
  })}`
}

/** Página da ordem (ou de uma subpágina), preservando a variante de origem. */
export function orderHref(
  orderId: string,
  variant: VariantRef | null = null,
  section: OrderSection = 'resumo',
): string {
  return `${PRODUCTION_PATH}/${encodeURIComponent(orderId)}${SECTION_SEGMENT[section]}${query({
    produto: variant?.productId,
    variante: variant?.variantId,
  })}`
}

/** Ordens da variante; a página da lista vai em `?pagina=N` (a partir da 2). */
export function variantOrdersHref(productId: string, variantId: string, page = 1): string {
  const base = `/produtos/${encodeURIComponent(productId)}/variantes/${encodeURIComponent(variantId)}/producao`
  return `${base}${query({ pagina: page > 1 ? String(page) : null })}`
}
