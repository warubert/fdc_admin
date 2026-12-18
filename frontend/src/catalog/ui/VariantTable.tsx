import {
  canArchiveVariant,
  canEditVariant,
  formatVariantOptions,
  variantStatusLabel,
  type Variant,
} from '../domain/variant'
import {
  TABLE_ACTION_BUTTON_CLASS,
  TABLE_ACTIONS_CELL_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_MONO_CELL_CLASS,
  TABLE_ROW_CLASS,
} from './catalogStyles'

export interface VariantTableProps {
  items: readonly Variant[]
  canWrite: boolean
  onEdit: (variant: Variant) => void
  onArchive: (variant: Variant) => void
}

/** Variantes do produto; SKU e opções são sempre texto. Ações só em variantes ativas. */
export function VariantTable({ items, canWrite, onEdit, onArchive }: VariantTableProps) {
  return (
    <table className={TABLE_CLASS}>
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            SKU
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Opções
          </th>
          <th scope="col" className={TABLE_HEADER_CLASS}>
            Estado
          </th>
          {canWrite && (
            <th scope="col" className={TABLE_HEADER_CLASS}>
              Ações
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className={TABLE_ROW_CLASS}>
            <td data-label="SKU" className={TABLE_MONO_CELL_CLASS}>
              {item.sku}
            </td>
            <td data-label="Opções" className={TABLE_CELL_CLASS}>
              {item.options.length > 0 ? formatVariantOptions(item.options) : 'Sem opções'}
            </td>
            <td data-label="Estado" className={TABLE_CELL_CLASS}>
              {variantStatusLabel(item.status)}
            </td>
            {canWrite && (
              <td data-label="Ações" className={TABLE_ACTIONS_CELL_CLASS}>
                {canEditVariant(item) && (
                  <button
                    type="button"
                    className={TABLE_ACTION_BUTTON_CLASS}
                    aria-label={`Editar ${item.sku}`}
                    onClick={() => onEdit(item)}
                  >
                    Editar
                  </button>
                )}
                {canArchiveVariant(item) && (
                  <button
                    type="button"
                    className={TABLE_ACTION_BUTTON_CLASS}
                    aria-label={`Arquivar ${item.sku}`}
                    onClick={() => onArchive(item)}
                  >
                    Arquivar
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
