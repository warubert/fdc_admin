// Formatação de textos da área de recursos. Sem dependência de React, Next, Redux ou HTTP.
import { formatDecimalText } from '../../materials/domain/conversion'
import { formatCivilDate } from './civilDate'
import type { CivilDate, RateValue } from './rate'
import type { RateSituation } from './rateTimeline'
import type { ResourceStatus } from './resource'

export function statusLabel(status: ResourceStatus): string {
  return status === 'active' ? 'Ativo' : 'Inativo'
}

/** "25.5" → "R$ 25,50": ao menos duas casas, até seis, sem arredondar. */
export function formatRateBrl(value: RateValue): string {
  const [integer, fraction = ''] = formatDecimalText(value).split(',')
  return `R$ ${integer},${fraction.padEnd(2, '0')}`
}

const SITUATION_LABELS: Record<RateSituation, string> = {
  current: 'Vigente',
  future: 'Futura',
  ended: 'Encerrada',
  cancelled: 'Cancelada',
}

export const rateSituationLabel = (situation: RateSituation): string => SITUATION_LABELS[situation]

export function formatRateEnd(endsOn: CivilDate | null): string {
  return endsOn === null ? 'sem fim' : `até ${formatCivilDate(endsOn)}`
}
