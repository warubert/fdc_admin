'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import {
  selectCanReadProducts,
  selectProductListRequired,
} from '../../catalog/state/productSelectors'
import { productListApplied } from '../../catalog/state/productsSlice'
import { selectIsSwitchingTenant, selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { selectCanReadOrders } from '../../orders/state/ordersSelectors'
import { formatDateText } from '../../shared/domain/dateText'
import { SelectField } from '../../shared/ui/Field'
import { ReportPeriodForm } from '../../shared/ui/ReportPeriodForm'
import { LoadFailure } from '../../shared/ui/ScreenStates'
import { eyebrowClass, pageTitleClass } from '../../shared/ui/styles'
import { useLoad } from '../../shared/ui/useLoad'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadSalesMetrics, readStoreToday } from '../application/salesMetricsThunks'
import { metricsKey, metricsSearch, parseMetricsParams, topOptions } from '../domain/metricsQuery'
import { hasSales, type SalesMetricsError } from '../domain/salesMetrics'
import { selectSalesMetrics } from '../state/salesMetricsSelectors'
import { DailyMetricsTable } from './DailyMetricsTable'
import { CATALOG_MESSAGE_CLASS, NOTICE_CLASS } from './metricsStyles'
import { MetricsSummary } from './MetricsSummary'
import { METRICS_NOTICE, metricsErrorMessage } from './metricsText'
import { SALES_METRICS_PATH } from './salesMetricsRoute'
import { StatusMetricsTable } from './StatusMetricsTable'
import { TopProductsTable } from './TopProductsTable'

/** Período recusado no formulário: não há o que consultar. */
const NOT_QUERIED = { meta: { requestStatus: 'fulfilled' } }

/** Área "Indicadores" (contracts/ui-routes.md). */
export function SalesMetricsScreen() {
  const canRead = useAppSelector(selectCanReadOrders)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  if (!canRead) return <AccessDenied />
  return <Content key={contextVersion} />
}

function Content() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const canReadProducts = useAppSelector(selectCanReadProducts)
  const productListRequired = useAppSelector(selectProductListRequired)
  const [today] = useState(() => dispatch(readStoreToday()))
  const query = parseMetricsParams(searchParams, today)
  const { from, to, top, periodError } = query
  // O período fica sempre no endereço, inclusive o padrão (FR-002).
  const replace = query.normalized || (!searchParams.has('de') && !searchParams.has('ate'))
  const address = `${SALES_METRICS_PATH}${metricsSearch({ from, to, top })}`

  useEffect(() => {
    if (!switching && replace) router.replace(address, { scroll: false })
  }, [switching, replace, address, router])

  // Os links de produto partem daqui: sem limpar a marca de troca de loja, a página aberta
  // voltaria à lista (PB-001).
  useEffect(() => {
    if (!switching && productListRequired) dispatch(productListApplied())
  }, [switching, productListRequired, dispatch])

  const load = useCallback(
    () =>
      periodError ? Promise.resolve(NOT_QUERIED) : dispatch(loadSalesMetrics({ from, to, top })),
    [dispatch, from, to, top, periodError],
  )
  const { loading, error, waiting, reload } = useLoad<SalesMetricsError>(load)
  const stored = useAppSelector((state) => selectSalesMetrics(state, metricsKey(query)))
  // Só depois da resposta deste pedido: nunca os números de outra consulta como atuais (FR-016).
  const metrics = periodError || loading || error ? null : stored

  if (error?.kind === 'forbidden') return <AccessDenied />

  const navigate = (next: { from: string; to: string; top: number }) =>
    router.push(`${SALES_METRICS_PATH}${metricsSearch(next)}`, { scroll: false })

  let status = ''
  if (!periodError && loading) status = 'Carregando indicadores…'
  else if (metrics && !hasSales(metrics)) status = 'Nenhuma venda no período.'

  return (
    <section>
      <header className="border-b border-line pb-6">
        <p className={eyebrowClass}>VENDAS</p>
        <h1 className={pageTitleClass}>Indicadores</h1>
      </header>
      <p className={`mt-4 ${NOTICE_CLASS}`}>{METRICS_NOTICE}</p>
      <div className="mt-6 flex flex-col gap-4">
        <ReportPeriodForm
          key={`${from}:${to}`}
          from={from}
          to={to}
          legend="Datas no fuso da loja; período de até 366 dias."
          apiError={error?.kind === 'validation' ? metricsErrorMessage(error) : null}
          onSubmit={(nextFrom, nextTo) => navigate({ from: nextFrom, to: nextTo, top })}
        />
        <div className="sm:max-w-60">
          <SelectField
            label="Produtos na lista"
            value={String(top)}
            options={topOptions(top).map((option) => ({
              value: String(option),
              label: String(option),
            }))}
            onChange={(next) => navigate({ from, to, top: Number(next) })}
          />
        </div>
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
        <>
          <p className="mt-6 text-sm text-ink-soft">
            {`Período: ${formatDateText(metrics.from)} a ${formatDateText(metrics.to)} · Fuso: ${metrics.timeZone}`}
          </p>
          <MetricsSummary metrics={metrics} />
          <StatusMetricsTable rows={metrics.byStatus} />
          <DailyMetricsTable days={metrics.daily} />
          <TopProductsTable products={metrics.topProducts} canReadProducts={canReadProducts} />
        </>
      )}
    </section>
  )
}
