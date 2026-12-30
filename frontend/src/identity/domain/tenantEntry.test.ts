import { describe, expect, it } from 'vitest'
import { resolveTenantEntry } from './identity'
import { ADMIN_AREAS, navigationAreas, type AdminArea } from './navigation'
import type { Identity, Membership } from './types'

const membership = (tenantId: string, permissions: string[] = []): Membership => ({
  tenantId,
  name: `Loja ${tenantId}`,
  slug: tenantId,
  isOwner: false,
  role: 'auditor',
  permissions,
})

const identity = (memberships: Membership[], activeTenantId: string | null): Identity => ({
  user: { id: 'u', email: 'e@example.test' },
  memberships,
  activeTenantId,
})

describe('resolveTenantEntry', () => {
  it('active quando a loja ativa pertence às memberships', () => {
    expect(resolveTenantEntry(identity([membership('a'), membership('b')], 'b'))).toEqual({
      kind: 'active',
      tenantId: 'b',
    })
  })

  it('auto com exatamente uma loja e sem ativa', () => {
    expect(resolveTenantEntry(identity([membership('a')], null))).toEqual({
      kind: 'auto',
      tenantId: 'a',
    })
  })

  it('auto quando a ativa não pertence às memberships e há uma loja', () => {
    expect(resolveTenantEntry(identity([membership('a')], 'x'))).toEqual({
      kind: 'auto',
      tenantId: 'a',
    })
  })

  it('choose com duas ou mais lojas sem ativa válida', () => {
    expect(resolveTenantEntry(identity([membership('a'), membership('b')], null))).toEqual({
      kind: 'choose',
    })
    expect(resolveTenantEntry(identity([membership('a'), membership('b')], 'x'))).toEqual({
      kind: 'choose',
    })
  })

  it('none sem lojas', () => {
    expect(resolveTenantEntry(identity([], null))).toEqual({ kind: 'none' })
    expect(resolveTenantEntry(identity([], 'x'))).toEqual({ kind: 'none' })
  })
})

describe('navigationAreas', () => {
  const areas: AdminArea[] = [
    { id: 'overview', label: 'Visão geral', href: '/' },
    {
      id: 'products',
      label: 'Produtos',
      href: '/produtos',
      requiredPermission: 'catalog.products.read',
    },
  ]

  it('área sem permissão exigida aparece sempre', () => {
    expect(navigationAreas(membership('a'), areas).map((area) => area.id)).toEqual(['overview'])
  })

  it('área com permissão aparece só para quem a tem', () => {
    expect(
      navigationAreas(membership('a', ['catalog.products.read']), areas).map((area) => area.id),
    ).toEqual(['overview', 'products'])
  })

  it('a lista padrão contém "Visão geral", catálogo, materiais, "Vitrine", "Frete", "Pedidos", "Cupons", "Indicadores" e "Equipe"', () => {
    expect(ADMIN_AREAS.map((area) => area.label)).toEqual([
      'Visão geral',
      'Categorias',
      'Produtos',
      'Materiais',
      'Vitrine',
      'Frete',
      'Pedidos',
      'Cupons',
      'Indicadores',
      'Equipe',
    ])
  })

  it('"Categorias" leva a /categorias e exige leitura do catálogo', () => {
    const categories = ADMIN_AREAS.find((area) => area.id === 'categories')
    expect(categories).toMatchObject({
      href: '/categorias',
      requiredPermission: 'catalog.products.read',
    })
    expect(navigationAreas(membership('a')).map((area) => area.label)).toEqual(['Visão geral'])
    expect(
      navigationAreas(membership('a', ['catalog.products.read'])).map((area) => area.label),
    ).toEqual(['Visão geral', 'Categorias', 'Produtos'])
  })
})
