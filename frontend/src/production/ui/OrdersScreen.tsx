'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useId, useState } from 'react'
import { parsePageParam } from '../../catalog/domain/listPagination'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import {
  fieldClass,
  fieldErrorClass,
  inputClass,
  labelClass,
  pageTitleClass,
  textLinkClass,
} from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadOrders } from '../application/orderThunks'
import { isCivilDate, validateDueFilter } from '../domain/orderDraft'
import { orderStatusLabel } from '../domain/productionFormat'
import { ORDER_STATUSES, type OrderStatus } from '../domain/productionOrder'
import { selectCanReadProduction, selectGeneralOrders } from '../state/productionSelectors'
import { OrdersList } from './OrdersList'
import { ordersHref, PRODUCTION_REPORT_PATH } from './productionRoute'
import { PRODUCTION_NOTE_CLASS } from './productionStyles'

const asStatus = (raw: string | null): OrderStatus | null =>
  (ORDER_STATUSES as readonly string[]).includes(raw ?? '') ? (raw as OrderStatus) : null
const asDate = (raw: string | null): string => (raw !== null && isCivilDate(raw) ? raw : '')

/** Lista geral de ordens (`/producao`; contracts/ui-production.md). Sem SKU. */
export function OrdersScreen() {
  const canRead = useAppSelector(selectCanReadProduction)
  if (!canRead) return <AccessDenied />
  return <OrdersContent />
}

function OrdersContent() {
  const dispatch = useAppDispatch()
  const router = useRouter()
  const search = useSearchParams()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const entry = useAppSelector(selectGeneralOrders)
  const { page, normalized } = parsePageParam(search.get('pagina'))
  const status = asStatus(search.get('estado'))
  const dueFrom = asDate(search.get('prazoDe'))
  const dueTo = asDate(search.get('prazoAte'))
  const inverted = validateDueFilter(dueFrom, dueTo) === 'inverted'
  const [reloads, setReloads] = useState(0)
  const statusId = useId()
  const fromId = useId()
  const toId = useId()

  useEffect(() => {
    if (normalized) {
      router.replace(ordersHref({ status, dueFrom: dueFrom || null, dueTo: dueTo || null }))
    }
  }, [normalized, router, status, dueFrom, dueTo])

  useEffect(() => {
    if (switching || inverted) return
    void dispatch(
      loadOrders({
        variantId: null,
        page,
        filters: { status, dueFrom: dueFrom || null, dueTo: dueTo || null },
      }),
    )
  }, [switching, inverted, dispatch, page, status, dueFrom, dueTo, reloads])

  const go = (next: {
    status?: OrderStatus | null
    dueFrom?: string
    dueTo?: string
    page?: number
  }) =>
    router.push(
      ordersHref({
        status: 'status' in next ? next.status : status,
        dueFrom: ('dueFrom' in next ? next.dueFrom : dueFrom) || null,
        dueTo: ('dueTo' in next ? next.dueTo : dueTo) || null,
        page: next.page ?? 1,
      }),
    )

  return (
    <section className="flex flex-col gap-4">
      <header className="flex flex-col gap-2">
        <h1 className={pageTitleClass}>Ordens de produção</h1>
        <p className={PRODUCTION_NOTE_CLASS}>
          Para criar uma ordem, abra a variante pela página do produto.
        </p>
        <p>
          <Link href={PRODUCTION_REPORT_PATH} className={textLinkClass}>
            Relatório de produção
          </Link>
        </p>
      </header>
      <form className="flex flex-wrap items-end gap-3" aria-label="Filtros das ordens" noValidate>
        <div className={fieldClass}>
          <label htmlFor={statusId} className={labelClass}>
            Estado
          </label>
          <select
            id={statusId}
            className={inputClass}
            value={status ?? ''}
            onChange={(event) => go({ status: asStatus(event.target.value) })}
          >
            <option value="">Todos</option>
            {ORDER_STATUSES.map((item) => (
              <option key={item} value={item}>
                {orderStatusLabel(item)}
              </option>
            ))}
          </select>
        </div>
        <div className={fieldClass}>
          <label htmlFor={fromId} className={labelClass}>
            Prazo de
          </label>
          <input
            id={fromId}
            type="date"
            className={inputClass}
            value={dueFrom}
            aria-invalid={inverted ? true : undefined}
            onChange={(event) => go({ dueFrom: event.target.value })}
          />
        </div>
        <div className={fieldClass}>
          <label htmlFor={toId} className={labelClass}>
            Prazo até
          </label>
          <input
            id={toId}
            type="date"
            className={inputClass}
            value={dueTo}
            aria-invalid={inverted ? true : undefined}
            onChange={(event) => go({ dueTo: event.target.value })}
          />
        </div>
      </form>
      {inverted ? (
        <p className={fieldErrorClass} role="alert">
          A data inicial deve ser anterior à final
        </p>
      ) : (
        <OrdersList
          entry={entry}
          page={page}
          onNavigate={(next) => go({ page: next })}
          onRetry={() => setReloads((count) => count + 1)}
        />
      )}
    </section>
  )
}
