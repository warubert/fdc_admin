import { CATEGORY_PAGE_SIZE } from '../domain/categoryPagination'
import { ListPagination } from './ListPagination'

export interface CategoryPaginationProps {
  page: number
  /** Itens da página atual; a API não informa total. */
  itemCount: number
  loading: boolean
  onNavigate: (page: number) => void
}

/** Paginação das categorias: delega ao `ListPagination`, com o limite de deslocamento. */
export function CategoryPagination(props: CategoryPaginationProps) {
  return (
    <ListPagination label="Paginação das categorias" pageSize={CATEGORY_PAGE_SIZE} {...props} />
  )
}
