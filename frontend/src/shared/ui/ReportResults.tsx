import type { ReactNode } from 'react'
import { CATALOG_MESSAGE_CLASS } from '../../catalog/ui/catalogStyles'
import type { ReportPage } from '../domain/reportPagination'
import { ReportPagination, type ReportPaginationProps } from './ReportPagination'
import { buttonClass } from './styles'

export interface ReportResultsProps<T> {
  /** Página da consulta atual; `null` enquanto carrega. */
  data: ReportPage<T> | null
  /** Falha da consulta atual (a `422` vai no formulário e não entra aqui). */
  errorText: string | null
  emptyText: string
  page: number
  label: ReportPaginationProps['label']
  onNavigate: (page: number) => void
  onRetry: () => void
  children: (items: readonly T[]) => ReactNode
}

/** Falha, carregamento, vazio, tabela e paginação de um relatório. */
export function ReportResults<T>({
  data,
  errorText,
  emptyText,
  page,
  label,
  onNavigate,
  onRetry,
  children,
}: ReportResultsProps<T>) {
  if (errorText) {
    return (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{errorText}</p>
        <button type="button" className={buttonClass()} onClick={onRetry}>
          Tentar de novo
        </button>
      </div>
    )
  }
  if (!data) {
    return (
      <p className={CATALOG_MESSAGE_CLASS} role="status" aria-busy="true">
        Carregando relatório…
      </p>
    )
  }
  if (data.total === 0) return <p className={CATALOG_MESSAGE_CLASS}>{emptyText}</p>
  return (
    <>
      {children(data.items)}
      <ReportPagination
        page={page}
        count={data.items.length}
        total={data.total}
        label={label}
        onNavigate={onNavigate}
      />
    </>
  )
}
