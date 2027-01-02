import Link from 'next/link'
import type { ReactNode } from 'react'
import { ORDERS_PATH } from '../../orders/ui/orderRoute'
import { formatMoney, formatPercent } from '../../shared/domain/decimalDisplay'
import type { SalesCosts, SalesMetrics } from '../domain/salesMetrics'
import { MetricsSection } from './MetricsSection'
import { MESSAGE_LINK_CLASS } from './metricsStyles'
import {
  CARD_CLASS,
  CARD_HINT_CLASS,
  CARD_LABEL_CLASS,
  CARD_VALUE_CLASS,
  CARDS_CLASS,
} from './overviewStyles'

interface Card {
  readonly label: string
  readonly value: string
  readonly hint?: ReactNode
}

const count = new Intl.NumberFormat('pt-BR')

function costCards({ unitsWithCost, cost, profit, marginPercent }: SalesCosts): Card[] {
  const known = unitsWithCost > 0
  return [
    {
      label: 'Custos',
      value: known ? formatMoney(cost) : '—',
      hint: known
        ? `De ${count.format(unitsWithCost)} ${unitsWithCost === 1 ? 'peça vendida' : 'peças vendidas'}`
        : 'Nenhuma peça com custo no período',
    },
    {
      label: 'Lucro estimado',
      value: profit === null ? '—' : formatMoney(profit),
      hint: 'Valor das peças menos o custo, sem frete',
    },
    {
      label: 'Margem',
      value: marginPercent === null ? '—' : formatPercent(marginPercent),
      hint: 'Lucro sobre o valor das peças',
    },
  ]
}

/** Os números do período em destaque. */
export function OverviewCards({ metrics }: { metrics: SalesMetrics }) {
  const pending = metrics.byStatus.find(({ status }) => status === 'awaiting_payment')?.orders ?? 0
  const pendingPath = `${ORDERS_PATH}?${new URLSearchParams({
    estado: 'awaiting_payment',
    de: metrics.from,
    ate: metrics.to,
  })}`
  const cards: Card[] = [
    {
      label: 'Faturamento',
      value: formatMoney(metrics.total),
      hint:
        metrics.discount === '0.00'
          ? `Com ${formatMoney(metrics.shippingFee)} de frete`
          : `Com ${formatMoney(metrics.shippingFee)} de frete, já tirados ${formatMoney(metrics.discount)} de desconto`,
    },
    ...(metrics.costs ? costCards(metrics.costs) : []),
    { label: 'Vendas', value: count.format(metrics.orders), hint: 'Pedidos confirmados' },
    { label: 'Peças vendidas', value: count.format(metrics.units), hint: 'Unidades nos pedidos' },
    {
      label: 'Ticket médio',
      value: metrics.averageOrderValue === null ? '—' : formatMoney(metrics.averageOrderValue),
      hint: 'Faturamento por venda',
    },
    {
      label: 'Pedidos a confirmar',
      value: count.format(pending),
      hint:
        pending > 0 ? (
          <Link href={pendingPath} className={MESSAGE_LINK_CLASS}>
            Ver pedidos a confirmar
          </Link>
        ) : (
          'Nenhum aguardando no período'
        ),
    },
  ]
  return (
    <MetricsSection title="Resumo">
      <dl className={CARDS_CLASS}>
        {cards.map(({ label, value, hint }) => (
          <div key={label} className={CARD_CLASS}>
            <dt className={CARD_LABEL_CLASS}>{label}</dt>
            <dd className={CARD_VALUE_CLASS}>{value}</dd>
            {hint !== undefined && <dd className={CARD_HINT_CLASS}>{hint}</dd>}
          </div>
        ))}
      </dl>
    </MetricsSection>
  )
}
