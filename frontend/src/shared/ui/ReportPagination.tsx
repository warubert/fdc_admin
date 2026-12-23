import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PAGINATION_CLASS } from '../../catalog/ui/catalogStyles'
import { hasNextReportPage, lastReportPage } from '../domain/reportPagination'
import { buttonClass } from './styles'

export interface ReportPaginationProps {
  page: number
  /** Linhas da página atual. */
  count: number
  total: number
  label: { one: string; many: string }
  onNavigate: (page: number) => void
}

/** "Página X de Y · Z itens", com o total da API. */
export function ReportPagination({ page, count, total, label, onNavigate }: ReportPaginationProps) {
  return (
    <nav className={PAGINATION_CLASS} aria-label="Paginação do relatório">
      <button
        type="button"
        className={buttonClass()}
        disabled={page <= 1}
        onClick={() => onNavigate(page - 1)}
      >
        <ChevronLeft size={16} aria-hidden="true" />
        Anterior
      </button>
      <span className="text-sm text-ink-soft">
        Página {page} de {lastReportPage(total)} · {total} {total === 1 ? label.one : label.many}
      </span>
      <button
        type="button"
        className={buttonClass()}
        disabled={!hasNextReportPage(page, count, total)}
        onClick={() => onNavigate(page + 1)}
      >
        Próxima
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  )
}
