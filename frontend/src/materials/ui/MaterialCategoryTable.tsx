import type { MaterialCategory } from '../domain/materialCategory'
import {
  TABLE_ACTION_BUTTON_CLASS,
  TABLE_ACTIONS_CELL_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'

export interface MaterialCategoryTableProps {
  items: readonly MaterialCategory[]
  canManage: boolean
  onRename?: (category: MaterialCategory) => void
  onDelete?: (category: MaterialCategory) => void
}

/** Lista de categorias de material; nomes são sempre texto. */
export function MaterialCategoryTable({
  items,
  canManage,
  onRename,
  onDelete,
}: MaterialCategoryTableProps) {
  return (
    <table className={TABLE_CLASS}>
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Nome
          </th>
          {canManage && (
            <th scope="col" className={TABLE_HEADER_CLASS}>
              Ações
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className={TABLE_ROW_CLASS}>
            <td data-label="Nome" className={TABLE_CELL_CLASS}>
              {item.name}
            </td>
            {canManage && (
              <td data-label="Ações" className={TABLE_ACTIONS_CELL_CLASS}>
                <button
                  type="button"
                  className={TABLE_ACTION_BUTTON_CLASS}
                  aria-label={`Renomear ${item.name}`}
                  onClick={() => onRename?.(item)}
                >
                  Renomear
                </button>
                <button
                  type="button"
                  className={TABLE_ACTION_BUTTON_CLASS}
                  aria-label={`Excluir ${item.name}`}
                  onClick={() => onDelete?.(item)}
                >
                  Excluir
                </button>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
