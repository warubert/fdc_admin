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

describe('área "Recursos"', () => {
  it('leva a /recursos, aceita qualquer das duas leituras e vem depois de "Materiais"', () => {
    expect(area('resources')).toEqual({
      id: 'resources',
      label: 'Recursos',
      href: '/recursos',
      anyOfPermissions: ['resources.read', 'resources.employees.read'],
    })
    const ids = ADMIN_AREAS.map((item) => item.id)
    expect(ids.indexOf('resources')).toBe(ids.indexOf('materials') + 1)
  })

  it.each([['resources.read'], ['resources.employees.read'], ['resources.read', 'materials.read']])(
    'aparece com %s',
    (...permissions) => {
      expect(navigationAreas(membership(permissions)).map((item) => item.id)).toContain('resources')
    },
  )

  it('some sem nenhuma das duas permissões', () => {
    expect(
      navigationAreas(membership(['materials.read', 'resources.manage'])).map((item) => item.id),
    ).not.toContain('resources')
  })

  it('fica ativa em /recursos e nas sub-rotas, sem confundir prefixos', () => {
    const resources = area('resources')
    for (const path of ['/recursos', '/recursos/centros', '/recursos/centros/x']) {
      expect(isAreaActive(resources, path)).toBe(true)
    }
    expect(isAreaActive(resources, '/recursosx')).toBe(false)
  })

  it('as áreas existentes seguem exigindo a permissão única', () => {
    const only = navigationAreas(membership(['resources.read'])).map((item) => item.id)
    expect(only).toEqual(['overview', 'resources'])
  })
})

describe('área "Custos" (anyOfPermissionSets, research R8)', () => {
  const ids = (permissions: string[]) =>
    navigationAreas(membership(permissions)).map((item) => item.id)

  it('leva a /custos e vem depois de "Recursos"', () => {
    expect(area('costs')).toEqual({
      id: 'costs',
      label: 'Custos',
      href: '/custos',
      anyOfPermissionSets: [['costing.read'], ['inventory.costs.read', 'inventory.stock.read']],
    })
    const order = ADMIN_AREAS.map((item) => item.id)
    expect(order.indexOf('costs')).toBe(order.indexOf('resources') + 1)
  })

  it('aparece com costing.read', () => {
    expect(ids(['costing.read'])).toContain('costs')
  })

  it('aparece com inventory.costs.read e inventory.stock.read juntas', () => {
    expect(ids(['inventory.costs.read', 'inventory.stock.read'])).toContain('costs')
  })

  it('some só com inventory.costs.read, só com inventory.stock.read ou sem permissões', () => {
    expect(ids(['inventory.costs.read'])).not.toContain('costs')
    expect(ids(['inventory.stock.read'])).not.toContain('costs')
    expect(ids([])).not.toContain('costs')
  })

  it('as outras áreas não mudam', () => {
    const fixed = ADMIN_AREAS.filter((item) => item.id !== 'costs' && item.id !== 'production')
    expect(fixed.map((item) => item.id)).toEqual([
      'overview',
      'categories',
      'products',
      'materials',
      'resources',
    ])
    expect(fixed.every((item) => item.anyOfPermissionSets === undefined)).toBe(true)
    expect(ids(['costing.read'])).toEqual(['overview', 'costs'])
  })

  it('fica ativa em /custos e nas sub-rotas, sem confundir prefixos', () => {
    const costs = area('costs')
    for (const path of ['/custos', '/custos/overhead', '/custos/estoque']) {
      expect(isAreaActive(costs, path)).toBe(true)
    }
    expect(isAreaActive(costs, '/custosx')).toBe(false)
  })
})

describe('área "Produção"', () => {
  const ids = (permissions: string[]) =>
    navigationAreas(membership(permissions)).map((item) => item.id)

  it('leva a /producao, exige production.read e vem depois de "Custos"', () => {
    expect(area('production')).toEqual({
      id: 'production',
      label: 'Produção',
      href: '/producao',
      requiredPermission: 'production.read',
    })
    const order = ADMIN_AREAS.map((item) => item.id)
    expect(order.indexOf('production')).toBe(order.indexOf('costs') + 1)
  })

  it('aparece só com production.read', () => {
    expect(ids(['production.read'])).toEqual(['overview', 'production'])
    expect(ids(['production.manage'])).not.toContain('production')
    expect(ids([])).not.toContain('production')
  })

  it('fica ativa em /producao e nas sub-rotas, sem confundir prefixos', () => {
    const production = area('production')
    for (const path of ['/producao', '/producao/abc', '/producao/abc/entregas']) {
      expect(isAreaActive(production, path)).toBe(true)
    }
    expect(isAreaActive(production, '/producaox')).toBe(false)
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
