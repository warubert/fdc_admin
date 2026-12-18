import type { Identity, IdentityDto, Membership, Role, TenantEntry } from './types'

const ROLE_LABELS: Record<Role, string> = {
  owner: 'Proprietário',
  administrator: 'Administrador',
  catalog_manager: 'Gestor de catálogo',
  materials_manager: 'Gestor de materiais',
  inventory_manager: 'Gestor de estoque',
  procurement_manager: 'Gestor de compras',
  customer_manager: 'Gestor de clientes',
  production_manager: 'Gestor de produção',
  auditor: 'Auditor',
}

export function toIdentity(dto: IdentityDto): Identity {
  const memberships = dto.memberships
    .map((membership): Membership => ({
      tenantId: membership.tenant_id,
      name: membership.name,
      slug: membership.slug,
      isOwner: membership.is_owner,
      role: membership.role,
      permissions: [...membership.permissions],
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))

  return {
    user: { id: dto.id, email: dto.email },
    memberships,
    activeTenantId: dto.active_tenant_id,
  }
}

export function activeMembership(identity: Identity): Membership | null {
  if (identity.activeTenantId === null) return null
  return identity.memberships.find((m) => m.tenantId === identity.activeTenantId) ?? null
}

export function hasPermission(membership: Membership, permission: string): boolean {
  return membership.permissions.includes(permission)
}

export function roleLabel(role: Role): string {
  return ROLE_LABELS[role]
}

/** Como entrar no painel a partir da identidade (Clarifications Q1). */
export function resolveTenantEntry(identity: Identity): TenantEntry {
  const active = activeMembership(identity)
  if (active) return { kind: 'active', tenantId: active.tenantId }
  if (identity.memberships.length === 0) return { kind: 'none' }
  if (identity.memberships.length === 1) {
    return { kind: 'auto', tenantId: identity.memberships[0].tenantId }
  }
  return { kind: 'choose' }
}
