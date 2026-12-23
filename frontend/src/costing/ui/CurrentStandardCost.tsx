'use client'

import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import { formatDateText } from '../../shared/domain/dateText'
import { formatMoney } from '../../shared/domain/decimalDisplay'
import type { StandardCostSummary } from '../domain/variantCost'
import { NO_STANDARD_COST } from './costingMessages'
import { COSTING_LIST_CLASS, COSTING_PANEL_CLASS, COSTING_WARNING_CLASS } from './costingStyles'

/** Custo padrão vigente da variante: total, instante, ficha e data das taxas. */
export function CurrentStandardCost({ standard }: { standard: StandardCostSummary | null }) {
  if (!standard) return <p className={COSTING_PANEL_CLASS}>{NO_STANDARD_COST}</p>
  return (
    <div className={COSTING_PANEL_CLASS}>
      <p className="m-0 text-base font-bold">{`Custo padrão: ${formatMoney(standard.totalCost)}`}</p>
      <div className={`text-sm ${COSTING_LIST_CLASS}`}>
        <p className="m-0">{`Fixado em ${formatOccurredAt(standard.createdAt)}`}</p>
        <p className="m-0">{`Ficha versão ${standard.specificationVersionNumber}`}</p>
        <p className="m-0">{`Taxas de ${formatDateText(standard.referenceDate)}`}</p>
      </div>
      {!standard.specificationVersionIsCurrent && (
        <p className={COSTING_WARNING_CLASS}>
          {`O custo padrão vigente foi calculado com a ficha versão ${standard.specificationVersionNumber}, que não é mais a vigente.`}
        </p>
      )}
    </div>
  )
}
