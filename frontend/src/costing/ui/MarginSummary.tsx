'use client'

import { useId } from 'react'
import { formatMoney, formatPercent } from '../../shared/domain/decimalDisplay'
import { marginUnavailableReason } from '../domain/marginText'
import type { Margin, VariantCost } from '../domain/variantCost'
import { marginReasonText, NO_PRICE } from './costingMessages'
import { COSTING_PANEL_CLASS, COSTING_SECTION_TITLE_CLASS } from './costingStyles'

/**
 * "R$ X · Y %" com o que a API devolveu; parte ausente mostra "Indisponível — motivo". O motivo só
 * escolhe o texto: a margem nunca é recalculada aqui.
 */
export function marginText(kind: 'estimated' | 'standard', cost: VariantCost): string {
  const margin: Margin = kind === 'estimated' ? cost.estimatedMargin : cost.standardMargin
  const amountReason = marginUnavailableReason(kind, cost, 'amount')
  const percentReason = marginUnavailableReason(kind, cost, 'percent')
  if (margin.amount === null && margin.percent === null) return marginReasonText(amountReason)
  const amount =
    margin.amount === null ? marginReasonText(amountReason) : formatMoney(margin.amount)
  const percent =
    margin.percent === null ? marginReasonText(percentReason) : formatPercent(margin.percent)
  return `${amount} · ${percent}`
}

/** "Preço e margem": preço vigente e as margens estimada e padrão. */
export function MarginSummary({ cost }: { cost: VariantCost }) {
  const titleId = useId()
  return (
    <section className="mt-8" aria-labelledby={titleId}>
      <h2 id={titleId} className={COSTING_SECTION_TITLE_CLASS}>
        Preço e margem
      </h2>
      <div className={COSTING_PANEL_CLASS}>
        <p className="m-0">
          {cost.price ? `Preço vigente: ${formatMoney(cost.price.amount)}` : NO_PRICE}
        </p>
        <p className="m-0">{`Margem estimada: ${marginText('estimated', cost)}`}</p>
        <p className="m-0">{`Margem padrão: ${marginText('standard', cost)}`}</p>
      </div>
    </section>
  )
}
