'use client'

import { buttonClass } from '../../shared/ui/styles'
import { ListPagination } from '../../catalog/ui/ListPagination'
import { ORDERS_PAGE_SIZE } from '../domain/productionPagination'
import type { OrdersPage } from '../state/productionOrdersSlice'
import type { Loadable } from '../state/loadable'
import { productionMessage } from './productionMessages'
import type { VariantRef } from './productionRoute'
import { PRODUCTION_MESSAGE_CLASS } from './productionStyles'
import { OrderTable } from './OrderTable'

export interface OrdersListProps {
  entry: Loadable<OrdersPage>
  page: number
  variant?: VariantRef | null
  onNavigate: (page: number) => void
  onRetry: () => void
}

/** Tabela de ordens com carregamento, falha, vazio e paginação (compartilhada pelas listas). */
export function OrdersList({ entry, page, variant = null, onNavigate, onRetry }: OrdersListProps) {
  const mine = entry.value?.page === page ? entry.value : null
  const loading = entry.status === 'idle' || entry.status === 'loading'
  if (entry.status === 'failed' && !mine) {
    return (
      <div className={PRODUCTION_MESSAGE_CLASS}>
        <p role="alert">{productionMessage(entry.error ?? { kind: 'unexpected' }, 'query').text}</p>
        <button type="button" className={buttonClass()} onClick={onRetry}>
          Tentar de novo
        </button>
      </div>
    )
  }
  if (!mine) {
    return (
      <p className={PRODUCTION_MESSAGE_CLASS} aria-busy={loading ? true : undefined}>
        Carregando ordens…
      </p>
    )
  }
  if (mine.items.length === 0) {
    return page > 1 ? (
      <div className={PRODUCTION_MESSAGE_CLASS}>
        <p>Não há mais ordens.</p>
        <button type="button" className={buttonClass()} onClick={() => onNavigate(1)}>
          Ir para a primeira página
        </button>
      </div>
    ) : (
      <p className={PRODUCTION_MESSAGE_CLASS}>Nenhuma ordem encontrada.</p>
    )
  }
  return (
    <>
      {entry.status === 'failed' && (
        <p role="alert" className={PRODUCTION_MESSAGE_CLASS}>
          {productionMessage(entry.error ?? { kind: 'unexpected' }, 'query').text}
        </p>
      )}
      <div className="mt-4">
        <OrderTable items={mine.items} variant={variant} />
      </div>
      <ListPagination
        label="Paginação das ordens"
        page={page}
        itemCount={mine.items.length}
        pageSize={ORDERS_PAGE_SIZE}
        loading={loading}
        onNavigate={onNavigate}
      />
    </>
  )
}
