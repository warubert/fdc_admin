import { describe, expect, it } from 'vitest'
import { notification } from '../application/testing/fakeNotificationsGateway'
import { noticeTitle, orderNumberFrom, toOrderNotices, unreadBadge } from './notification'

describe('avisos de pedido', () => {
  it('mantém só os avisos de pedido', () => {
    const notices = toOrderNotices([
      notification({ id: 'a' }),
      notification({ id: 'b', eventType: 'sales.order_cancelled', body: 'sem número' }),
      notification({ id: 'c', eventType: 'inventory.low_stock', resourceType: 'variant' }),
      notification({ id: 'd', resourceType: 'material' }),
    ])
    expect(notices).toEqual([
      {
        id: 'a',
        type: 'sales.order_placed',
        orderId: notification().resourceId,
        orderNumber: 2,
        createdAt: notification().createdAt,
        readAt: null,
      },
      expect.objectContaining({ id: 'b', type: 'sales.order_cancelled', orderNumber: null }),
    ])
  })

  it('extrai o número do texto', () => {
    expect(orderNumberFrom('Order #12 was cancelled.')).toBe(12)
    expect(orderNumberFrom('Order was placed.')).toBeNull()
  })

  it('título em português', () => {
    expect(noticeTitle('sales.order_placed')).toBe('Pedido novo')
    expect(noticeTitle('sales.order_cancelled')).toBe('Pedido cancelado')
  })

  it.each([
    [0, false, ''],
    [3, false, '3'],
    [99, false, '99'],
    [100, true, '99+'],
    [99, true, '99+'],
    [2, true, '2'],
  ])('contador %i (página cheia: %s) → "%s"', (count, pageFull, badge) => {
    expect(unreadBadge(count, pageFull)).toBe(badge)
  })
})
