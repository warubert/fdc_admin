import type { Category } from '../domain/category'
import type { ParentLabel } from '../domain/categoryHierarchy'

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
    <table className="data-table">
      <thead>
        <tr>
          <th scope="col">Nome</th>
          <th scope="col">Slug</th>
          <th scope="col">Categoria pai</th>
          {canWrite && <th scope="col">Ações</th>}
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id}>
            <td data-label="Nome">{item.name}</td>
            <td data-label="Slug" className="data-table-code">
              {item.slug}
            </td>
            <td data-label="Categoria pai">
              <ParentCell label={parentLabels[item.id]} />
            </td>
            {canWrite && (
              <td data-label="Ações" className="data-table-actions">
                <button
                  type="button"
                  className="button button-ghost"
                  aria-label={`Editar ${item.name}`}
                  data-category-action={`edit-${item.id}`}
                  onClick={() => onEdit?.(item)}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="button button-ghost"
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
