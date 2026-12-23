// Rascunho do formulário de taxa de overhead (research R4): texto decimal exato e datas civis,
// sem converter para número.
import { parseEffectiveFrom } from '../../resources/domain/rateDraft'
import { parseRateInput } from '../../resources/domain/rateValue'
import type { OverheadRateRequest } from './overheadRate'

export interface OverheadRateDraft {
  readonly hourlyRate: string
  readonly effectiveFrom: string
}

export const EMPTY_OVERHEAD_RATE_DRAFT: OverheadRateDraft = { hourlyRate: '', effectiveFrom: '' }

export type HourlyRateError = 'required' | 'invalid' | 'too_many_decimals' | 'too_large'
export type EffectiveFromError = 'required' | 'out_of_range'

export interface OverheadRateDraftErrors {
  readonly hourlyRate?: HourlyRateError
  readonly effectiveFrom?: EffectiveFromError
}

export type OverheadRateValidation =
  | { readonly ok: true; readonly request: OverheadRateRequest }
  | { readonly ok: false; readonly errors: OverheadRateDraftErrors }

/** Valida e normaliza (ponto decimal, sem milhar); casas a mais são recusadas, nunca arredondadas. */
export function validateOverheadRate(draft: OverheadRateDraft): OverheadRateValidation {
  const rate = parseRateInput(draft.hourlyRate)
  const date = parseEffectiveFrom(draft.effectiveFrom)
  if (rate.ok && date.ok) {
    return {
      ok: true,
      request: { hourly_rate: rate.value, effective_from: date.date },
    }
  }
  const rateError: HourlyRateError | null = rate.ok
    ? null
    : rate.error === 'negative' || rate.error === 'ambiguous_dot'
      ? 'invalid'
      : rate.error
  const dateError: EffectiveFromError | null = date.ok
    ? null
    : date.error === 'invalid'
      ? 'out_of_range'
      : date.error
  return {
    ok: false,
    errors: {
      ...(rateError ? { hourlyRate: rateError } : {}),
      ...(dateError ? { effectiveFrom: dateError } : {}),
    },
  }
}
