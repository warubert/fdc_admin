import { describe, expect, it } from 'vitest'
import type { OrderDetail, Shipment } from './order'
import {
  canOfferCancel,
  canOfferConfirm,
  canOfferEvent,
  canOfferShip,
  MAX_SHIPMENT_EVENTS,
} from './orderActions'
import { orderDetail, shipment } from '../application/testing/fakeOrdersGateway'

const order = (
  status: OrderDetail['status'],
  fulfillmentStatus: OrderDetail['fulfillmentStatus'] = 'unfulfilled',
  current: Shipment | null = null,
) => orderDetail({ status, fulfillmentStatus, shipment: current })

const events = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ ...shipment().events[0], position: index + 1 }))

describe('o que a tela oferece', () => {
  it.each([
    ['awaiting_payment', true],
    ['confirmed', false],
    ['cancelled', false],
    ['expired', false],
  ] as const)('confirmar com %s → %s', (status, expected) => {
    expect(canOfferConfirm(order(status))).toBe(expected)
  })

  it('cancelar: aguardando, ou confirmado sem expedição', () => {
    expect(canOfferCancel(order('awaiting_payment'))).toBe(true)
    expect(canOfferCancel(order('confirmed'))).toBe(true)
    expect(canOfferCancel(order('confirmed', 'shipped', shipment()))).toBe(false)
    expect(canOfferCancel(order('confirmed', 'shipped'))).toBe(false)
    expect(canOfferCancel(order('confirmed', 'unfulfilled', shipment()))).toBe(false)
    expect(canOfferCancel(order('cancelled'))).toBe(false)
    expect(canOfferCancel(order('expired'))).toBe(false)
  })

  it('expedir: confirmado sem expedição', () => {
    expect(canOfferShip(order('confirmed'))).toBe(true)
    expect(canOfferShip(order('confirmed', 'shipped', shipment()))).toBe(false)
    expect(canOfferShip(order('awaiting_payment'))).toBe(false)
    expect(canOfferShip(order('cancelled'))).toBe(false)
    expect(canOfferShip(order('expired'))).toBe(false)
  })

  it.each([
    ['shipped', true],
    ['in_transit', true],
    ['out_for_delivery', true],
    ['delivery_failed', true],
    ['delivered', false],
    ['returned', false],
  ] as const)('evento com expedição %s → %s', (status, expected) => {
    expect(canOfferEvent(order('confirmed', 'shipped', shipment({ status })))).toBe(expected)
  })

  it('evento: exige expedição e menos de 200 eventos', () => {
    expect(MAX_SHIPMENT_EVENTS).toBe(200)
    expect(canOfferEvent(order('confirmed'))).toBe(false)
    const full = shipment({ events: events(200) })
    const almost = shipment({ events: events(199) })
    expect(canOfferEvent(order('confirmed', 'shipped', full))).toBe(false)
    expect(canOfferEvent(order('confirmed', 'shipped', almost))).toBe(true)
  })
})
