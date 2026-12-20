// Permissões da ficha técnica; orientam a interface, a decisão final é do backend (ADR-021).
import { hasPermission } from '../../identity/domain/identity'
import type { Membership } from '../../identity/domain/types'

export const CATALOG_PRODUCTS_READ = 'catalog.products.read'
export const ENGINEERING_READ = 'engineering.read'
export const ENGINEERING_MANAGE = 'engineering.manage'

export const canReadSpecifications = (membership: Membership) =>
  hasPermission(membership, CATALOG_PRODUCTS_READ) && hasPermission(membership, ENGINEERING_READ)

export const canManageSpecifications = (membership: Membership) =>
  canReadSpecifications(membership) && hasPermission(membership, ENGINEERING_MANAGE)
