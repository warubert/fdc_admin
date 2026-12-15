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
