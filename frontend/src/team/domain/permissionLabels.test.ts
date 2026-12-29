import { describe, expect, it } from 'vitest'
import { PERMISSION_LABELS, permissionLabel } from './permissionLabels'

describe('rótulos das permissões', () => {
  it.each([
    ['team.read', 'Ver a equipe'],
    ['team.manage', 'Gerir a equipe'],
    ['catalog.products.read', 'Ver o catálogo'],
    ['catalog.products.write', 'Editar o catálogo'],
    ['materials.read', 'Ver materiais'],
    ['materials.manage', 'Gerir materiais'],
    ['inventory.stock.read', 'Ver o estoque'],
    ['inventory.stock.adjust', 'Movimentar o estoque'],
    ['procurement.orders.read', 'Ver compras'],
    ['procurement.orders.manage', 'Gerir compras'],
    ['customers.read', 'Ver clientes'],
    ['customers.manage', 'Gerir clientes'],
    ['promotions.read', 'Ver promoções'],
    ['promotions.manage', 'Gerir promoções'],
    ['notifications.read', 'Ver notificações'],
    ['audit.read', 'Ver a auditoria'],
    ['storefront.content.read', 'Ver a vitrine'],
    ['storefront.content.manage', 'Gerir a vitrine'],
    ['storefront.settings.manage', 'Gerir configurações da vitrine'],
    ['shipping.read', 'Ver o frete'],
    ['shipping.manage', 'Gerir o frete'],
    ['sales.orders.read', 'Ver pedidos'],
    ['sales.orders.manage', 'Gerir pedidos'],
  ])('%s → %s', (key, label) => {
    expect(permissionLabel(key)).toBe(label)
  })

  it('cobre as 23 permissões rotuladas', () => {
    expect(Object.keys(PERMISSION_LABELS)).toHaveLength(23)
  })

  it('chave desconhecida volta como veio', () => {
    expect(permissionLabel('reports.read')).toBe('reports.read')
    expect(permissionLabel('toString')).toBe('toString')
  })
})
