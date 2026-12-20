// Permissões da área de recursos; orientam a interface, a decisão final é do backend.
import { hasPermission } from '../../identity/domain/identity'
import type { Membership } from '../../identity/domain/types'

export const RESOURCES_READ = 'resources.read'
export const RESOURCES_MANAGE = 'resources.manage'
export const EMPLOYEES_READ = 'resources.employees.read'
export const EMPLOYEES_MANAGE = 'resources.employees.manage'
export const COSTS_READ = 'inventory.costs.read'

export const canReadResources = (membership: Membership) =>
  hasPermission(membership, RESOURCES_READ)
export const canManageResources = (membership: Membership) =>
  hasPermission(membership, RESOURCES_MANAGE)
export const canReadEmployees = (membership: Membership) =>
  hasPermission(membership, EMPLOYEES_READ)
export const canManageEmployees = (membership: Membership) =>
  hasPermission(membership, EMPLOYEES_MANAGE)

/** Valores de taxa: leitura de recursos e de custos. */
export const canReadRates = (membership: Membership) =>
  hasPermission(membership, RESOURCES_READ) && hasPermission(membership, COSTS_READ)

/** Incluir e cancelar taxas: gestão de recursos e leitura de custos. */
export const canManageRates = (membership: Membership) =>
  hasPermission(membership, RESOURCES_MANAGE) && hasPermission(membership, COSTS_READ)
