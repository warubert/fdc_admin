// Nomes em português das permissões informadas pelo servidor (research R5).

export const PERMISSION_LABELS: Readonly<Record<string, string>> = {
  'team.read': 'Ver a equipe',
  'team.manage': 'Gerir a equipe',
  'catalog.products.read': 'Ver o catálogo',
  'catalog.products.write': 'Editar o catálogo',
  'materials.read': 'Ver materiais',
  'materials.manage': 'Gerir materiais',
  'inventory.stock.read': 'Ver o estoque',
  'inventory.stock.adjust': 'Movimentar o estoque',
  'procurement.orders.read': 'Ver compras',
  'procurement.orders.manage': 'Gerir compras',
  'customers.read': 'Ver clientes',
  'customers.manage': 'Gerir clientes',
  'promotions.read': 'Ver promoções',
  'promotions.manage': 'Gerir promoções',
  'notifications.read': 'Ver notificações',
  'audit.read': 'Ver a auditoria',
  'storefront.content.read': 'Ver a vitrine',
  'storefront.content.manage': 'Gerir a vitrine',
  'storefront.settings.manage': 'Gerir configurações da vitrine',
  'shipping.read': 'Ver o frete',
  'shipping.manage': 'Gerir o frete',
  'sales.orders.read': 'Ver pedidos',
  'sales.orders.manage': 'Gerir pedidos',
}

/** Rótulo da permissão; uma desconhecida aparece com o identificador técnico. */
export function permissionLabel(key: string): string {
  return Object.hasOwn(PERMISSION_LABELS, key) ? PERMISSION_LABELS[key] : key
}
