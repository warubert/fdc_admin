'use client'

import Link from 'next/link'
import {
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { formatMinutes } from '../../engineering/domain/specificationFormat'
import type { VariantRef } from '../../production/ui/productionRoute'
import { useAppSelector } from '../../store/hooks'
import {
  COST_COMPONENTS,
  componentLabel,
  costText,
  percentText,
  type Variance,
} from '../domain/actualCost'
import { selectCanSeeVariantCost } from '../state/costingSelectors'
import type { Loadable } from '../state/loadable'
import { CostQueryFailure } from './CostQueryState'
import { STANDARD_FROZEN_NOTE, VARIANCE_LOADING } from './costingMessages'
import { standardCostHref } from './costingRoute'
import {
  COSTING_BADGE_CLASS,
  COSTING_LINK_CLASS,
  COSTING_MESSAGE_CLASS,
  COSTING_NOTE_CLASS,
  COSTING_NUMBER_CLASS,
  COSTING_SECTION_TITLE_CLASS,
} from './costingStyles'

export interface VarianceSectionProps {
  entry: Loadable<Variance>
  /** Contexto de variante coerente com a ordem; sem ele o padrão não é oferecido. */
  variantRef: VariantRef | null
  onRetry: () => void
}

/** Seção "Variação padrão × real", por componente e total, como a API devolveu. */
export function VarianceSection({ entry, variantRef, onRetry }: VarianceSectionProps) {
  return (
    <section aria-labelledby="variacao-titulo" className="flex flex-col gap-3">
      <h2 id="variacao-titulo" className={COSTING_SECTION_TITLE_CLASS}>
        Variação padrão × real
      </h2>
      {entry.status === 'failed' && entry.error ? (
        <CostQueryFailure error={entry.error} onRetry={onRetry} />
      ) : entry.value ? (
        <VarianceContent variance={entry.value} variantRef={variantRef} />
      ) : (
        <p className={COSTING_MESSAGE_CLASS} role="status" aria-busy="true">
          {VARIANCE_LOADING}
        </p>
      )}
    </section>
  )
}

function VarianceContent({
  variance,
  variantRef,
}: {
  variance: Variance
  variantRef: VariantRef | null
}) {
  const canSeeStandard = useAppSelector(selectCanSeeVariantCost)
  const headers = [
    'Componente',
    'Padrão unitário',
    `Padrão (${variance.goodQuantity} peças)`,
    'Real',
    'Variação',
    'Variação %',
  ]
  return (
    <>
      <p>
        <span className={COSTING_BADGE_CLASS}>
          {variance.isProvisional ? 'Provisório' : 'Congelado'}
        </span>
      </p>
      <table className={TABLE_CLASS} aria-label="Variação por componente">
        <thead className={TABLE_HEAD_CLASS}>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col" className={TABLE_HEADER_CLASS}>
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...COST_COMPONENTS, 'total' as const].map((component) => {
            const cells = [
              componentLabel(component),
              costText(variance.standardUnit[component]),
              costText(variance.standard[component]),
              costText(variance.actual[component]),
              costText(variance.variance[component]),
              percentText(
                variance.variancePercent[component],
                variance.standard[component],
                variance.variance[component],
              ),
            ]
            return (
              <tr key={component} className={TABLE_ROW_CLASS}>
                {cells.map((cell, column) => (
                  <td
                    key={headers[column]}
                    data-label={headers[column]}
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
      <p className={COSTING_NOTE_CLASS}>
        Preparação planejada: {formatMinutes(variance.plannedSetupMinutes)} (informativa, fora do
        padrão)
      </p>
      <p className={COSTING_NOTE_CLASS}>Retrabalho: {costText(variance.reworkCost)}</p>
      {variantRef && canSeeStandard ? (
        <p>
          <Link
            href={standardCostHref(
              variantRef.productId,
              variantRef.variantId,
              variance.standardCostId,
            )}
            className={COSTING_LINK_CLASS}
          >
            Ver custo padrão usado
          </Link>
        </p>
      ) : (
        <p className={COSTING_NOTE_CLASS}>{STANDARD_FROZEN_NOTE}</p>
      )}
    </>
  )
}
