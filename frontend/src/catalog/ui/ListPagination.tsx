import { ChevronLeft, ChevronRight } from 'lucide-react'
import { buttonClass } from '../../shared/ui/styles'
import { hasNextPage } from '../domain/listPagination'
import { PAGINATION_CLASS } from './catalogStyles'

export interface ListPaginationProps {
  /** Rótulo acessível da navegação (ex.: "Paginação dos produtos"). */
  label: string
  page: number
  /** Itens da página atual; a API não informa total. */
  itemCount: number
  pageSize: number
  loading: boolean
  onNavigate: (page: number) => void
}

/** Anterior/próxima com o limite de deslocamento das listagens (FR-005, FR-031). */
export function ListPagination({
  label,
  page,
  itemCount,
  pageSize,
  loading,
  onNavigate,
}: ListPaginationProps) {
  return (
    <nav className={PAGINATION_CLASS} aria-label={label}>
      <button
        type="button"
        className={buttonClass()}
        disabled={loading || page <= 1}
        onClick={() => onNavigate(page - 1)}
      >
        <ChevronLeft size={16} aria-hidden="true" />
        Página anterior
      </button>
      <span className="text-sm text-ink-soft">Página {page}</span>
      <button
        type="button"
        className={buttonClass()}
        disabled={loading || !hasNextPage(itemCount, page, pageSize)}
        onClick={() => onNavigate(page + 1)}
      >
        Próxima página
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  )
}
