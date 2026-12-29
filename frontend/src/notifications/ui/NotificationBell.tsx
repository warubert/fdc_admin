'use client'

import { Bell } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { selectIsSwitchingTenant, selectTenantContextVersion } from '../../identity/state/selectors'
import { useConfirmDiscard, useHasUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { useRateLimitCountdown } from '../../identity/ui/useRateLimitCountdown'
import { selectCanReadOrders } from '../../orders/state/ordersSelectors'
import { orderPath } from '../../orders/ui/orderRoute'
import { formatStoreDateTime } from '../../shared/domain/storeTime'
import { buttonClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import {
  loadOrderNotices,
  loadUnreadOrderNotices,
  markNoticeRead,
} from '../application/notificationThunks'
import { noticeTitle, type OrderNotice } from '../domain/notification'
import {
  selectCanReadNotifications,
  selectNoticeList,
  selectNoticeRetryUntil,
  selectUnreadBadge,
} from '../state/notificationsSelectors'

const PANEL_CLASS =
  'fixed inset-x-4 top-16 z-40 max-h-[70dvh] overflow-y-auto rounded-[10px] border border-line bg-white p-3 text-sm shadow-lg sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-80'
const ITEM_CLASS = 'block w-full cursor-pointer rounded-md px-2 py-2 text-left hover:bg-brand-soft'
const TITLE = 'Avisos de pedidos'

/** Sino do cabeçalho: avisos de pedido da loja ativa, sem atualização periódica. */
export function NotificationBell() {
  const canRead = useAppSelector(selectCanReadNotifications)
  // A cada troca de loja o sino recomeça fechado.
  const contextVersion = useAppSelector(selectTenantContextVersion)
  if (!canRead) return null
  return <Bellbox key={contextVersion} />
}

function Bellbox() {
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const canReadOrders = useAppSelector(selectCanReadOrders)
  const badge = useAppSelector(selectUnreadBadge)
  const list = useAppSelector(selectNoticeList)
  const retryUntil = useAppSelector(selectNoticeRetryUntil)
  const waiting = useRateLimitCountdown(retryUntil) > 0
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const router = useRouter()
  const hasUnsavedChanges = useHasUnsavedChanges()
  const confirmDiscard = useConfirmDiscard()

  useEffect(() => {
    if (!switching) void dispatch(loadUnreadOrderNotices())
  }, [dispatch, switching])

  function toggle() {
    if (!open && !waiting) {
      void dispatch(loadOrderNotices())
      void dispatch(loadUnreadOrderNotices())
    }
    setOpen(!open)
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !open) return
    setOpen(false)
    buttonRef.current?.focus()
  }

  function read(notice: OrderNotice) {
    if (notice.readAt === null) void dispatch(markNoticeRead({ noticeId: notice.id }))
  }

  // Sair da página com um formulário sujo pede a confirmação antes de navegar.
  const follow = (notice: OrderNotice) => (event: { preventDefault: () => void }) => {
    if (hasUnsavedChanges()) {
      event.preventDefault()
      void confirmDiscard().then((discard) => {
        if (!discard) return
        read(notice)
        setOpen(false)
        router.push(orderPath(notice.orderId))
      })
      return
    }
    read(notice)
    setOpen(false)
  }

  const content = (notice: OrderNotice) => (
    <>
      <span className="font-bold">{noticeTitle(notice.type)}</span>
      {notice.orderNumber !== null && <span> nº {notice.orderNumber}</span>}
      <span className="block text-xs text-muted">{formatStoreDateTime(notice.createdAt)}</span>
      {notice.readAt === null && <span className="text-xs font-bold text-brand-ink">Não lido</span>}
    </>
  )

  let body: ReactNode
  // Depois de um `429` a lista pode nem ter sido pedida: mostra a falha, não a carga.
  if (list.status === 'failed' || (list.status === 'idle' && retryUntil !== null)) {
    body = (
      <div className="flex flex-col items-start gap-2">
        <p role="alert">Não foi possível carregar os avisos.</p>
        <button
          type="button"
          className={buttonClass({ size: 'sm' })}
          disabled={waiting}
          onClick={() => void dispatch(loadOrderNotices())}
        >
          Tentar de novo
        </button>
      </div>
    )
  } else if (list.items.length > 0) {
    body = (
      <ul className="flex flex-col gap-1">
        {list.items.map((notice) => (
          <li key={notice.id}>
            {canReadOrders ? (
              <Link
                href={orderPath(notice.orderId)}
                className={ITEM_CLASS}
                onNavigate={follow(notice)}
              >
                {content(notice)}
              </Link>
            ) : (
              <button type="button" className={ITEM_CLASS} onClick={() => read(notice)}>
                {content(notice)}
              </button>
            )}
          </li>
        ))}
      </ul>
    )
  } else if (list.status === 'ready') {
    body = <p>Nenhum aviso de pedido.</p>
  } else {
    body = <p role="status">Carregando avisos…</p>
  }

  return (
    <div className="relative" onKeyDown={handleKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        className={buttonClass({ size: 'sm' })}
        aria-label={TITLE}
        aria-expanded={open}
        onClick={toggle}
      >
        <Bell size={18} aria-hidden="true" />
        {badge && (
          <span aria-hidden="true" className="rounded-full bg-danger px-1.5 text-[11px] text-white">
            {badge}
          </span>
        )}
      </button>
      <span className="sr-only" aria-live="polite">
        {badge ? `${badge} avisos não lidos` : ''}
      </span>
      {open && (
        <div className={PANEL_CLASS} role="region" aria-label={TITLE}>
          {body}
        </div>
      )}
    </div>
  )
}
