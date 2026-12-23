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
import { formatDateText } from '../../shared/domain/dateText'
import { reportQueryKey } from '../../shared/domain/reportPagination'
import { ReportPeriodForm } from '../../shared/ui/ReportPeriodForm'
import { ReportResults } from '../../shared/ui/ReportResults'
import { eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useReportPageCorrection, useReportQuery } from '../../shared/ui/useReportQuery'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadOutputReport } from '../application/outputReportThunks'
import type { OutputReportRow } from '../domain/outputReport'
import { selectCanReadOutputReport, selectOutputReport } from '../state/productionSelectors'
import { UNIDENTIFIED_VARIANT } from './OrderHeader'
import { productionMessage } from './productionMessages'
import { outputReportHref, PRODUCTION_PATH } from './productionRoute'
import {
  PRODUCTION_LINK_CLASS,
  PRODUCTION_NOTE_CLASS,
  PRODUCTION_NUMBER_CLASS,
} from './productionStyles'
import { useLeftAfterTenantSwitch } from './useLeaveAfterTenantSwitch'

/** Produção por dia e variante (`/producao/relatorio`). Só `production.read`; sem custo. */
export function OutputReportScreen() {
  const canRead = useAppSelector(selectCanReadOutputReport)
  const left = useLeftAfterTenantSwitch(PRODUCTION_PATH)
  if (!canRead) return <AccessDenied />
  return <OutputReportContent left={left} />
}

function OutputReportContent({ left }: { left: boolean }) {
  const dispatch = useAppDispatch()
  const router = useRouter()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const { from, to, variantId, productId, page, periodError, normalized } = useReportQuery()
  const sku = useContextVariantSku(left ? null : productId, variantId)
  const entry = useAppSelector(selectOutputReport)
  const [reloads, setReloads] = useState(0)
  const blocked = left || switching || periodError !== null

  const key = reportQueryKey({ from, to, variantId, page })
  useEffect(() => {
    if (!blocked) void dispatch(loadOutputReport({ from, to, variantId, page }))
  }, [blocked, dispatch, from, to, variantId, page, reloads])

  const href = useCallback(
    (next: number) => outputReportHref({ from, to, variantId, productId, page: next }),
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
        <Link href={PRODUCTION_PATH} className={textLinkClass}>
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar às ordens
        </Link>
        <div>
          <p className={eyebrowClass}>PRODUÇÃO</p>
          <h1 tabIndex={-1} className={pageTitleClass}>
            Relatório de produção
          </h1>
        </div>
      </header>
      <ReportPeriodForm
        key={`${from}|${to}`}
        from={from}
        to={to}
        legend="Dias em UTC; período de até 366 dias"
        apiError={error?.kind === 'validation' ? 'Período inválido para a API.' : null}
        onSubmit={(nextFrom, nextTo) =>
          router.push(outputReportHref({ from: nextFrom, to: nextTo, variantId, productId }))
        }
      />
      {variantId && (
        <p className={PRODUCTION_NOTE_CLASS}>
          <span>
            {sku ? `Filtrado pela variante ${sku}` : 'Filtrado por uma variante sem identificação'}
          </span>{' '}
          <Link href={outputReportHref({ from, to })} className={PRODUCTION_LINK_CLASS}>
            Remover filtro
          </Link>
        </p>
      )}
      {periodError === null && error?.kind !== 'validation' && (
        <ReportResults
          data={beyond ? null : data}
          errorText={error ? productionMessage(error, 'query').text : null}
          emptyText="Nenhuma produção registrada neste período."
          page={page}
          label={{ one: 'linha', many: 'linhas' }}
          onNavigate={(next) => router.push(href(next))}
          onRetry={() => setReloads((count) => count + 1)}
        >
          {(items) => (
            <OutputReportTable
              items={items}
              context={sku && variantId ? { variantId, sku } : null}
            />
          )}
        </ReportResults>
      )}
    </section>
  )
}

const HEADERS = ['Dia (UTC)', 'Variante', 'Peças boas', 'Peças refugadas'] as const

function OutputReportTable({
  items,
  context,
}: {
  items: readonly OutputReportRow[]
  context: { variantId: string; sku: string } | null
}) {
  return (
    <table className={TABLE_CLASS} aria-label="Produção por dia e variante">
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
            formatDateText(row.day),
            context?.variantId === row.variantId ? context.sku : UNIDENTIFIED_VARIANT,
            row.goodQuantity,
            row.scrapQuantity,
          ]
          return (
            <tr key={`${row.day}-${row.variantId}`} className={TABLE_ROW_CLASS}>
              {cells.map((cell, column) => (
                <td
                  key={HEADERS[column]}
                  data-label={HEADERS[column]}
                  className={`${TABLE_CELL_CLASS} ${column > 1 ? PRODUCTION_NUMBER_CLASS : ''}`}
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
