import { describe, expect, it } from 'vitest'
import { ADMIN_AREAS, isAreaActive, navigationAreas, type AdminArea } from './navigation'
import type { Membership } from './types'

const membership = (permissions: string[]): Membership => ({
  tenantId: 'a',
  name: 'Loja a',
  slug: 'loja-a',
  isOwner: false,
  role: 'catalog_manager',
  permissions,
})

const area = (id: string) => ADMIN_AREAS.find((item) => item.id === id) as AdminArea

describe('área "Produtos"', () => {
  it('leva a /produtos e exige leitura do catálogo', () => {
    expect(area('products')).toEqual({
      id: 'products',
      label: 'Produtos',
      href: '/produtos',
      requiredPermission: 'catalog.products.read',
    })
  })

  it('aparece só com catalog.products.read', () => {
    expect(navigationAreas(membership([])).map((item) => item.id)).not.toContain('products')
    expect(navigationAreas(membership(['catalog.products.read'])).map((item) => item.id)).toContain(
      'products',
    )
  })
})

describe('área "Materiais"', () => {
  it('leva a /materiais, exige materials.read e vem depois de "Produtos"', () => {
    expect(area('materials')).toEqual({
      id: 'materials',
      label: 'Materiais',
      href: '/materiais',
      requiredPermission: 'materials.read',
    })
    const ids = ADMIN_AREAS.map((item) => item.id)
    expect(ids.indexOf('materials')).toBe(ids.indexOf('products') + 1)
  })

  it('aparece só com materials.read', () => {
    expect(
      navigationAreas(membership(['catalog.products.read'])).map((item) => item.id),
    ).not.toContain('materials')
    expect(navigationAreas(membership(['materials.read'])).map((item) => item.id)).toContain(
      'materials',
    )
  })

  it('fica ativa em /materiais, nas categorias, na página do material e no estoque', () => {
    const materials = area('materials')
    for (const path of [
      '/materiais',
      '/materiais/categorias',
      '/materiais/abc',
      '/materiais/abc/estoque',
    ]) {
      expect(isAreaActive(materials, path)).toBe(true)
    }
    expect(isAreaActive(materials, '/materiaisx')).toBe(false)
    expect(isAreaActive(materials, '/produtos')).toBe(false)
  })
})

describe('áreas "Vitrine" e "Frete"', () => {
  it('levam a /vitrine e /frete, entre "Materiais" e "Equipe"', () => {
    expect(area('storefront')).toEqual({
      id: 'storefront',
      label: 'Vitrine',
      href: '/vitrine',
      requiredPermission: 'storefront.content.read',
    })
    expect(area('shipping')).toEqual({
      id: 'shipping',
      label: 'Frete',
      href: '/frete',
      requiredPermission: 'shipping.read',
    })
    const ids = ADMIN_AREAS.map((item) => item.id)
    expect(ids.slice(ids.indexOf('materials'))).toEqual([
      'materials',
      'storefront',
      'shipping',
      'orders',
      'coupons',
      'salesMetrics',
      'team',
    ])
  })

  const STOREFRONT = 'storefront.content.read'
  const SHIPPING = 'shipping.read'

  // Permissões da Parte 2 por papel (contracts/ui-routes.md).
  it.each([
    ['owner', [STOREFRONT, SHIPPING], ['storefront', 'shipping']],
    ['administrator', [STOREFRONT, SHIPPING], ['storefront', 'shipping']],
    ['catalog_manager', [STOREFRONT], ['storefront']],
    ['customer_manager', [], []],
    ['auditor', [STOREFRONT, SHIPPING], ['storefront', 'shipping']],
    ['inventory_manager', [], []],
  ])('%s vê só as áreas permitidas', (_, permissions, expected) => {
    const ids = navigationAreas(membership(permissions)).map((item) => item.id)
    expect(ids.filter((id) => id === 'storefront' || id === 'shipping')).toEqual(expected)
  })
})

describe('área "Pedidos"', () => {
  it('leva a /pedidos, exige sales.orders.read e fica entre "Frete" e "Equipe"', () => {
    expect(area('orders')).toEqual({
      id: 'orders',
      label: 'Pedidos',
      href: '/pedidos',
      requiredPermission: 'sales.orders.read',
    })
    const ids = ADMIN_AREAS.map((item) => item.id)
    expect(ids.indexOf('orders')).toBe(ids.indexOf('shipping') + 1)
    expect(ids.indexOf('salesMetrics')).toBe(ids.indexOf('coupons') + 1)
    expect(isAreaActive(area('orders'), '/pedidos/abc')).toBe(true)
  })

  it.each([
    ['owner', ['sales.orders.read', 'sales.orders.manage'], true],
    ['administrator', ['sales.orders.read', 'sales.orders.manage'], true],
    ['customer_manager', ['sales.orders.read', 'sales.orders.manage'], true],
    ['auditor', ['sales.orders.read'], true],
    ['catalog_manager', [], false],
    ['inventory_manager', [], false],
  ])('%s → visível: %s', (_, permissions, visible) => {
    const ids = navigationAreas(membership(permissions)).map((item) => item.id)
    expect(ids.includes('orders')).toBe(visible)
  })
})

