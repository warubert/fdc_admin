// Linha do tempo de taxas: fim derivado, situação e data mínima de início. Funções puras.
import { CIVIL_MIN, nextDay, previousDay } from './civilDate'
import type { CivilDate, Rate } from './rate'

export type RateSituation = 'current' | 'future' | 'ended' | 'cancelled'

export interface RateRow {
  readonly rate: Rate
  /** Véspera do início da próxima taxa não cancelada; `null` = sem fim. */
  readonly endsOn: CivilDate | null
  readonly situation: RateSituation
  /** Só taxas futuras podem ser canceladas. */
  readonly cancellable: boolean
}

const byStart = (a: Rate, b: Rate) =>
  a.effectiveFrom < b.effectiveFrom ? -1 : a.effectiveFrom > b.effectiveFrom ? 1 : 0

/** Linhas ordenadas por início ascendente, com fim e situação em relação a `today` (UTC). */
export function rateTimeline(rates: readonly Rate[], today: CivilDate): RateRow[] {
  const sorted = [...rates].sort(byStart)
  const active = sorted.filter((rate) => rate.status === 'active')
  const currentId = [...active].reverse().find((rate) => rate.effectiveFrom <= today)?.id
  return sorted.map((rate) => {
    if (rate.status === 'cancelled') {
      return { rate, endsOn: null, situation: 'cancelled', cancellable: false }
    }
    const following = active[active.indexOf(rate) + 1]
    const situation: RateSituation =
      rate.effectiveFrom > today ? 'future' : rate.id === currentId ? 'current' : 'ended'
    return {
      rate,
      endsOn: following ? previousDay(following.effectiveFrom) : null,
      situation,
      cancellable: situation === 'future',
    }
  })
}

/** Primeira data aceita para uma nova taxa (orientação; o servidor decide). */
export function minimumStart(rates: readonly Rate[], today: CivilDate): CivilDate {
  const active = rates.filter((rate) => rate.status === 'active').sort(byStart)
  const latest = active.at(-1)
  if (!latest) return CIVIL_MIN
  const afterLatest = nextDay(latest.effectiveFrom)
  return afterLatest > today ? afterLatest : today
}
