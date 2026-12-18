import { describe, expect, it } from 'vitest'
import { activeMembership, hasPermission, roleLabel, toIdentity } from './identity'
import type { Role } from './types'

const dto = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'pessoa@example.test',
  active_tenant_id: 'tenant-b',
  memberships: [
    {
      tenant_id: 'tenant-b',
      name: 'Loja Zeta',
      slug: 'loja-zeta',
      is_owner: false,
      role: 'auditor' as const,
      permissions: ['catalog.products.read'],
    },
    {
      tenant_id: 'tenant-a',
      name: 'Loja Alfa',
      slug: 'loja-alfa',
      is_owner: true,
      role: 'owner' as const,
      permissions: ['catalog.products.read', 'catalog.products.write'],
    },
  ],
}

describe('toIdentity', () => {
  it('converte o DTO para o domínio, ordenando as lojas pelo nome', () => {
    expect(toIdentity(dto)).toEqual({
      user: { id: dto.id, email: dto.email },
      activeTenantId: 'tenant-b',
      memberships: [
        {
          tenantId: 'tenant-a',
          name: 'Loja Alfa',
          slug: 'loja-alfa',
          isOwner: true,
          role: 'owner',
          permissions: ['catalog.products.read', 'catalog.products.write'],
        },
        {
          tenantId: 'tenant-b',
          name: 'Loja Zeta',
          slug: 'loja-zeta',
          isOwner: false,
          role: 'auditor',
          permissions: ['catalog.products.read'],
        },
      ],
    })
  })

  it('não copia campos extras do DTO', () => {
    const withExtras = {
      ...dto,
      extra: 'x',
      memberships: [{ ...dto.memberships[0], secret: 'y' }],
    }
    const identity = toIdentity(withExtras)
    expect(Object.keys(identity).sort()).toEqual(['activeTenantId', 'memberships', 'user'])
    expect(Object.keys(identity.user).sort()).toEqual(['email', 'id'])
    expect(Object.keys(identity.memberships[0]).sort()).toEqual([
      'isOwner',
      'name',
      'permissions',
      'role',
      'slug',
      'tenantId',
    ])
  })
})

describe('activeMembership', () => {
  it('retorna a membership da loja ativa', () => {
    expect(activeMembership(toIdentity(dto))?.tenantId).toBe('tenant-b')
  })

  it('retorna null quando a loja ativa não está nas memberships', () => {
    expect(activeMembership(toIdentity({ ...dto, active_tenant_id: 'outra' }))).toBeNull()
  })

  it('retorna null sem loja ativa', () => {
    expect(activeMembership(toIdentity({ ...dto, active_tenant_id: null }))).toBeNull()
  })
})

describe('hasPermission', () => {
  it('verifica a pertinência da permissão', () => {
    const [alfa, zeta] = toIdentity(dto).memberships
    expect(hasPermission(alfa, 'catalog.products.write')).toBe(true)
    expect(hasPermission(zeta, 'catalog.products.write')).toBe(false)
  })
})

describe('roleLabel', () => {
  it('tem rótulo pt-BR para todos os papéis', () => {
    const labels: Record<Role, string> = {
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
    for (const [role, label] of Object.entries(labels)) {
      expect(roleLabel(role as Role)).toBe(label)
    }
  })
})
