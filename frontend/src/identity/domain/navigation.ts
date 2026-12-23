import { hasPermission } from './identity'
import type { Membership } from './types'

export interface AdminArea {
  readonly id: string
  readonly label: string
  readonly href: string
  /** Permissão exigida para exibir a área; ausente, a área aparece com qualquer loja ativa. */
  readonly requiredPermission?: string
  /** A área aparece com ao menos uma destas permissões (usada quando `requiredPermission` falta). */
  readonly anyOfPermissions?: readonly string[]
  /**
   * A área aparece se o membro tiver todas as permissões de ao menos um dos conjuntos (usada
   * quando faltam `requiredPermission` e `anyOfPermissions`).
   */
  readonly anyOfPermissionSets?: readonly (readonly string[])[]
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
    id: 'resources',
    label: 'Recursos',
    href: '/recursos',
    anyOfPermissions: ['resources.read', 'resources.employees.read'],
  },
  {
    id: 'costs',
    label: 'Custos',
    href: '/custos',
    anyOfPermissionSets: [['costing.read'], ['inventory.costs.read', 'inventory.stock.read']],
  },
  {
    id: 'production',
    label: 'Produção',
    href: '/producao',
    requiredPermission: 'production.read',
  },
]

/** Orienta a navegação pelas permissões; a decisão final é do backend. */
export function navigationAreas(
  membership: Membership,
  areas: readonly AdminArea[] = ADMIN_AREAS,
): AdminArea[] {
  return areas.filter((area) => {
    if (area.requiredPermission) return hasPermission(membership, area.requiredPermission)
    if (area.anyOfPermissions) {
      return area.anyOfPermissions.some((permission) => hasPermission(membership, permission))
    }
    if (area.anyOfPermissionSets) {
      return area.anyOfPermissionSets.some((set) =>
        set.every((permission) => hasPermission(membership, permission)),
      )
    }
    return true
  })
}

/**
 * A área corresponde ao endereço atual: a própria rota e as sub-rotas (`/produtos/{id}`); a
 * raiz ("Visão geral") só na correspondência exata.
 */
export function isAreaActive(area: AdminArea, pathname: string): boolean {
  if (area.href === '/') return pathname === '/'
  return pathname === area.href || pathname.startsWith(`${area.href}/`)
}
