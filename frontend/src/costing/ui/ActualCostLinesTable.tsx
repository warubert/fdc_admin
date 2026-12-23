import {
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { formatDecimalText } from '../../materials/domain/conversion'
import { formatDateText } from '../../shared/domain/dateText'
import {
  componentLabel,
  costText,
  isZeroDecimal,
  sourceKindLabel,
  type ActualCostLine,
} from '../domain/actualCost'
import { COSTING_NUMBER_CLASS } from './costingStyles'

const HEADERS = [
  'Componente',
  'Origem',
  'Referência',
  'Quantidade ou horas',
  'Data',
  'Taxa',
  'Valor',
  'Retrabalho',
] as const

const DASH = '—'

export interface ActualCostLinesTableProps {
  lines: readonly ActualCostLine[]
  /** Nome do material, máquina ou colaborador da linha (nunca o id). */
  referenceName: (line: ActualCostLine) => string
  /** Símbolo da unidade-base do material, quando conhecido. */
  unitSymbol: (materialId: string | null) => string
}

function quantityOf(line: ActualCostLine, unit: string): string {
  if (line.baseQuantity !== null) {
    const suffix = unit === '' ? '' : ` ${unit}`
    const base = `${formatDecimalText(line.baseQuantity)}${suffix}`
    const over = line.overPlannedQuantity
    return over === null || isZeroDecimal(over)
      ? base
      : `${base} (acima do planejado: ${formatDecimalText(over)}${suffix})`
  }
  return line.hours === null ? DASH : `${formatDecimalText(line.hours)} h`
}

/** Linhas que formam o custo real, como a API devolveu. */
export function ActualCostLinesTable({
  lines,
  referenceName,
  unitSymbol,
}: ActualCostLinesTableProps) {
  return (
    <table className={TABLE_CLASS} aria-label="Linhas do custo">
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
        {lines.map((line, index) => {
          const cells = [
            componentLabel(line.component),
            sourceKindLabel(line.sourceKind),
            referenceName(line),
            quantityOf(line, unitSymbol(line.materialId)),
            line.workDate === null ? DASH : formatDateText(line.workDate),
            // Material não tem taxa horária; só lançamento de horas pode ficar sem ela.
            line.rate === null && line.hours === null ? DASH : costText(line.rate),
            costText(line.value),
            line.isRework ? 'Sim' : DASH,
          ]
          return (
            <tr key={`${line.sourceId}-${index}`} className={TABLE_ROW_CLASS}>
              {cells.map((cell, column) => (
                <td
                  key={HEADERS[column]}
                  data-label={HEADERS[column]}
                  className={`${TABLE_CELL_CLASS} ${column > 2 ? COSTING_NUMBER_CLASS : ''}`}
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
