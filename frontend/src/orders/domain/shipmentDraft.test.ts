import { describe, expect, it } from 'vitest'
import { STORE_TIME_ZONE } from '../../shared/domain/storeTime'
import {
  toEventRequest,
  toShipRequest,
  validateEventDraft,
  validateShipDraft,
  type EventDraft,
  type ShipDraft,
} from './shipmentDraft'

// 2026-12-29T12:00:00 na loja = 15:00 UTC.
const NOW = Date.UTC(2026, 11, 29, 15, 0, 0)
const CONFIRMED = '2026-12-29T13:00:30.700Z' // 10:00:30 na loja
const LAST = '2026-12-29T14:00:00Z' // 11:00 na loja

const ship: ShipDraft = { carrier: '', trackingCode: '', shippedAt: '2026-12-29T11:00:00' }
const event: EventDraft = {
  kind: 'in_transit',
  occurredAt: '2026-12-29T11:30:00',
  description: '',
  carrier: '',
  trackingCode: '',
}
const shipContext = { now: NOW, confirmedAt: CONFIRMED }
const eventContext = { now: NOW, lastOccurredAt: LAST }

describe('rascunho de expedição', () => {
  it('aceita campos opcionais vazios', () => {
    expect(validateShipDraft(ship, shipContext)).toEqual({})
    expect(validateShipDraft({ ...ship, shippedAt: '' }, shipContext)).toEqual({})
  })

  it('limita transportadora e código a 100', () => {
    const long = 'a'.repeat(101)
    expect(validateShipDraft({ ...ship, carrier: long, trackingCode: long }, shipContext)).toEqual({
      carrier: 'too_long',
      trackingCode: 'too_long',
    })
  })

  it.each([
    ['ontem', 'invalid'],
    ['2026-12-29T12:00:01', 'future'],
    ['2026-12-29T10:00:29', 'before_confirmation'],
  ])('instante %s → %s', (shippedAt, error) => {
    expect(validateShipDraft({ ...ship, shippedAt }, shipContext)).toEqual({ shippedAt: error })
  })

  it('aceita o segundo da confirmação e o instante atual', () => {
    for (const shippedAt of ['2026-12-29T10:00:30', '2026-12-29T12:00:00']) {
      expect(validateShipDraft({ ...ship, shippedAt }, shipContext)).toEqual({})
    }
  })

  it('apara, converte vazio em null e o instante em segundos', () => {
    expect(
      toShipRequest({ ...ship, carrier: ' Correios ', trackingCode: '  ' }, STORE_TIME_ZONE),
    ).toEqual({
      carrier: 'Correios',
      tracking_code: null,
      shipped_at: Date.UTC(2026, 11, 29, 14) / 1000,
    })
    expect(toShipRequest({ ...ship, shippedAt: '' }, STORE_TIME_ZONE).shipped_at).toBeNull()
  })
})

describe('rascunho de evento', () => {
  it('exige tipo e instante', () => {
    expect(validateEventDraft({ ...event, kind: '', occurredAt: '' }, eventContext)).toEqual({
      kind: 'required',
      occurredAt: 'required',
    })
  })

  it.each([
    ['ontem', 'invalid'],
    ['2026-12-29T12:00:01', 'future'],
    ['2026-12-29T10:59:59', 'before_previous'],
  ])('instante %s → %s', (occurredAt, error) => {
    expect(validateEventDraft({ ...event, occurredAt }, eventContext)).toEqual({
      occurredAt: error,
    })
  })

  it('limita descrição, transportadora e código', () => {
    const draft = {
      ...event,
      description: 'a'.repeat(501),
      carrier: 'a'.repeat(101),
      trackingCode: 'a'.repeat(101),
      kind: 'info_corrected' as const,
    }
    expect(validateEventDraft(draft, eventContext)).toEqual({
      description: 'too_long',
      carrier: 'too_long',
      trackingCode: 'too_long',
    })
  })

  it('correção exige transportadora ou código', () => {
    const draft = { ...event, kind: 'info_corrected' as const, carrier: ' ' }
    expect(validateEventDraft(draft, eventContext)).toEqual({ carrier: 'correction_required' })
    expect(validateEventDraft({ ...draft, trackingCode: 'X' }, eventContext)).toEqual({})
  })

  it('só a correção envia transportadora e código', () => {
    const occurred_at = Date.UTC(2026, 11, 29, 14, 30) / 1000
    expect(
      toEventRequest({ ...event, description: ' ok ', carrier: 'X' }, STORE_TIME_ZONE),
    ).toEqual({ kind: 'in_transit', occurred_at, description: 'ok' })
    expect(
      toEventRequest({ ...event, kind: 'info_corrected', carrier: 'X' }, STORE_TIME_ZONE),
    ).toEqual({
      kind: 'info_corrected',
      occurred_at,
      description: null,
      carrier: 'X',
      tracking_code: null,
    })
  })
})
