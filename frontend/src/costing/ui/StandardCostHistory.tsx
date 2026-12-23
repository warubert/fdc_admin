'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import {
  PAGINATION_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import { formatDateText } from '../../shared/domain/dateText'
import { formatMoney } from '../../shared/domain/decimalDisplay'
import { buttonClass } from '../../shared/ui/styles'
import type { StandardCostSummary } from '../domain/variantCost'
import type { Loadable, LoadedPage } from '../state/loadable'
import { costingErrorMessage } from './costingMessages'
import { standardCostHref } from './costingRoute'
import { COSTING_LINK_CLASS, COSTING_MESSAGE_CLASS, COSTING_NUMBER_CLASS } from './costingStyles'

export interface StandardCostHistoryProps {
  productId: string
  variantId: string
  page: number
  entry: Loadable<LoadedPage<StandardCostSummary>>
  onNavigate: (page: number) => void
  onRetry: () => void
}

/** Histórico de custos padrão, mais recentes primeiro; a página vem de `?pagina=N`. */
export function StandardCostHistory({
  productId,
  variantId,
  page,
  entry,
  onNavigate,
  onRetry,
}: StandardCostHistoryProps) {
  const loaded = entry.value && entry.value.page === page ? entry.value : null
  if (!loaded && entry.status === 'failed' && entry.error) {
    return (
      <div className={COSTING_MESSAGE_CLASS}>
        <p role="alert">{costingErrorMessage('query', entry.error).text}</p>
        <button
          type="button"
          className={buttonClass()}
          aria-label="Tentar de novo: histórico"
          onClick={onRetry}
        >
          Tentar de novo
        </button>
      </div>
    )
  }
  if (!loaded) return <p className={COSTING_MESSAGE_CLASS}>Carregando histórico…</p>
  if (loaded.items.length === 0 && page === 1) {
    return <p className={COSTING_MESSAGE_CLASS}>Nenhum custo padrão fixado.</p>
  }
  if (loaded.items.length === 0) {
    return (
      <div className={COSTING_MESSAGE_CLASS}>
        <p>Não há mais custos padrão.</p>
        <button type="button" className={COSTING_LINK_CLASS} onClick={() => onNavigate(1)}>
          Ir para os mais recentes
        </button>
      </div>
    )
  }
  const loading = entry.status === 'loading'
  return (
    <>
      <div className="mt-4">
        <table className={TABLE_CLASS} aria-label="Histórico de custos padrão">
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              {['Fixado em', 'Ficha', 'Data das taxas', 'Total', 'Situação', 'Detalhe'].map(
                (title) => (
                  <th key={title} scope="col" className={TABLE_HEADER_CLASS}>
                    {title}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {loaded.items.map((standard) => {
              const instant = formatOccurredAt(standard.createdAt)
              return (
                <tr key={standard.id} className={TABLE_ROW_CLASS}>
                  <td data-label="Fixado em" className={TABLE_CELL_CLASS}>
                    {instant}
                  </td>
                  <td data-label="Ficha" className={TABLE_CELL_CLASS}>
                    {`Versão ${standard.specificationVersionNumber}`}
                  </td>
                  <td data-label="Data das taxas" className={TABLE_CELL_CLASS}>
                    {formatDateText(standard.referenceDate)}
                  </td>
                  <td data-label="Total" className={`${TABLE_CELL_CLASS} ${COSTING_NUMBER_CLASS}`}>
                    {formatMoney(standard.totalCost)}
                  </td>
                  <td data-label="Situação" className={TABLE_CELL_CLASS}>
                    {standard.isCurrent ? 'Vigente' : 'Substituído'}
                  </td>
                  <td data-label="Detalhe" className={TABLE_CELL_CLASS}>
                    <Link
                      href={standardCostHref(productId, variantId, standard.id)}
                      aria-label={`Ver custo padrão de ${instant}`}
                      className={COSTING_LINK_CLASS}
                    >
                      Ver custo padrão
                    </Link>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <nav className={PAGINATION_CLASS} aria-label="Paginação do histórico de custos padrão">
        <button
          type="button"
          className={buttonClass()}
          disabled={loading || page <= 1}
          onClick={() => onNavigate(page - 1)}
        >
          <ChevronLeft size={16} aria-hidden="true" />
          Mais recentes
        </button>
        <span className="text-sm text-ink-soft">Página {page}</span>
        <button
          type="button"
          className={buttonClass()}
          disabled={loading || !loaded.hasNext}
          onClick={() => onNavigate(page + 1)}
        >
          Anteriores
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </nav>
    </>
  )
}
