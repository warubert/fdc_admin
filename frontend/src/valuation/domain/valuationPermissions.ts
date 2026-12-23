// Permissões da valorização; orientam a interface, a decisão final é do backend (ADR-021).
import { hasPermission } from '../../identity/domain/identity'
import type { Membership } from '../../identity/domain/types'

export const INVENTORY_STOCK_READ = 'inventory.stock.read'
export const INVENTORY_STOCK_ADJUST = 'inventory.stock.adjust'
export const INVENTORY_COSTS_READ = 'inventory.costs.read'

/** Ver custo e valor do estoque. */
export const canReadValuation = (membership: Membership) =>
  hasPermission(membership, INVENTORY_STOCK_READ) && hasPermission(membership, INVENTORY_COSTS_READ)

/** Valorização inicial e reavaliação (escritas). */
export const canWriteValuation = (membership: Membership) =>
  hasPermission(membership, INVENTORY_STOCK_ADJUST) &&
  hasPermission(membership, INVENTORY_COSTS_READ)
