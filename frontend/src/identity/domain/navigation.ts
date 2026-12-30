import { hasPermission } from './identity'
import type { Membership } from './types'

export interface AdminArea {
  readonly id: string
  readonly label: string
  readonly href: string
  /** Permissão exigida para exibir a área; ausente, a área aparece com qualquer loja ativa. */
  readonly requiredPermission?: string
}

/** Áreas do painel; cada etapa acrescenta as suas. */
export const ADMIN_AREAS: readonly AdminArea[] = [
  { id: 'overview', label: 'Visão geral', href: '/' },
  {
    id: 'categories',
    label: 'Categorias',
    href: '/categorias',
    requiredPermission: 'catalog.products.read',
  },
  {
    id: 'products',
    label: 'Produtos',
    href: '/produtos',
    requiredPermission: 'catalog.products.read',
  },
  {
    id: 'materials',
    label: 'Materiais',
    href: '/materiais',
    requiredPermission: 'materials.read',
  },
  {
    id: 'storefront',
    label: 'Vitrine',
    href: '/vitrine',
    requiredPermission: 'storefront.content.read',
  },
  { id: 'shipping', label: 'Frete', href: '/frete', requiredPermission: 'shipping.read' },
  { id: 'orders', label: 'Pedidos', href: '/pedidos', requiredPermission: 'sales.orders.read' },
  { id: 'coupons', label: 'Cupons', href: '/cupons', requiredPermission: 'promotions.read' },
  {
    id: 'salesMetrics',
    label: 'Indicadores',
    href: '/indicadores',
    requiredPermission: 'sales.orders.read',
  },
  { id: 'team', label: 'Equipe', href: '/equipe', requiredPermission: 'team.read' },
]

/** Orienta a navegação pelas permissões; a decisão final é do backend. */
export function navigationAreas(
  membership: Membership,
  areas: readonly AdminArea[] = ADMIN_AREAS,
): AdminArea[] {
  return areas.filter(
    (area) => !area.requiredPermission || hasPermission(membership, area.requiredPermission),
  )
}

/**
 * A área corresponde ao endereço atual: a própria rota e as sub-rotas (`/produtos/{id}`); a
 * raiz ("Visão geral") só na correspondência exata.
 */
export function isAreaActive(area: AdminArea, pathname: string): boolean {
  if (area.href === '/') return pathname === '/'
  return pathname === area.href || pathname.startsWith(`${area.href}/`)
}
