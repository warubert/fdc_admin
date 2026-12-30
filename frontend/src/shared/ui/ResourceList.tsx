import Link from 'next/link'
import type { ReactNode } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../catalog/ui/catalogStyles'
import { ListPagination } from '../../catalog/ui/ListPagination'
import { DataTable, type Column } from './DataTable'
import { LoadFailure, Loading, ScreenHeader } from './ScreenStates'
import { buttonClass } from './styles'

export interface ResourceListProps<T> {
  title: string
  eyebrow?: string
  /** Link de criação; ausente sem permissão. */
  create?: { href: string; label: string }
  filters?: ReactNode
  loading: boolean
  error: string | null
  retryDisabled?: boolean
  onRetry: () => void
  emptyText: string
  items: readonly T[]
  columns: readonly Column<T>[]
  rowKey: (item: T) => string
  page: number
  pageSize: number
  onPage: (page: number) => void
}

/** Lista paginada com carregamento, erro e vazio. */
export function ResourceList<T>({
  title,
  eyebrow,
  create,
  filters,
  loading,
  error,
  retryDisabled,
  onRetry,
  emptyText,
  items,
  columns,
  rowKey,
  page,
  pageSize,
  onPage,
}: ResourceListProps<T>) {
  const ready = !loading && !error
  return (
    <section>
      <ScreenHeader title={title} eyebrow={eyebrow}>
        {create && (
          <Link href={create.href} className={buttonClass({ variant: 'primary' })}>
            {create.label}
          </Link>
        )}
      </ScreenHeader>
      {filters}
      {loading && <Loading />}
      {error && <LoadFailure message={error} disabled={retryDisabled} onRetry={onRetry} />}
      {ready && items.length === 0 && (
        <p className={CATALOG_MESSAGE_CLASS}>{page > 1 ? 'Não há mais itens.' : emptyText}</p>
      )}
      {ready && items.length > 0 && (
        <DataTable label={title} columns={columns} rows={items} rowKey={rowKey} />
      )}
      {ready && (page > 1 || items.length === pageSize) && (
        <ListPagination
          label={`Paginação de ${title.toLowerCase()}`}
          page={page}
          itemCount={items.length}
          pageSize={pageSize}
          loading={loading}
          onNavigate={onPage}
        />
      )}
    </section>
  )
}
