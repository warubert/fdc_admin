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
