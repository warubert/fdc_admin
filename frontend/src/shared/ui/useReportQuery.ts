'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { isProductId } from '../../catalog/domain/product'
import { parsePageParam } from '../../catalog/domain/listPagination'
import {
  defaultReportPeriod,
  parseReportDate,
  validateReportPeriod,
  type PeriodError,
} from '../domain/reportPeriod'
import { lastReportPage, MAX_REPORT_PAGE } from '../domain/reportPagination'

export interface ReportQueryState {
  from: string
  to: string
  variantId: string | null
  productId: string | null
  page: number
  /** Datas bem formadas mas recusadas (invertidas ou longas demais): não se consulta. */
  periodError: PeriodError | null
  /** O endereço tinha valores inválidos: a tela o substitui pelos normalizados. */
  normalized: boolean
}

export const currentUtcDate = (): string => new Date().toISOString().slice(0, 10)

/** Lê e normaliza o endereço de um relatório; `today` é a data UTC de hoje. */
export function useReportQuery(today: () => string = currentUtcDate): ReportQueryState {
  const search = useSearchParams()
  const [todayUtc] = useState(today)

  const rawFrom = search.get('de')
  const rawTo = search.get('ate')
  const given = rawFrom !== null || rawTo !== null
  const wellFormed =
    rawFrom !== null && rawTo !== null && !!parseReportDate(rawFrom) && !!parseReportDate(rawTo)
  const period = wellFormed ? { from: rawFrom, to: rawTo } : defaultReportPeriod(todayUtc)

  const rawVariant = search.get('variante')
  const variantId = rawVariant !== null && isProductId(rawVariant) ? rawVariant : null
  const rawProduct = search.get('produto')
  const productId =
    variantId !== null && rawProduct !== null && isProductId(rawProduct) ? rawProduct : null

  const parsed = parsePageParam(search.get('pagina'))
  const page = Math.min(parsed.page, MAX_REPORT_PAGE)

  return {
    ...period,
    variantId,
    productId,
    page,
    periodError: validateReportPeriod(period.from, period.to),
    normalized:
      (given && !wellFormed) ||
      (rawVariant !== null && variantId === null) ||
      (rawProduct !== null && productId === null) ||
      parsed.normalized ||
      page !== parsed.page,
  }
}

/**
 * Página do endereço além do total (os dados mudaram): vai à última válida uma única vez por
 * período e filtro, sem laço. Devolve `true` enquanto a página pedida não existe.
 */
export function useReportPageCorrection(
  total: number | null,
  page: number,
  scope: string,
  goTo: (page: number) => void,
): boolean {
  const corrected = useRef<string | null>(null)
  const beyond = total !== null && page > lastReportPage(total)
  useEffect(() => {
    if (total === null) return
    // Uma página válida libera a próxima correção; duas seguidas além do total, não.
    if (!beyond) corrected.current = null
    if (!beyond || corrected.current === scope) return
    corrected.current = scope
    goTo(lastReportPage(total))
  }, [beyond, total, scope, goTo])
  return beyond
}
