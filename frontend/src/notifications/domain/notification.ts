// Avisos de pedido (data-model.md da etapa 21). Sem React, Redux nem HTTP.
import type { CatalogErrorKind } from '../../catalog/domain/category'

export const EVENT_TYPES = [
  'inventory.low_stock',
  'procurement.receipt_recorded',
  'sales.order_placed',
  'sales.order_cancelled',
] as const
export const RESOURCE_TYPES = ['variant', 'material', 'purchase_receipt', 'order'] as const

export type NotificationEventType = (typeof EVENT_TYPES)[number]
export type NotificationResourceType = (typeof RESOURCE_TYPES)[number]

/** Aviso do contrato; o título em inglês do servidor não é usado. */
export interface Notification {
  readonly id: string
  readonly eventType: NotificationEventType
  readonly resourceType: NotificationResourceType
  readonly resourceId: string
  readonly body: string
  readonly createdAt: string
  readonly readAt: string | null
}

export type OrderNoticeType = 'sales.order_placed' | 'sales.order_cancelled'

export interface OrderNotice {
  readonly id: string
  readonly type: OrderNoticeType
  readonly orderId: string
  readonly orderNumber: number | null
  readonly createdAt: string
  readonly readAt: string | null
}

export interface NotificationError {
  readonly kind: CatalogErrorKind
  readonly retryAfterSeconds?: number
  /** Instante (ms) até o qual um `429` impede novas leituras. */
  readonly retryUntil?: number
}

export const NOTICE_LIST_LIMIT = 20
export const UNREAD_LIMIT = 100

const TITLES: Record<OrderNoticeType, string> = {
  'sales.order_placed': 'Pedido novo',
  'sales.order_cancelled': 'Pedido cancelado',
}

export const noticeTitle = (type: OrderNoticeType) => TITLES[type]

/** O texto do servidor traz só o número do pedido (ADR-035). */
export function orderNumberFrom(body: string): number | null {
  const match = /#(\d+)/.exec(body)
  return match ? Number(match[1]) : null
}

const isOrderType = (type: NotificationEventType): type is OrderNoticeType =>
  Object.hasOwn(TITLES, type)

/** Só os avisos de pedido; os demais tipos ficam para outra etapa. */
export function toOrderNotices(items: readonly Notification[]): OrderNotice[] {
  return items.flatMap((item) =>
    isOrderType(item.eventType) && item.resourceType === 'order'
      ? [
          {
            id: item.id,
            type: item.eventType,
            orderId: item.resourceId,
            orderNumber: orderNumberFrom(item.body),
            createdAt: item.createdAt,
            readAt: item.readAt,
          },
        ]
      : [],
  )
}

/** A leitura tem limite: com a página cheia, a contagem é só um piso. */
export function unreadBadge(count: number, pageFull: boolean): string {
  if (count === 0) return ''
  return count > 99 || (pageFull && count >= 99) ? '99+' : String(count)
}
