// Relatório de produção por dia (UTC) e variante (data-model.md): só peças, sem custo.
import type { ReportQuery } from '../../shared/domain/reportPagination'
import type { VariantLabel } from '../../shared/domain/variantLabel'

export interface OutputReportRow extends VariantLabel {
  day: string
  variantId: string
  goodQuantity: number
  scrapQuantity: number
}

export type OutputReportQuery = ReportQuery
