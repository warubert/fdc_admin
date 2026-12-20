// Entradas internas da área "Recursos" e a permissão de leitura de cada uma.
import { hasPermission } from '../../identity/domain/identity'
import type { Membership } from '../../identity/domain/types'
import { EMPLOYEES_READ, RESOURCES_READ } from './resourcePermissions'

export interface ResourceSection {
  readonly id: 'centros' | 'maquinas' | 'funcoes' | 'colaboradores'
  readonly label: string
  readonly href: string
  readonly permission: string
}

export const RESOURCE_SECTIONS: readonly ResourceSection[] = [
  {
    id: 'centros',
    label: 'Centros de trabalho',
    href: '/recursos/centros',
    permission: RESOURCES_READ,
  },
  { id: 'maquinas', label: 'Máquinas', href: '/recursos/maquinas', permission: RESOURCES_READ },
  { id: 'funcoes', label: 'Funções', href: '/recursos/funcoes', permission: RESOURCES_READ },
  {
    id: 'colaboradores',
    label: 'Colaboradores',
    href: '/recursos/colaboradores',
    permission: EMPLOYEES_READ,
  },
]

export function visibleSections(membership: Membership): ResourceSection[] {
  return RESOURCE_SECTIONS.filter((section) => hasPermission(membership, section.permission))
}

export function firstVisibleSection(membership: Membership): ResourceSection | null {
  return visibleSections(membership)[0] ?? null
}
