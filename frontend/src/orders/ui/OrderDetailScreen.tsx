'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { selectIsSwitchingTenant, selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { useRateLimitCountdown } from '../../identity/ui/useRateLimitCountdown'
import { buttonClass, eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadOrder } from '../application/orderThunks'
import type { OrderDetail } from '../domain/order'
import {
  canOfferCancel,
  canOfferConfirm,
  canOfferEvent,
  canOfferShip,
} from '../domain/orderActions'
import { isUuid } from '../domain/orderFilters'
import {
  selectCanManageOrders,
  selectCanReadOrders,
  selectOrderDetail,
} from '../state/ordersSelectors'
import { CancelOrderDialog } from './CancelOrderDialog'
import { ConfirmOrderDialog } from './ConfirmOrderDialog'
import { ORDER_NOTICES, orderErrorMessage } from './orderMessages'
import { ORDERS_PATH } from './orderRoute'
import { OrderSections } from './OrderSections'
import { OrderStatusBadges } from './OrderStatusBadges'
import { ACTIONS_CLASS, CATALOG_MESSAGE_CLASS, CATALOG_STATUS_CLASS } from './orderStyles'
import { ShipmentEventDialog } from './ShipmentEventDialog'
import { ShipOrderDialog } from './ShipOrderDialog'
import { useOrderBlocked } from './useOrderBlocked'

/** Página do pedido (`/pedidos/{id}`): leitura e ações em diálogos. */
export function OrderDetailScreen() {
  const canRead = useAppSelector(selectCanReadOrders)
  // A cada troca de loja a página recomeça: diálogos e intenções da anterior são descartados.
  const contextVersion = useAppSelector(selectTenantContextVersion)
  if (!canRead) return <AccessDenied />
  return <OrderDetailContent key={contextVersion} />
}

type ActionKind = 'confirm' | 'cancel' | 'ship' | 'event'

const ACTIONS: readonly {
  kind: ActionKind
  label: string
  offered: (order: OrderDetail) => boolean
}[] = [
  { kind: 'confirm', label: 'Confirmar pedido', offered: canOfferConfirm },
  { kind: 'cancel', label: 'Cancelar pedido', offered: canOfferCancel },
  { kind: 'ship', label: 'Expedir pedido', offered: canOfferShip },
  { kind: 'event', label: 'Acrescentar evento', offered: canOfferEvent },
]

function OrderDetailContent() {
  const params = useParams<{ pedidoId?: string | string[] }>()
  const orderId = typeof params.pedidoId === 'string' ? params.pedidoId : ''
  const validId = isUuid(orderId)
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const canManage = useAppSelector(selectCanManageOrders)
  const detail = useAppSelector((state) => selectOrderDetail(state, orderId))
  const blocked = useOrderBlocked()
  const readWaiting = useRateLimitCountdown(detail?.error?.retryUntil ?? null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [dialog, setDialog] = useState<ActionKind | null>(null)
  const [notice, setNotice] = useState<string | 'uncertain' | null>(null)

  const reload = useCallback(() => {
    void dispatch(loadOrder({ orderId }))
  }, [dispatch, orderId])

  useEffect(() => {
    if (validId && !switching) reload()
  }, [validId, switching, reload])

  const order = detail?.data ?? null
  const failed = detail?.status === 'failed'
  const notFound = !validId || (failed && detail.error?.kind === 'not_found')

  const close = () => setDialog(null)
  const done = (message: string) => () => {
    setDialog(null)
    setNotice(message)
  }
  const uncertain = () => {
    setDialog(null)
    setNotice('uncertain')
  }
  const focusTitle = () => titleRef.current

  let body: ReactNode
  if (notFound) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p>Pedido não encontrado.</p>
      </div>
    )
  } else {
    const loadError = failed && (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{orderErrorMessage(detail.error ?? { kind: 'unexpected' }, 'read')}</p>
        <button type="button" className={buttonClass()} disabled={readWaiting > 0} onClick={reload}>
          Tentar de novo
        </button>
      </div>
    )
    const offered =
      order && canManage ? ACTIONS.filter((action) => action.offered(order)) : ([] as const)
    body = order ? (
      <>
        <header className="mt-4 flex flex-col gap-3 border-b border-line pb-6">
          <p className={eyebrowClass}>VENDAS</p>
          <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
            Pedido nº {order.number}
          </h1>
          <OrderStatusBadges
            status={order.status}
            paymentStatus={order.paymentStatus}
            fulfillmentStatus={order.fulfillmentStatus}
          />
          {offered.length > 0 && (
            <div className={ACTIONS_CLASS}>
              {offered.map(({ kind, label }) => (
                <button
                  key={kind}
                  type="button"
                  className={buttonClass({
                    variant: kind === 'cancel' ? 'danger' : 'primary',
                  })}
                  disabled={blocked || switching}
                  onClick={() => {
                    setNotice(null)
                    setDialog(kind)
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </header>
        {notice === 'uncertain' ? (
          <p className={CATALOG_MESSAGE_CLASS} role="alert">
            {failed ? ORDER_NOTICES.uncertain : ORDER_NOTICES.uncertainUpdated}
          </p>
        ) : (
          <p className={CATALOG_STATUS_CLASS} role="status" aria-live="polite">
            {notice ?? ''}
          </p>
        )}
        {loadError}
        <OrderSections order={order} />
        {dialog === 'confirm' && (
          <ConfirmOrderDialog
            order={order}
            onClose={close}
            onDone={done(ORDER_NOTICES.confirmed)}
            onUncertain={uncertain}
            returnFocusFallback={focusTitle}
          />
        )}
        {dialog === 'cancel' && (
          <CancelOrderDialog
            order={order}
            onClose={close}
            onDone={done(ORDER_NOTICES.cancelled)}
            onUncertain={uncertain}
            returnFocusFallback={focusTitle}
          />
        )}
        {dialog === 'ship' && (
          <ShipOrderDialog
            order={order}
            onClose={close}
            onDone={done(ORDER_NOTICES.shipped)}
            returnFocusFallback={focusTitle}
          />
        )}
        {dialog === 'event' && (
          <ShipmentEventDialog
            order={order}
            onClose={close}
            onDone={done(ORDER_NOTICES.event)}
            returnFocusFallback={focusTitle}
          />
        )}
      </>
    ) : (
      loadError || (
        <p className={CATALOG_MESSAGE_CLASS} role="status">
          Carregando pedido…
        </p>
      )
    )
  }

  return (
    <section>
      <Link href={ORDERS_PATH} className={textLinkClass}>
        Voltar aos pedidos
      </Link>
      {body}
    </section>
  )
}
