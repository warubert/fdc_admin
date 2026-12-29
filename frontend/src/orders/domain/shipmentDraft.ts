// Expedição e eventos: validação local e corpo enviado (research R4 a R6).
import { STORE_TIME_ZONE, storeLocalToUnixSeconds } from '../../shared/domain/storeTime'
import type { AppendableEventKind } from './order'

export const CARRIER_MAX_LENGTH = 100
export const DESCRIPTION_MAX_LENGTH = 500

export interface ShipDraft {
  readonly carrier: string
  readonly trackingCode: string
  /** Valor de `datetime-local` na hora da loja. */
  readonly shippedAt: string
}

export interface EventDraft {
  readonly kind: AppendableEventKind | ''
  readonly occurredAt: string
  readonly description: string
  readonly carrier: string
  readonly trackingCode: string
}

export interface ShipDraftErrors {
  carrier?: 'too_long'
  trackingCode?: 'too_long'
  shippedAt?: 'invalid' | 'future' | 'before_confirmation'
}

export interface EventDraftErrors {
  kind?: 'required'
  occurredAt?: 'required' | 'invalid' | 'future' | 'before_previous'
  description?: 'too_long'
  carrier?: 'too_long' | 'correction_required'
  trackingCode?: 'too_long'
}

export interface ShipRequest {
  readonly carrier: string | null
  readonly tracking_code: string | null
  /** Segundos Unix. */
  readonly shipped_at: number | null
}

export interface EventRequest {
  readonly kind: AppendableEventKind
  readonly occurred_at: number
  readonly description: string | null
  readonly carrier?: string | null
  readonly tracking_code?: string | null
}

const tooLong = (text: string, max: number) => text.trim().length > max

/** Compara em segundos inteiros, a precisão enviada ao servidor. */
function instantError(
  text: string,
  now: number,
  notBefore: string | null,
): 'invalid' | 'future' | 'before' | undefined {
  const seconds = storeLocalToUnixSeconds(text, STORE_TIME_ZONE)
  if (seconds === null) return 'invalid'
  if (seconds * 1000 > now) return 'future'
  if (notBefore !== null && seconds < Math.floor(Date.parse(notBefore) / 1000)) return 'before'
  return undefined
}

export function validateShipDraft(
  draft: ShipDraft,
  { now, confirmedAt }: { now: number; confirmedAt: string | null },
): ShipDraftErrors {
  const errors: ShipDraftErrors = {}
  if (tooLong(draft.carrier, CARRIER_MAX_LENGTH)) errors.carrier = 'too_long'
  if (tooLong(draft.trackingCode, CARRIER_MAX_LENGTH)) errors.trackingCode = 'too_long'
  if (draft.shippedAt !== '') {
    const error = instantError(draft.shippedAt, now, confirmedAt)
    if (error) errors.shippedAt = error === 'before' ? 'before_confirmation' : error
  }
  return errors
}

export function validateEventDraft(
  draft: EventDraft,
  { now, lastOccurredAt }: { now: number; lastOccurredAt: string | null },
): EventDraftErrors {
  const errors: EventDraftErrors = {}
  if (draft.kind === '') errors.kind = 'required'
  if (draft.occurredAt === '') errors.occurredAt = 'required'
  else {
    const error = instantError(draft.occurredAt, now, lastOccurredAt)
    if (error) errors.occurredAt = error === 'before' ? 'before_previous' : error
  }
  if (tooLong(draft.description, DESCRIPTION_MAX_LENGTH)) errors.description = 'too_long'
  if (draft.kind === 'info_corrected') {
    if (tooLong(draft.carrier, CARRIER_MAX_LENGTH)) errors.carrier = 'too_long'
    if (tooLong(draft.trackingCode, CARRIER_MAX_LENGTH)) errors.trackingCode = 'too_long'
    if (draft.carrier.trim() === '' && draft.trackingCode.trim() === '')
      errors.carrier = 'correction_required'
  }
  return errors
}

const textOrNull = (text: string) => text.trim() || null

export function toShipRequest(draft: ShipDraft, timeZone: string): ShipRequest {
  return {
    carrier: textOrNull(draft.carrier),
    tracking_code: textOrNull(draft.trackingCode),
    shipped_at: storeLocalToUnixSeconds(draft.shippedAt, timeZone),
  }
}

/** Só para rascunho já validado. */
export function toEventRequest(draft: EventDraft, timeZone: string): EventRequest {
  const kind = draft.kind as AppendableEventKind
  return {
    kind,
    occurred_at: storeLocalToUnixSeconds(draft.occurredAt, timeZone) as number,
    description: textOrNull(draft.description),
    ...(kind === 'info_corrected'
      ? { carrier: textOrNull(draft.carrier), tracking_code: textOrNull(draft.trackingCode) }
      : {}),
  }
}
