import {
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import {
  COST_COMPONENTS,
  componentLabel,
  costText,
  type ActualCost,
  type ActualCostLine,
  type ReferenceNames,
} from '../domain/actualCost'
import type { Loadable } from '../state/loadable'
import { ActualCostIssues } from './ActualCostIssues'
import { ActualCostLinesTable } from './ActualCostLinesTable'
import { CostQueryFailure } from './CostQueryState'
import { COST_LOADING, INCOMPLETE_COST, NO_COST_LINES, PROVISIONAL_COST } from './costingMessages'
import {
  COSTING_BADGE_CLASS,
  COSTING_MESSAGE_CLASS,
  COSTING_NOTE_CLASS,
  COSTING_NUMBER_CLASS,
  COSTING_PANEL_CLASS,
  COSTING_SECTION_TITLE_CLASS,
  COSTING_WARNING_CLASS,
} from './costingStyles'

export interface ActualCostSectionProps {
  entry: Loadable<ActualCost>
  names: ReferenceNames
  referenceName: (line: ActualCostLine) => string
  unitSymbol: (materialId: string | null) => string
  onRetry: () => void
}

/** Seção "Custo real": selo, resumo, composição, pendências e linhas; nada é recalculado. */
export function ActualCostSection(props: ActualCostSectionProps) {
  const { entry, onRetry } = props
  return (
    <section aria-labelledby="custo-real-titulo" className="flex flex-col gap-3">
      <h2 id="custo-real-titulo" className={COSTING_SECTION_TITLE_CLASS}>
        Custo real
      </h2>
      {entry.status === 'failed' && entry.error ? (
        <CostQueryFailure error={entry.error} onRetry={onRetry} />
      ) : entry.value ? (
        <CostContent {...props} cost={entry.value} />
      ) : (
        <p className={COSTING_MESSAGE_CLASS} role="status" aria-busy="true">
          {COST_LOADING}
        </p>
      )}
    </section>
  )
}

function CostContent({
  cost,
  names,
  referenceName,
  unitSymbol,
}: ActualCostSectionProps & { cost: ActualCost }) {
  const summary = [
    ['Peças boas', String(cost.goodQuantity)],
    ['Peças refugadas', String(cost.scrapQuantity)],
    ['Custo total', costText(cost.components.total)],
    ['Custo por peça', costText(cost.unitCost)],
    ['Retrabalho (informativo)', costText(cost.reworkCost)],
  ] as const
  return (
    <>
      <p>
        <span className={COSTING_BADGE_CLASS}>
          {cost.isProvisional
            ? PROVISIONAL_COST
            : cost.frozenAt
              ? `Congelado em ${formatOccurredAt(cost.frozenAt)}`
              : 'Congelado'}
        </span>
      </p>
      {!cost.isComplete && <p className={COSTING_WARNING_CLASS}>{INCOMPLETE_COST}</p>}
      <ul aria-label="Resumo do custo" className={COSTING_PANEL_CLASS}>
        {summary.map(([label, value]) => (
          <li key={label}>
            {label}: <strong className={COSTING_NUMBER_CLASS}>{value}</strong>
          </li>
        ))}
      </ul>
      <table className={TABLE_CLASS} aria-label="Composição">
        <thead className={TABLE_HEAD_CLASS}>
          <tr>
            <th scope="col" className={TABLE_HEADER_CLASS}>
              Componente
            </th>
            <th scope="col" className={TABLE_HEADER_CLASS}>
              Valor
            </th>
          </tr>
        </thead>
        <tbody>
          {[...COST_COMPONENTS, 'total' as const].map((component) => (
            <tr key={component} className={TABLE_ROW_CLASS}>
              <td data-label="Componente" className={TABLE_CELL_CLASS}>
                {componentLabel(component)}
              </td>
              <td data-label="Valor" className={`${TABLE_CELL_CLASS} ${COSTING_NUMBER_CLASS}`}>
                {costText(cost.components[component])}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {cost.issues.length > 0 && <ActualCostIssues issues={cost.issues} names={names} />}
      {cost.lines.length === 0 ? (
        <p className={COSTING_NOTE_CLASS}>{NO_COST_LINES}</p>
      ) : (
        <ActualCostLinesTable
          lines={cost.lines}
          referenceName={referenceName}
          unitSymbol={unitSymbol}
        />
      )}
    </>
  )
}
