// Endereços do custeio (contracts/ui-costs.md e research R8).

import { reportSearch, type ReportAddress } from '../../shared/domain/reportQueryString'

/** Área "Custos": página inicial e as páginas da loja. */
export const COSTS_PATH = '/custos'
export const COSTS_STOCK_PATH = '/custos/estoque'
export const COSTS_OVERHEAD_PATH = '/custos/overhead'

const variantBase = (productId: string, variantId: string) =>
  `/produtos/${encodeURIComponent(productId)}/variantes/${encodeURIComponent(variantId)}/custo`

/** Custo da variante; a página do histórico de padrões vai em `?pagina=N` (a partir da 2). */
export function variantCostHref(productId: string, variantId: string, page = 1): string {
  const path = variantBase(productId, variantId)
  return page > 1 ? `${path}?pagina=${page}` : path
}

/** Snapshot de um custo padrão. */
export const standardCostHref = (productId: string, variantId: string, standardCostId: string) =>
  `${variantBase(productId, variantId)}/padroes/${encodeURIComponent(standardCostId)}`

/** Relatórios de custo (research R6); o período e o filtro vão no endereço. */
export const COSTS_ORDER_REPORT_PATH = '/custos/relatorios/ordens'
export const COSTS_VARIANT_REPORT_PATH = '/custos/relatorios/variantes'

export const orderCostReportHref = (params: ReportAddress = {}) =>
  `${COSTS_ORDER_REPORT_PATH}${reportSearch(params)}`

export const variantCostReportHref = (params: ReportAddress = {}) =>
  `${COSTS_VARIANT_REPORT_PATH}${reportSearch(params)}`
