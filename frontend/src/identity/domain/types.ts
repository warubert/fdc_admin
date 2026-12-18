// Tipos do domínio de identidade. Sem dependência de React, Next, Redux ou HTTP.

export type Role =
  | 'owner'
  | 'administrator'
  | 'catalog_manager'
  | 'materials_manager'
  | 'inventory_manager'
  | 'procurement_manager'
  | 'customer_manager'
  | 'production_manager'
  | 'auditor'

export interface IdentityUser {
  readonly id: string
  readonly email: string
}

export interface Membership {
  readonly tenantId: string
  readonly name: string
  readonly slug: string
  readonly isOwner: boolean
  readonly role: Role
  readonly permissions: readonly string[]
}

export interface Identity {
  readonly user: IdentityUser
  readonly memberships: readonly Membership[]
  readonly activeTenantId: string | null
}

export type IdentityError =
  | {
      readonly kind:
        | 'invalid_credentials'
        | 'unauthorized'
        | 'forbidden'
        | 'not_found'
        | 'validation'
        | 'unavailable'
        | 'network'
        | 'unexpected'
    }
  | { readonly kind: 'rate_limited'; readonly retryAfterSeconds: number }

export type TenantEntry =
  | { readonly kind: 'active'; readonly tenantId: string }
  | { readonly kind: 'auto'; readonly tenantId: string }
  | { readonly kind: 'choose' }
  | { readonly kind: 'none' }

/** Formato de transporte de `Identity` no contrato (snake_case). */
export interface IdentityDto {
  id: string
  email: string
  active_tenant_id: string | null
  memberships: readonly {
    tenant_id: string
    name: string
    slug: string
    is_owner: boolean
    role: Role
    permissions: readonly string[]
  }[]
}
