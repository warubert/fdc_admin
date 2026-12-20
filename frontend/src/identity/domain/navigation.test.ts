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
