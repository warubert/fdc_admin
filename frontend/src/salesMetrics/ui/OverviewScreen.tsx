'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useState } from 'react'
import { selectCanReadProducts } from '../../catalog/state/productSelectors'
import { selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { selectCanReadOrders } from '../../orders/state/ordersSelectors'
import { formatDateText } from '../../shared/domain/dateText'
import { ReportPeriodForm } from '../../shared/ui/ReportPeriodForm'
import { LoadFailure, ScreenHeader } from '../../shared/ui/ScreenStates'
import { buttonClass } from '../../shared/ui/styles'
import { useLoad } from '../../shared/ui/useLoad'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadSalesMetrics, readStoreToday } from '../application/salesMetricsThunks'
import {
  OVERVIEW_PRESETS,
  overviewPresetOf,
  overviewPresetPeriod,
  overviewSearch,
  parseOverviewParams,
  type OverviewPeriod,
} from '../domain/overviewPeriod'
import { hasSales, type SalesMetricsError } from '../domain/salesMetrics'
import { selectLastSalesMetrics } from '../state/salesMetricsSelectors'
import { BestSellers } from './BestSellers'
import { CATALOG_MESSAGE_CLASS, NOTICE_CLASS } from './metricsStyles'
import {
  METRICS_NOTICE,
  metricsErrorMessage,
  missingCostNotice,
  PROFIT_NOTICE,
} from './metricsText'
import { OverviewCards } from './OverviewCards'
import { OverviewCharts, WeekdayChart } from './OverviewCharts'
import { CHARTS_CLASS } from './overviewStyles'
import { StatusMetricsTable } from './StatusMetricsTable'
import { useProductLinks } from './useProductLinks'

const TOP = 5

/** Período recusado no formulário: não há o que consultar. */
const NOT_QUERIED = { meta: { requestStatus: 'fulfilled' } }

const header = <ScreenHeader eyebrow="ADMINISTRAÇÃO" title="Visão geral" />

/** Página inicial do painel: os números de vendas do período, para quem lê pedidos. */
export function OverviewScreen() {
  const canRead = useAppSelector(selectCanReadOrders)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  if (!canRead)
    return (
      <>
        {header}
        <p className={CATALOG_MESSAGE_CLASS}>
          Seu acesso não inclui os números de vendas desta loja. Use o menu para abrir as suas
          áreas.
        </p>
      </>
    )
  return <Content key={contextVersion} />
}

function Content() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const dispatch = useAppDispatch()
  const canReadProducts = useAppSelector(selectCanReadProducts)
  const [today] = useState(() => dispatch(readStoreToday()))
  const { from, to, periodError } = parseOverviewParams(searchParams, today)
  useProductLinks()

  const load = useCallback(
    () =>
      periodError
        ? Promise.resolve(NOT_QUERIED)
        : dispatch(loadSalesMetrics({ from, to, top: TOP })),
    [dispatch, from, to, periodError],
  )
  const { loading, error, waiting, reload } = useLoad<SalesMetricsError>(load)
  // Enquanto o período novo carrega, os números anteriores ficam esmaecidos com o período deles.
  const last = useAppSelector(selectLastSalesMetrics)
  const metrics = periodError || error ? null : last

  if (error?.kind === 'forbidden') return <AccessDenied />

  const navigate = (period: OverviewPeriod) =>
    router.push(`/${overviewSearch(period)}`, { scroll: false })
  const preset = overviewPresetOf({ from, to }, today)

  let status = ''
  if (!periodError && loading) status = metrics ? 'Atualizando…' : 'Carregando…'
  else if (metrics && !hasSales(metrics)) status = 'Nenhuma venda no período.'

  return (
    <section>
      {header}
      <div className="mt-6 flex flex-col gap-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Atalhos de período">
          {OVERVIEW_PRESETS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={buttonClass({ variant: id === preset ? 'primary' : 'default' })}
              aria-pressed={id === preset}
              onClick={() => navigate(overviewPresetPeriod(id, today))}
            >
              {label}
            </button>
          ))}
        </div>
        <ReportPeriodForm
          key={`${from}:${to}`}
          from={from}
          to={to}
          legend="Datas no fuso da loja; período de até 366 dias."
          apiError={error?.kind === 'validation' ? metricsErrorMessage(error) : null}
          onSubmit={(nextFrom, nextTo) => navigate({ from: nextFrom, to: nextTo })}
        />
      </div>
      <p className={CATALOG_MESSAGE_CLASS} role="status" aria-live="polite">
        {status}
      </p>
      {error && error.kind !== 'validation' && (
        <LoadFailure
          message={metricsErrorMessage(error, waiting)}
          disabled={waiting > 0}
          onRetry={reload}
        />
      )}
      {metrics && (
        <div className={loading ? 'opacity-50' : undefined} aria-busy={loading}>
          <p className="mt-6 text-sm text-ink-soft">
            {`Período: ${formatDateText(metrics.from)} a ${formatDateText(metrics.to)}`}
          </p>
          <OverviewCards metrics={metrics} />
          {metrics.costs !== null && metrics.costs.unitsWithoutCost > 0 && (
            <p className={`mt-4 ${NOTICE_CLASS}`}>
              {missingCostNotice(metrics.costs.unitsWithoutCost)}
            </p>
          )}
          <OverviewCharts metrics={metrics} />
          <BestSellers products={metrics.topProducts} canReadProducts={canReadProducts} />
          <div className={CHARTS_CLASS}>
            <WeekdayChart metrics={metrics} />
            <StatusMetricsTable rows={metrics.byStatus} />
          </div>
          <p className={`mt-8 ${NOTICE_CLASS}`}>
            {metrics.costs ? `${METRICS_NOTICE} ${PROFIT_NOTICE}` : METRICS_NOTICE}
          </p>
        </div>
      )}
    </section>
  )
}
