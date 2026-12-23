// Quando "Fixar custo padrão" é oferecido (contracts/ui-costs.md). A decisão final é do backend.
import type { VariantCost } from './variantCost'

export type FixAvailability = 'ok' | 'archived' | 'no_specification' | 'incomplete'

/** Só a estimativa completa de uma variante ativa pode virar custo padrão. */
export function fixAvailability(cost: VariantCost): FixAvailability {
  if (cost.variantStatus === 'archived') return 'archived'
  if (cost.estimate.status === 'no_current_specification') return 'no_specification'
  if (cost.estimate.status === 'incomplete') return 'incomplete'
  return 'ok'
}
