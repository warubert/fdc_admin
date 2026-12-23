// Motivo de uma margem indisponível. Só escolhe o texto: nunca recalcula a margem (Princípio V).
import type { VariantCost } from './variantCost'

export type MarginUnavailableReason =
  'no_price' | 'incomplete' | 'no_specification' | 'no_standard' | 'zero_price'

const ZERO = /^-?0+(\.0+)?$/

/**
 * Por que `field` da margem `kind` veio nulo; `null` quando há valor (ou nada o explica). A
 * ordem vai do mais básico (preço) ao custo ausente e, por último, ao preço zero, que só
 * impede o percentual.
 */
export function marginUnavailableReason(
  kind: 'estimated' | 'standard',
  cost: VariantCost,
  field: 'amount' | 'percent',
): MarginUnavailableReason | null {
  const margin = kind === 'estimated' ? cost.estimatedMargin : cost.standardMargin
  if (margin[field] !== null) return null
  if (cost.price === null) return 'no_price'
  if (kind === 'estimated') {
    if (cost.estimate.status === 'incomplete') return 'incomplete'
    if (cost.estimate.status === 'no_current_specification') return 'no_specification'
  } else if (cost.currentStandardCost === null) {
    return 'no_standard'
  }
  if (field === 'percent' && ZERO.test(cost.price.amount)) return 'zero_price'
  return null
}
