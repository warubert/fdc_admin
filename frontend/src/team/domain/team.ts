// Domínio da equipe da loja. Sem dependência de React, Next, Redux ou HTTP.
import type { Role } from '../../identity/domain/types'

/** Papel que pode ser dado a um membro; o de proprietário nunca é atribuído. */
export type AssignableRole = Exclude<Role, 'owner'>

export interface TeamMember {
  readonly userId: string
  readonly email: string
  readonly isOwner: boolean
  readonly role: Role
  /** Ordem do servidor. */
  readonly permissions: readonly string[]
}

/** Ordem do enum `AssignableRole` do contrato. */
export const ASSIGNABLE_ROLES: readonly AssignableRole[] = [
  'administrator',
  'catalog_manager',
  'materials_manager',
  'inventory_manager',
  'procurement_manager',
  'customer_manager',
  'auditor',
]

export function isAssignableRole(role: Role): role is AssignableRole {
  return (ASSIGNABLE_ROLES as readonly Role[]).includes(role)
}

/** O proprietário não muda de papel nem pode ser removido. */
export function canManageMember(member: TeamMember, canManage: boolean): boolean {
  return canManage && !member.isOwner
}

export function isSelf(member: TeamMember, currentUserId: string | null): boolean {
  return member.userId === currentUserId
}
