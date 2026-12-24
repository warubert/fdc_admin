// Linhas e consulta dos relatórios de custo (data-model.md).
import type { ReportQuery } from '../../shared/domain/reportPagination'
import type { VariantLabel } from '../../shared/domain/variantLabel'

export interface OrderCostReportRow extends VariantLabel {
  orderId: string
  orderNumber: number
  variantId: string
  closedAt: string
  goodQuantity: number
  scrapQuantity: number
  isComplete: boolean
  actualTotal: string | null
  unitCost: string | null
  standardTotal: string
  varianceTotal: string | null
}

export interface VariantCostReportRow extends VariantLabel {
  variantId: string
  orders: number
  incompleteOrders: number
  /** Peças boas das ordens completas. */
  goodQuantity: number
  actualTotal: string | null
  averageUnitCost: string | null
  currentStandardUnitCost: string | null
  varianceTotal: string | null
}

/** O relatório por variante não envia `variantId`: o contrato não tem o filtro. */
export type CostReportQuery = ReportQuery
