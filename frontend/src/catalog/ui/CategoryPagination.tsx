import { ChevronLeft, ChevronRight } from 'lucide-react'
import { hasNextPage } from '../domain/categoryPagination'

export interface CategoryPaginationProps {
  page: number
  /** Itens da página atual; a API não informa total. */
  itemCount: number
  loading: boolean
  onNavigate: (page: number) => void
}

export function CategoryPagination({
  page,
  itemCount,
  loading,
  onNavigate,
}: CategoryPaginationProps) {
  return (
    <nav className="pagination" aria-label="Paginação das categorias">
      <button
        type="button"
        className="button"
        disabled={loading || page <= 1}
        onClick={() => onNavigate(page - 1)}
      >
        <ChevronLeft size={16} aria-hidden="true" />
        Página anterior
      </button>
      <span className="pagination-current">Página {page}</span>
      <button
        type="button"
        className="button"
        disabled={loading || !hasNextPage(itemCount)}
        onClick={() => onNavigate(page + 1)}
      >
        Próxima página
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  )
}