describe('área "Cupons"', () => {
  it('leva a /cupons, exige promotions.read e vem logo após "Pedidos"', () => {
    expect(area('coupons')).toEqual({
      id: 'coupons',
      label: 'Cupons',
      href: '/cupons',
      requiredPermission: 'promotions.read',
    })
    const ids = ADMIN_AREAS.map((item) => item.id)
    expect(ids.indexOf('coupons')).toBe(ids.indexOf('orders') + 1)
    expect(isAreaActive(area('coupons'), '/cupons/novo')).toBe(true)
  })

  it('aparece só com promotions.read', () => {
    const ids = (permissions: string[]) =>
      navigationAreas(membership(permissions)).map((item) => item.id)
    expect(ids(['promotions.read'])).toContain('coupons')
    expect(ids(['promotions.manage', 'sales.orders.read'])).not.toContain('coupons')
  })
})

describe('área "Indicadores"', () => {
  it('leva a /indicadores, exige sales.orders.read e vem logo após "Cupons"', () => {
    expect(area('salesMetrics')).toEqual({
      id: 'salesMetrics',
      label: 'Indicadores',
      href: '/indicadores',
      requiredPermission: 'sales.orders.read',
    })
    const ids = ADMIN_AREAS.map((item) => item.id)
    expect(ids.indexOf('salesMetrics')).toBe(ids.indexOf('coupons') + 1)
    expect(isAreaActive(area('salesMetrics'), '/indicadores')).toBe(true)
    expect(isAreaActive(area('salesMetrics'), '/pedidos')).toBe(false)
  })

  it('aparece só com sales.orders.read', () => {
    const ids = (permissions: string[]) =>
      navigationAreas(membership(permissions)).map((item) => item.id)
    expect(ids(['sales.orders.read'])).toContain('salesMetrics')
    expect(ids(['sales.orders.manage'])).not.toContain('salesMetrics')
  })
})

describe('área "Equipe"', () => {
  it('leva a /equipe, exige team.read e é a última', () => {
    expect(area('team')).toEqual({
      id: 'team',
      label: 'Equipe',
      href: '/equipe',
      requiredPermission: 'team.read',
    })
    expect(ADMIN_AREAS.at(-1)?.id).toBe('team')
  })

  it('aparece só com team.read', () => {
    expect(navigationAreas(membership(['team.manage'])).map((item) => item.id)).not.toContain(
      'team',
    )
    expect(navigationAreas(membership(['team.read'])).map((item) => item.id)).toContain('team')
  })

  it('fica ativa em /equipe', () => {
    expect(isAreaActive(area('team'), '/equipe')).toBe(true)
    expect(isAreaActive(area('team'), '/equipex')).toBe(false)
  })
})

describe('áreas extintas (ADR-027)', () => {
  it('o painel só tem visão geral, categorias, produtos, materiais, vitrine, frete, pedidos, cupons, indicadores e equipe', () => {
    expect(ADMIN_AREAS.map((item) => item.id)).toEqual([
      'overview',
      'categories',
      'products',
      'materials',
      'storefront',
      'shipping',
      'orders',
      'coupons',
      'salesMetrics',
      'team',
    ])
  })

  it('permissões das áreas removidas não abrem nenhuma área', () => {
    const permissions = [
      'resources.read',
      'resources.employees.read',
      'costing.read',
      'inventory.costs.read',
      'inventory.stock.read',
      'production.read',
    ]
    expect(navigationAreas(membership(permissions)).map((item) => item.id)).toEqual(['overview'])
  })
})

describe('isAreaActive', () => {
  it('marca a área na própria rota e nas sub-rotas', () => {
    expect(isAreaActive(area('products'), '/produtos')).toBe(true)
    expect(isAreaActive(area('products'), '/produtos/abc')).toBe(true)
  })

  it('não confunde rotas com o mesmo prefixo', () => {
    expect(isAreaActive(area('products'), '/produtosx')).toBe(false)
    expect(isAreaActive(area('categories'), '/produtos')).toBe(false)
  })

  it('"Visão geral" exige correspondência exata', () => {
    expect(isAreaActive(area('overview'), '/')).toBe(true)
    expect(isAreaActive(area('overview'), '/produtos')).toBe(false)
  })
})
