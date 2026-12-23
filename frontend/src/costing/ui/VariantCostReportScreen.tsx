'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import {
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { useContextVariantSku } from '../../catalog/ui/useContextVariantSku'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { UNIDENTIFIED_VARIANT } from '../../production/ui/OrderHeader'
import { useLeftAfterTenantSwitch } from '../../production/ui/useLeaveAfterTenantSwitch'
import { reportQueryKey } from '../../shared/domain/reportPagination'
import { ReportPeriodForm } from '../../shared/ui/ReportPeriodForm'
import { ReportResults } from '../../shared/ui/ReportResults'
import { eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useReportPageCorrection, useReportQuery } from '../../shared/ui/useReportQuery'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadVariantCostReport } from '../application/costReportThunks'
import { costText } from '../domain/actualCost'
import type { VariantCostReportRow } from '../domain/costReports'
import { selectCanReadCostReports, selectVariantCostReport } from '../state/costingSelectors'
import { costingErrorMessage, REPORT_PERIOD_REFUSED } from './costingMessages'
import { COSTS_PATH, orderCostReportHref, variantCostReportHref } from './costingRoute'
import { COSTING_CELL_LINK_CLASS, COSTING_NOTE_CLASS, COSTING_NUMBER_CLASS } from './costingStyles'

/** Custo por variante no período (`/custos/relatorios/variantes`). Exige custo e produção. */
export function VariantCostReportScreen() {
  const canRead = useAppSelector(selectCanReadCostReports)
  const left = useLeftAfterTenantSwitch(COSTS_PATH)
  if (!canRead) return <AccessDenied />
  return <VariantCostReportContent left={left} />
}

const HEADERS = [
  'Variante',
  'Ordens',
  'Incompletas',
  'Peças boas (completas)',
  'Custo real total',
  'Custo médio por peça',
  'Padrão vigente por peça',
  'Variação acumulada',
  'Ações',
] as const

function VariantCostReportContent({ left }: { left: boolean }) {
  const dispatch = useAppDispatch()
  const router = useRouter()
  const switching = useAppSelector(selectIsSwitchingTenant)
  // A variante do endereço só identifica e destaca: o contrato não tem filtro.
  const { from, to, variantId, productId, page, periodError, normalized } = useReportQuery()
  const sku = useContextVariantSku(left ? null : productId, variantId)
  const entry = useAppSelector(selectVariantCostReport)
  const [reloads, setReloads] = useState(0)
  const blocked = left || switching || periodError !== null

  const key = reportQueryKey({ from, to, variantId: null, page })
  useEffect(() => {
    if (!blocked) void dispatch(loadVariantCostReport({ from, to, variantId: null, page }))
  }, [blocked, dispatch, from, to, page, reloads])

  const href = useCallback(
    (next: number) => variantCostReportHref({ from, to, variantId, productId, page: next }),
    [from, to, variantId, productId],
  )
  useEffect(() => {
    if (normalized && !left) router.replace(href(page))
  }, [normalized, left, router, href, page])

  const mine = entry.queryKey === key && periodError === null ? entry : null
  const data = mine?.value ?? null
  const correct = useCallback((next: number) => router.replace(href(next)), [router, href])
  const beyond = useReportPageCorrection(data?.total ?? null, page, `${from}|${to}`, correct)
  const error = mine?.status === 'failed' ? mine.error : undefined
  if (error?.kind === 'forbidden') return <AccessDenied />

  return (
    <section className="flex flex-col gap-4">
      <header className="flex flex-col gap-4 border-b border-line pb-6">
        <Link href={COSTS_PATH} className={textLinkClass}>
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar a Custos
        </Link>
        <div>
          <p className={eyebrowClass}>CUSTOS</p>
          <h1 tabIndex={-1} className={pageTitleClass}>
            Custo por variante
          </h1>
        </div>
      </header>
      <ReportPeriodForm
        key={`${from}|${to}`}
        from={from}
        to={to}
        legend="Datas de encerramento em UTC; período de até 366 dias"
        apiError={error?.kind === 'validation' ? REPORT_PERIOD_REFUSED : null}
        onSubmit={(nextFrom, nextTo) =>
          router.push(variantCostReportHref({ from: nextFrom, to: nextTo, variantId, productId }))
        }
      />
      {periodError === null && error?.kind !== 'validation' && (
        <ReportResults
          data={beyond ? null : data}
          errorText={error ? costingErrorMessage('query', error).text : null}
          emptyText="Nenhuma variante com ordens encerradas neste período."
          page={page}
          label={{ one: 'variante', many: 'variantes' }}
          onNavigate={(next) => router.push(href(next))}
          onRetry={() => setReloads((count) => count + 1)}
        >
          {(items) => (
            <VariantCostReportTable
              items={items}
              from={from}
              to={to}
              context={sku && variantId && productId ? { variantId, productId, sku } : null}
            />
          )}
        </ReportResults>
      )}
    </section>
  )
}

function VariantCostReportTable({
  items,
  from,
  to,
  context,
}: {
  items: readonly VariantCostReportRow[]
  from: string
  to: string
  context: { variantId: string; productId: string; sku: string } | null
}) {
  return (
    <table className={TABLE_CLASS} aria-label="Custo por variante">
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          {HEADERS.map((header) => (
            <th key={header} scope="col" className={TABLE_HEADER_CLASS}>
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {items.map((row) => {
          const mine = context?.variantId === row.variantId ? context : null
          const cells = [
            mine ? (
              <span key="variant" className="flex min-w-0 flex-col">
                <strong className="font-mono">{mine.sku}</strong>
                <span className={COSTING_NOTE_CLASS}>Variante desta página</span>
              </span>
            ) : (
              UNIDENTIFIED_VARIANT
            ),
            row.orders,
            row.incompleteOrders > 0
              ? `${row.incompleteOrders} (fora das médias)`
              : row.incompleteOrders,
            row.goodQuantity,
            costText(row.actualTotal),
            costText(row.averageUnitCost),
            costText(row.currentStandardUnitCost),
            costText(row.varianceTotal),
            <Link
              key="orders"
              href={orderCostReportHref({
                from,
                to,
                variantId: row.variantId,
                productId: mine?.productId,
              })}
              className={COSTING_CELL_LINK_CLASS}
            >
              Ver ordens
            </Link>,
          ]
          return (
            <tr key={row.variantId} className={`${TABLE_ROW_CLASS} ${mine ? 'bg-brand-soft' : ''}`}>
              {cells.map((cell, column) => (
                <td
                  key={HEADERS[column]}
                  data-label={HEADERS[column]}
                  className={`${TABLE_CELL_CLASS} ${column > 0 ? COSTING_NUMBER_CLASS : ''}`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
