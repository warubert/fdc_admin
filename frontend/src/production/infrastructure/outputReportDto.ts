// Validação da página do relatório de produção; qualquer violação devolve `null`.
import { parseReportDate } from '../../shared/domain/reportPeriod'
import type { ReportPage } from '../../shared/domain/reportPagination'
import type { OutputReportRow } from '../domain/outputReport'
import { isRecord } from './productionHttp'

const isText = (value: unknown): value is string => typeof value === 'string' && value !== ''

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0

function toRow(value: unknown): OutputReportRow | null {
  if (!isRecord(value)) return null
  const { day, variant_id: variantId, good_quantity: good, scrap_quantity: scrap } = value
  if (typeof day !== 'string' || !parseReportDate(day)) return null
  if (typeof variantId !== 'string' || variantId === '') return null
  if (!isCount(good) || !isCount(scrap)) return null
  // Identificação da variante (ADR-025): obrigatória e não nula.
  const { sku, product_id: productId, product_name: productName } = value
  if (!isText(sku) || !isText(productId) || !isText(productName)) return null
  return { day, variantId, sku, productId, productName, goodQuantity: good, scrapQuantity: scrap }
}

export function toOutputReportPage(value: unknown): ReportPage<OutputReportRow> | null {
  if (!isRecord(value) || !Array.isArray(value.items)) return null
  const { limit, offset, total } = value
  if (!isCount(limit) || !isCount(offset) || !isCount(total)) return null
  const items = value.items.map(toRow)
  if (items.some((item) => item === null)) return null
  return { items: items as OutputReportRow[], limit, offset, total }
}
