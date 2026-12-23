// Permissões de produção; orientam a interface, a decisão final é do backend (ADR-023).
import { hasPermission } from '../../identity/domain/identity'
import type { Membership } from '../../identity/domain/types'
import { EMPLOYEES_READ } from '../../resources/domain/resourcePermissions'

export const PRODUCTION_READ = 'production.read'
export const PRODUCTION_MANAGE = 'production.manage'

export const canReadProduction = (membership: Membership) =>
  hasPermission(membership, PRODUCTION_READ)

/** Escrita exige as duas permissões (leitura e gestão). */
export const canManageProduction = (membership: Membership) =>
  canReadProduction(membership) && hasPermission(membership, PRODUCTION_MANAGE)

/** Colaboradores são dados pessoais: só com `resources.employees.read`. */
export const canReadEmployees = (membership: Membership) =>
  hasPermission(membership, EMPLOYEES_READ)

/** Relatório de produção: sem custo, só a leitura de produção. */
export const canReadOutputReport = canReadProduction
