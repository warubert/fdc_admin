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
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import { orderHref } from '../../production/ui/productionRoute'
import { useLeftAfterTenantSwitch } from '../../production/ui/useLeaveAfterTenantSwitch'
import { reportQueryKey } from '../../shared/domain/reportPagination'
import { ReportPeriodForm } from '../../shared/ui/ReportPeriodForm'
import { ReportResults } from '../../shared/ui/ReportResults'
import { eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useReportPageCorrection, useReportQuery } from '../../shared/ui/useReportQuery'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadOrderCostReport } from '../application/costReportThunks'
import { costText } from '../domain/actualCost'
import type { OrderCostReportRow } from '../domain/costReports'
import { selectCanReadCostReports, selectOrderCostReport } from '../state/costingSelectors'
import { costingErrorMessage, REPORT_PERIOD_REFUSED } from './costingMessages'
import { COSTS_PATH, orderCostReportHref } from './costingRoute'
import {
  COSTING_CELL_LINK_CLASS,
  COSTING_LINK_CLASS,
  COSTING_NOTE_CLASS,
  COSTING_NUMBER_CLASS,
} from './costingStyles'

/** Custo por ordem encerrada (`/custos/relatorios/ordens`). Exige custo e produção. */
export function OrderCostReportScreen() {
  const canRead = useAppSelector(selectCanReadCostReports)
  // Fora da verificação de permissão: a nova loja pode não dar leitura e a página ainda volta.
  const left = useLeftAfterTenantSwitch(COSTS_PATH)
  if (!canRead) return <AccessDenied />
  return <OrderCostReportContent left={left} />
}

const HEADERS = [
  'Ordem',
  'Encerrada em',
  'Peças boas',
  'Refugo',
  'Custo total',
  'Custo por peça',
  'Custo padrão',
  'Variação',
  'Situação',
] as const

function OrderCostReportContent({ left }: { left: boolean }) {
  const dispatch = useAppDispatch()
  const router = useRouter()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const { from, to, variantId, productId, page, periodError, normalized } = useReportQuery()
  const sku = useContextVariantSku(left ? null : productId, variantId)
  const entry = useAppSelector(selectOrderCostReport)
  const [reloads, setReloads] = useState(0)
  const blocked = left || switching || periodError !== null

  const key = reportQueryKey({ from, to, variantId, page })
  useEffect(() => {
    if (!blocked) void dispatch(loadOrderCostReport({ from, to, variantId, page }))
  }, [blocked, dispatch, from, to, variantId, page, reloads])

  const href = useCallback(
    (next: number) => orderCostReportHref({ from, to, variantId, productId, page: next }),
    [from, to, variantId, productId],
  )
  useEffect(() => {
    if (normalized && !left) router.replace(href(page))
  }, [normalized, left, router, href, page])

  const mine = entry.queryKey === key && periodError === null ? entry : null
  const data = mine?.value ?? null
  const correct = useCallback((next: number) => router.replace(href(next)), [router, href])
  const beyond = useReportPageCorrection(
    data?.total ?? null,
    page,
    reportQueryKey({ from, to, variantId, page: 1 }),
    correct,
  )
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
            Custo por ordem encerrada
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
          router.push(orderCostReportHref({ from: nextFrom, to: nextTo, variantId, productId }))
        }
      />
      {variantId && (
        <p className={COSTING_NOTE_CLASS}>
          <span>
            {sku ? `Filtrado pela variante ${sku}` : 'Filtrado por uma variante sem identificação'}
          </span>{' '}
          <Link href={orderCostReportHref({ from, to })} className={COSTING_LINK_CLASS}>
            Remover filtro
          </Link>
        </p>
      )}
      {periodError === null && error?.kind !== 'validation' && (
        <ReportResults
          data={beyond ? null : data}
          errorText={error ? costingErrorMessage('query', error).text : null}
          emptyText="Nenhuma ordem encerrada neste período."
          page={page}
          label={{ one: 'ordem', many: 'ordens' }}
          onNavigate={(next) => router.push(href(next))}
          onRetry={() => setReloads((count) => count + 1)}
        >
          {(items) => (
            <OrderCostReportTable
              items={items}
              context={productId && variantId ? { productId, variantId } : null}
            />
          )}
        </ReportResults>
      )}
    </section>
  )
}

function OrderCostReportTable({
  items,
  context,
}: {
  items: readonly OrderCostReportRow[]
  context: { productId: string; variantId: string } | null
}) {
  return (
    <table className={TABLE_CLASS} aria-label="Custo por ordem encerrada">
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
          const cells = [
            <Link
              key="link"
              href={orderHref(row.orderId, row.variantId === context?.variantId ? context : null)}
              className={COSTING_CELL_LINK_CLASS}
            >
              Ordem {row.orderNumber}
            </Link>,
            formatOccurredAt(row.closedAt),
            row.goodQuantity,
            row.scrapQuantity,
            costText(row.actualTotal),
            costText(row.unitCost),
            costText(row.standardTotal),
            costText(row.varianceTotal),
            row.isComplete ? 'Completo' : 'Incompleto',
          ]
          return (
            <tr key={row.orderId} className={TABLE_ROW_CLASS}>
              {cells.map((cell, column) => (
                <td
                  key={HEADERS[column]}
                  data-label={HEADERS[column]}
                  className={`${TABLE_CELL_CLASS} ${COSTING_NUMBER_CLASS}`}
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
