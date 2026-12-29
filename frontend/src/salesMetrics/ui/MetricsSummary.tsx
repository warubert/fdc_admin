import { formatMoney } from '../../shared/domain/decimalDisplay'
import type { SalesMetrics } from '../domain/salesMetrics'
import { MetricsSection } from './MetricsSection'
import { METRICS_SUMMARY_CLASS, SUMMARY_LABEL_CLASS, SUMMARY_VALUE_CLASS } from './metricsStyles'

/** Números do período como o servidor informou; aqui só se formata. */
export function MetricsSummary({ metrics }: { metrics: SalesMetrics }) {
  const rows: [string, string][] = [
    ['Vendas (pedidos confirmados)', String(metrics.orders)],
    ['Total das vendas', formatMoney(metrics.total)],
    ['Subtotal dos itens', formatMoney(metrics.subtotal)],
    ['Descontos', formatMoney(metrics.discount)],
    ['Frete dos pedidos', formatMoney(metrics.shippingFee)],
    [
      'Ticket médio',
      metrics.averageOrderValue === null
        ? 'Sem vendas no período'
        : formatMoney(metrics.averageOrderValue),
    ],
  ]
  return (
    <MetricsSection title="Resumo">
      <dl className={METRICS_SUMMARY_CLASS}>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className={SUMMARY_LABEL_CLASS}>{label}</dt>
            <dd className={SUMMARY_VALUE_CLASS}>{value}</dd>
          </div>
        ))}
      </dl>
    </MetricsSection>
  )
}
