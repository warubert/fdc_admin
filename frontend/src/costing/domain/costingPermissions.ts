// Permissões de custeio; orientam a interface, a decisão final é do backend (ADR-021).
import { hasPermission } from '../../identity/domain/identity'
import type { Membership } from '../../identity/domain/types'
import { PRODUCTION_READ } from '../../production/domain/productionPermissions'

export const CATALOG_PRODUCTS_READ = 'catalog.products.read'
export const COSTING_READ = 'costing.read'
export const COSTING_MANAGE = 'costing.manage'

export const canReadCosting = (membership: Membership) => hasPermission(membership, COSTING_READ)

export const canManageCosting = (membership: Membership) =>
  canReadCosting(membership) && hasPermission(membership, COSTING_MANAGE)

/** Coluna/link "Custo" na página do produto e rota do custo da variante. */
export const canSeeVariantCost = (membership: Membership) =>
  hasPermission(membership, CATALOG_PRODUCTS_READ) && canReadCosting(membership)

/** Subpágina "Custo" da ordem: o custo real exige custeio e produção (ADR-022). */
export const canSeeActualCost = (membership: Membership) =>
  canReadCosting(membership) && hasPermission(membership, PRODUCTION_READ)

/** Relatórios de custo por ordem e por variante: as mesmas duas permissões. */
export const canReadCostReports = canSeeActualCost
