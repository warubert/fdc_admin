// Tipos da taxa de overhead (data-model.md › `OverheadRate`). Taxas nunca são editadas.

export type OverheadRateStatus = 'active' | 'cancelled'

/** Autores (`created_by_user_id`, `cancelled_by_user_id`) são lidos mas não expostos. */
export interface OverheadRate {
  readonly id: string
  readonly hourlyRate: string
  /** `YYYY-MM-DD` */
  readonly effectiveFrom: string
  readonly status: OverheadRateStatus
  readonly createdAt: string
  readonly cancelledAt: string | null
}

export interface EffectiveOverheadRate {
  /** Data de referência (hoje em UTC no servidor). */
  readonly date: string
  readonly rate: OverheadRate | null
}

/** Corpo exato de `POST /overhead-rates`. */
export interface OverheadRateRequest {
  readonly hourly_rate: string
  readonly effective_from: string
}

export type OverheadRateState = 'cancelled' | 'current' | 'future' | 'ended'

/** Rótulos de exibição de cada estado (contracts/ui-costs.md). */
export const OVERHEAD_STATE_LABELS: Record<OverheadRateState, string> = {
  cancelled: 'Cancelada',
  current: 'Vigente',
  future: 'Futura',
  ended: 'Encerrada',
}

/**
 * Estado exibido (research R10): `todayUtc` é a data devolvida pelo servidor, nunca o relógio do
 * cliente. Só orienta a exibição; a decisão final é do backend.
 */
export function overheadRateState(
  rate: OverheadRate,
  effectiveId: string | null,
  todayUtc: string,
): OverheadRateState {
  if (rate.status === 'cancelled') return 'cancelled'
  if (effectiveId !== null && rate.id === effectiveId) return 'current'
  // Datas `YYYY-MM-DD`: a ordem lexicográfica é a do calendário.
  if (rate.effectiveFrom > todayUtc) return 'future'
  return 'ended'
}

/**
 * Fim derivado: início da próxima taxa ativa da lista (ordem crescente); `'open'` sem sucessora e
 * sem próxima página; `'unknown'` quando a sucessora pode estar na próxima página ou a taxa foi
 * cancelada (não tem fim).
 */
export function derivedEnd(
  rates: readonly OverheadRate[],
  index: number,
  hasNext: boolean,
): string | 'open' | 'unknown' {
  const rate = rates[index]
  if (!rate || rate.status === 'cancelled') return 'unknown'
  const successor = rates.slice(index + 1).find((candidate) => candidate.status === 'active')
  if (successor) return successor.effectiveFrom
  return hasNext ? 'unknown' : 'open'
}

/** Só a taxa ativa que ainda não começou pode ser cancelada. */
export const canCancel = (rate: OverheadRate, todayUtc: string): boolean =>
  rate.status === 'active' && rate.effectiveFrom > todayUtc
