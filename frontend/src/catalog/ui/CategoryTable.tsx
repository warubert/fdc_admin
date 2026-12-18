import type { Category } from '../domain/category'
import type { ParentLabel } from '../domain/categoryHierarchy'
import {
  TABLE_ACTION_BUTTON_CLASS as ACTION_BUTTON_CLASS,
  TABLE_ACTIONS_CELL_CLASS,
  TABLE_CELL_CLASS as CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS as HEADER_CLASS,
  TABLE_MONO_CELL_CLASS,
  TABLE_ROW_CLASS,
} from './catalogStyles'

export interface CategoryTableProps {
  items: readonly Category[]
  parentLabels: Readonly<Record<string, ParentLabel>>
  canWrite: boolean
  onEdit?: (category: Category) => void
  onDelete?: (category: Category) => void
}

function ParentCell({ label }: { label: ParentLabel | undefined }) {
  if (!label || label.kind === 'unknown') return <>Categoria não identificada</>
  if (label.kind === 'named') return <>{label.name}</>
  return (
    <>
      <span aria-hidden="true">—</span>
      <span className="sr-only">Sem categoria pai</span>
    </>
  )
}

/** Lista de categorias; nomes e slugs são sempre texto. */
export function CategoryTable({
  items,
  parentLabels,
  canWrite,
  onEdit,
  onDelete,
}: CategoryTableProps) {
  return (
    <table className={TABLE_CLASS}>
      <thead className={TABLE_HEAD_CLASS}>
        <tr>
          <th scope="col" className={HEADER_CLASS}>
            Nome
          </th>
          <th scope="col" className={HEADER_CLASS}>
            Slug
          </th>
          <th scope="col" className={HEADER_CLASS}>
            Categoria pai
          </th>
          {canWrite && (
            <th scope="col" className={HEADER_CLASS}>
              Ações
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className={TABLE_ROW_CLASS}>
            <td data-label="Nome" className={CELL_CLASS}>
              {item.name}
            </td>
            <td data-label="Slug" className={TABLE_MONO_CELL_CLASS}>
              {item.slug}
            </td>
            <td data-label="Categoria pai" className={CELL_CLASS}>
              <ParentCell label={parentLabels[item.id]} />
            </td>
            {canWrite && (
              <td data-label="Ações" className={TABLE_ACTIONS_CELL_CLASS}>
                <button
                  type="button"
                  className={ACTION_BUTTON_CLASS}
                  aria-label={`Editar ${item.name}`}
                  data-category-action={`edit-${item.id}`}
                  onClick={() => onEdit?.(item)}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className={ACTION_BUTTON_CLASS}
                  aria-label={`Excluir ${item.name}`}
                  data-category-action={`delete-${item.id}`}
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
