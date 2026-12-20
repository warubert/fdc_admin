import {
  TABLE_ACTIONS_CELL_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import type { SpecificationItem } from '../domain/specification'
import {
  formatLoss,
  formatQuantity,
  ITEM_KIND_LABELS,
  referenceLabel,
  type ReferenceDisplay,
} from '../domain/specificationFormat'
import { ENGINEERING_ACTION_BUTTON_CLASS, ENGINEERING_NUMBER_CLASS } from './engineeringStyles'

const HEADERS = [
  'Material',
  'Tipo',
  'Quantidade',
  'Na unidade-base',
  'Perda planejada',
  'Necessidade bruta',
] as const

export interface SpecificationItemsTableProps {
  items: readonly SpecificationItem[]
  materials: ReadonlyMap<string, ReferenceDisplay>
  /** Com algum dos dois, a tabela ganha a coluna de ações (rascunho com `engineering.manage`). */
  onEdit?: (index: number) => void
  onRemove?: (index: number) => void
}

/** Itens em ordem de `position`; os valores derivados são os do servidor. */
export function SpecificationItemsTable({
  items,
  materials,
  onEdit,
  onRemove,
}: SpecificationItemsTableProps) {
  const withActions = onEdit !== undefined || onRemove !== undefined
  const rows = items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => a.item.position - b.item.position)
  return (
    <table className={TABLE_CLASS} aria-label="Itens">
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
        {rows.map(({ item, index }) => {
          const label = referenceLabel(materials.get(item.materialId), item.materialId)
          return (
            <tr key={item.materialId} className={TABLE_ROW_CLASS}>
              <td data-label="Material" className={TABLE_CELL_CLASS}>
                {label}
              </td>
              <td data-label="Tipo" className={TABLE_CELL_CLASS}>
                {ITEM_KIND_LABELS[item.kind]}
              </td>
              <td
                data-label="Quantidade"
                className={`${TABLE_CELL_CLASS} ${ENGINEERING_NUMBER_CLASS}`}
              >
                {formatQuantity(item.quantity, item.unit)}
              </td>
              <td
                data-label="Na unidade-base"
                className={`${TABLE_CELL_CLASS} ${ENGINEERING_NUMBER_CLASS}`}
              >
                {formatQuantity(item.baseQuantity, item.baseUnit)}
              </td>
              <td
                data-label="Perda planejada"
                className={`${TABLE_CELL_CLASS} ${ENGINEERING_NUMBER_CLASS}`}
              >
                {formatLoss(item.plannedLossPercent)}
              </td>
              <td
                data-label="Necessidade bruta"
                className={`${TABLE_CELL_CLASS} ${ENGINEERING_NUMBER_CLASS}`}
              >
                {formatQuantity(item.grossBaseQuantity, item.baseUnit)}
              </td>
              {withActions && (
                <td data-label="Ações" className={TABLE_ACTIONS_CELL_CLASS}>
                  {onEdit && (
                    <button
                      type="button"
                      className={ENGINEERING_ACTION_BUTTON_CLASS}
                      aria-label={`Editar ${label}`}
                      onClick={() => onEdit(index)}
                    >
                      Editar
                    </button>
                  )}
                  {onRemove && (
                    <button
                      type="button"
                      className={ENGINEERING_ACTION_BUTTON_CLASS}
                      aria-label={`Remover ${label}`}
                      onClick={() => onRemove(index)}
                    >
                      Remover
                    </button>
                  )}
                </td>
              )}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
