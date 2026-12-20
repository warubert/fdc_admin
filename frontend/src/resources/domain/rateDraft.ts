// Rascunho do formulário de taxa. Só texto decimal exato e datas civis (Princípio V).
import { CIVIL_MAX, CIVIL_MIN, isRealDate } from './civilDate'
import { addDecimalText } from '../../materialStock/domain/decimalText'
import type { CivilDate, LaborRateRequest, MachineRateRequest, RateValue } from './rate'
import { parseRateInput, type RateInputError } from './rateValue'

export type DateInputError = 'required' | 'invalid' | 'out_of_range'

export interface LaborRateDraft {
  readonly hourlyRateText: string
  readonly effectiveFromText: string
}

export interface LaborRateDraftErrors {
  readonly hourlyRate?: RateInputError
  readonly effectiveFrom?: DateInputError
}

export type LaborRateValidation =
  | { readonly ok: true; readonly request: LaborRateRequest }
  | { readonly ok: false; readonly errors: LaborRateDraftErrors }

export const EMPTY_LABOR_RATE_DRAFT: LaborRateDraft = { hourlyRateText: '', effectiveFromText: '' }

type DateResult =
  | { readonly ok: true; readonly date: CivilDate }
  | { readonly ok: false; readonly error: DateInputError }

/** Data do campo `<input type="date">`; anos de 4 a 6 dígitos são lidos, e só 2000–9999 vale. */
export function parseEffectiveFrom(text: string): DateResult {
  const value = text.trim()
  if (value === '') return { ok: false, error: 'required' }
  const wide = /^([0-9]{4,6})-([0-9]{2})-([0-9]{2})$/.exec(value)
  if (!wide) return { ok: false, error: 'invalid' }
  if (wide[1].length > 4) return { ok: false, error: 'out_of_range' }
  if (!isRealDate(value)) return { ok: false, error: 'invalid' }
  if (value < CIVIL_MIN || value > CIVIL_MAX) return { ok: false, error: 'out_of_range' }
  return { ok: true, date: value }
}

export function validateLaborRateDraft(draft: LaborRateDraft): LaborRateValidation {
  const rate = parseRateInput(draft.hourlyRateText)
  const date = parseEffectiveFrom(draft.effectiveFromText)
  if (rate.ok && date.ok) {
    return { ok: true, request: { hourlyRate: rate.value, effectiveFrom: date.date } }
  }
  return {
    ok: false,
    errors: {
      ...(rate.ok ? {} : { hourlyRate: rate.error }),
      ...(date.ok ? {} : { effectiveFrom: date.error }),
    },
  }
}

export interface MachineRateDraft {
  readonly depreciationText: string
  readonly energyText: string
  readonly maintenanceText: string
  readonly effectiveFromText: string
}

export interface MachineRateDraftErrors {
  readonly depreciation?: RateInputError
  readonly energy?: RateInputError
  readonly maintenance?: RateInputError
  readonly effectiveFrom?: DateInputError
}

export type MachineRateValidation =
  | { readonly ok: true; readonly request: MachineRateRequest }
  | { readonly ok: false; readonly errors: MachineRateDraftErrors }

export const EMPTY_MACHINE_RATE_DRAFT: MachineRateDraft = {
  depreciationText: '',
  energyText: '',
  maintenanceText: '',
  effectiveFromText: '',
}

/** O pedido leva só os três componentes e o início; o total é calculado pelo servidor. */
export function validateMachineRateDraft(draft: MachineRateDraft): MachineRateValidation {
  const depreciation = parseRateInput(draft.depreciationText)
  const energy = parseRateInput(draft.energyText)
  const maintenance = parseRateInput(draft.maintenanceText)
  const date = parseEffectiveFrom(draft.effectiveFromText)
  if (depreciation.ok && energy.ok && maintenance.ok && date.ok) {
    return {
      ok: true,
      request: {
        depreciationPerHour: depreciation.value,
        energyPerHour: energy.value,
        maintenancePerHour: maintenance.value,
        effectiveFrom: date.date,
      },
    }
  }
  return {
    ok: false,
    errors: {
      ...(depreciation.ok ? {} : { depreciation: depreciation.error }),
      ...(energy.ok ? {} : { energy: energy.error }),
      ...(maintenance.ok ? {} : { maintenance: maintenance.error }),
      ...(date.ok ? {} : { effectiveFrom: date.error }),
    },
  }
}

/** Prévia do total por hora (soma exata); `null` se algum componente é vazio ou inválido. */
export function machineRatePreview(
  draft: Pick<MachineRateDraft, 'depreciationText' | 'energyText' | 'maintenanceText'>,
): RateValue | null {
  const parts = [draft.depreciationText, draft.energyText, draft.maintenanceText].map(
    parseRateInput,
  )
  const [a, b, c] = parts
  if (!a.ok || !b.ok || !c.ok) return null
  return addDecimalText(addDecimalText(a.value, b.value), c.value)
}
