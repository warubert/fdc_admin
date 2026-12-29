'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, type ReactNode } from 'react'
import { isBeyondOffsetLimit } from '../../catalog/domain/listPagination'
import { ListPagination } from '../../catalog/ui/ListPagination'
import { selectIsSwitchingTenant, selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { useRateLimitCountdown } from '../../identity/ui/useRateLimitCountdown'
import { buttonClass, eyebrowClass, pageTitleClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadOrders } from '../application/orderThunks'
import {
  hasFilters,
  orderListQueryString,
  ORDERS_PAGE_SIZE,
  parseOrderListParams,
  type OrderFilters,
} from '../domain/orderFilters'
import { selectCanReadOrders, selectOrderList } from '../state/ordersSelectors'
import { OrderFiltersForm } from './OrderFiltersForm'
import { OrderList } from './OrderList'
import { orderErrorMessage } from './orderMessages'
import { ORDERS_PATH } from './orderRoute'
import { CATALOG_MESSAGE_CLASS, MESSAGE_LINK_CLASS } from './orderStyles'

const listHref = (filters: OrderFilters, page: number) => {
  const query = orderListQueryString(filters, page)
  return query ? `${ORDERS_PATH}?${query}` : ORDERS_PATH
}

/** Área "Pedidos" (contracts/ui-routes.md). */
export function OrdersScreen() {
  const canRead = useAppSelector(selectCanReadOrders)
  if (!canRead) return <AccessDenied />
  return <OrdersContent />
}

function OrdersContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  const list = useAppSelector(selectOrderList)
  const { filters, page, normalized } = parseOrderListParams(searchParams)
  const key = orderListQueryString(filters, page)
  // Após a troca de loja a lista recomeça sem filtros, na página 1: o filtro de cliente e a
  // página pertencem à loja anterior.
  const restart = list.firstPageRequired && key !== ''
  const redirect = normalized || restart
  const beyondLimit = isBeyondOffsetLimit(page, ORDERS_PAGE_SIZE)
  const blocked = switching || redirect || beyondLimit

  useEffect(() => {
    if (switching || !redirect) return
    router.replace(restart ? ORDERS_PATH : listHref(filters, page))
    // `filters` e `page` são derivados de `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [switching, redirect, restart, key, router])

  const reload = useCallback(() => {
    const current = parseOrderListParams(new URLSearchParams(key))
    void dispatch(loadOrders({ filters: current.filters, page: current.page }))
  }, [dispatch, key])

  useEffect(() => {
    if (!blocked) reload()
  }, [blocked, reload, contextVersion])

  const waiting = useRateLimitCountdown(list.error?.retryUntil ?? null)
  const current = list.key === key
  const items = current ? list.items : []
  const loading = list.status === 'idle' || list.status === 'loading' || !current
  const failed = list.status === 'failed' && current
  const ready = list.status === 'ready' && current
  const navigate = (target: OrderFilters, targetPage: number) =>
    router.push(listHref(target, targetPage), { scroll: false })

  let body: ReactNode = null
  if (beyondLimit || (ready && items.length === 0 && page > 1)) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p>Não há mais pedidos.</p>
        <Link href={listHref(filters, 1)} className={MESSAGE_LINK_CLASS}>
          Ir para a primeira página
        </Link>
      </div>
    )
  } else if (failed) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{orderErrorMessage(list.error ?? { kind: 'unexpected' }, 'read')}</p>
        <button type="button" className={buttonClass()} disabled={waiting > 0} onClick={reload}>
          Tentar de novo
        </button>
      </div>
    )
  } else if (ready && items.length === 0) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p>
          {hasFilters(filters)
            ? 'Nenhum pedido encontrado com esses filtros.'
            : 'Nenhum pedido ainda.'}
        </p>
      </div>
    )
  } else if (items.length > 0) {
    body = (
      <div className="mt-4 aria-busy:opacity-60" aria-busy={loading || undefined}>
        <OrderList items={items} />
        <ListPagination
          label="Paginação dos pedidos"
          page={page}
          itemCount={list.hasNext ? ORDERS_PAGE_SIZE : 0}
          pageSize={ORDERS_PAGE_SIZE}
          loading={loading}
          onNavigate={(target) => navigate(filters, target)}
        />
      </div>
    )
  }

  return (
    <section>
      <header className="border-b border-line pb-6">
        <p className={eyebrowClass}>VENDAS</p>
        <h1 className={pageTitleClass}>Pedidos</h1>
      </header>
      <OrderFiltersForm
        key={`${contextVersion}:${key}`}
        filters={filters}
        onApply={(next) => navigate(next, 1)}
      />
      {filters.customerId && (
        <p className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <span>Cliente selecionado</span>
          <button
            type="button"
            className={buttonClass({ size: 'sm' })}
            onClick={() => navigate({ ...filters, customerId: null }, 1)}
          >
            Remover filtro de cliente
          </button>
        </p>
      )}
      <p className={CATALOG_MESSAGE_CLASS} role="status" aria-live="polite">
        {!beyondLimit && loading && items.length === 0 && !failed ? 'Carregando pedidos…' : ''}
      </p>
      {body}
    </section>
  )
}
