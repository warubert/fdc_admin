import {
  TABLE_ACTIONS_CELL_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import type { SpecificationOperation } from '../domain/specification'
import { formatMinutes, referenceLabel, type ReferenceDisplay } from '../domain/specificationFormat'
import { ENGINEERING_ACTION_BUTTON_CLASS, ENGINEERING_NUMBER_CLASS } from './engineeringStyles'

const HEADERS = [
  'Sequência',
  'Operação',
  'Centro de trabalho',
  'Máquina',
  'Preparação',
  'Tempo por unidade',
] as const

export interface SpecificationOperationsTableProps {
  operations: readonly SpecificationOperation[]
  workCenters: ReadonlyMap<string, ReferenceDisplay>
  machines: ReadonlyMap<string, ReferenceDisplay>
  /** Com algum dos dois, a tabela ganha a coluna de ações (rascunho com `engineering.manage`). */
  onEdit?: (index: number) => void
  onRemove?: (index: number) => void
}

/** Operações em ordem de `sequence`; sem máquina mostra "—". */
export function SpecificationOperationsTable({
  operations,
  workCenters,
  machines,
  onEdit,
  onRemove,
}: SpecificationOperationsTableProps) {
  const withActions = onEdit !== undefined || onRemove !== undefined
  const rows = operations
    .map((operation, index) => ({ operation, index }))
    .sort((a, b) => a.operation.sequence - b.operation.sequence)
  return (
    <table className={TABLE_CLASS} aria-label="Operações">
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          {HEADERS.map((header) => (
            <th key={header} scope="col" className={TABLE_HEADER_CLASS}>
              {header}
            </th>
          ))}
          {withActions && (
            <th scope="col" className={TABLE_HEADER_CLASS}>
              Ações
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ operation, index }) => (
          <tr key={operation.sequence} className={TABLE_ROW_CLASS}>
            <td
              data-label="Sequência"
              className={`${TABLE_CELL_CLASS} ${ENGINEERING_NUMBER_CLASS}`}
            >
              {operation.sequence}
            </td>
            <td data-label="Operação" className={TABLE_CELL_CLASS}>
              {operation.name}
            </td>
            <td data-label="Centro de trabalho" className={TABLE_CELL_CLASS}>
              {referenceLabel(workCenters.get(operation.workCenterId), operation.workCenterId)}
            </td>
            <td data-label="Máquina" className={TABLE_CELL_CLASS}>
              {operation.machineId
                ? referenceLabel(machines.get(operation.machineId), operation.machineId)
                : '—'}
            </td>
            <td
              data-label="Preparação"
              className={`${TABLE_CELL_CLASS} ${ENGINEERING_NUMBER_CLASS}`}
            >
              {formatMinutes(operation.setupMinutes)}
            </td>
            <td
              data-label="Tempo por unidade"
              className={`${TABLE_CELL_CLASS} ${ENGINEERING_NUMBER_CLASS}`}
            >
              {formatMinutes(operation.runMinutesPerUnit)}
            </td>
            {withActions && (
              <td data-label="Ações" className={TABLE_ACTIONS_CELL_CLASS}>
                {onEdit && (
                  <button
                    type="button"
                    className={ENGINEERING_ACTION_BUTTON_CLASS}
                    aria-label={`Editar operação ${operation.name}`}
                    onClick={() => onEdit(index)}
                  >
                    Editar
                  </button>
                )}
                {onRemove && (
                  <button
                    type="button"
                    className={ENGINEERING_ACTION_BUTTON_CLASS}
                    aria-label={`Remover operação ${operation.name}`}
                    onClick={() => onRemove(index)}
                  >
                    Remover
                  </button>
                )}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
