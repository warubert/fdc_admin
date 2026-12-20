'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { selectActiveMembership } from '../../identity/state/selectors'
import { useAppSelector } from '../../store/hooks'
import { visibleSections } from '../domain/resourceAreas'
import { RESOURCES_NAV_CLASS, RESOURCES_NAV_LINK_CLASS } from './resourcesStyles'

/** Navegação interna da área: só as entradas que a permissão de leitura da loja libera. */
export function ResourcesNav() {
  const pathname = usePathname()
  const membership = useAppSelector(selectActiveMembership)
  const sections = membership ? visibleSections(membership) : []
  if (sections.length === 0) return null
  return (
    <nav aria-label="Recursos" className={RESOURCES_NAV_CLASS}>
      {sections.map((section) => {
        const current = pathname === section.href || pathname.startsWith(`${section.href}/`)
        return (
          <Link
            key={section.id}
            href={section.href}
            className={RESOURCES_NAV_LINK_CLASS}
            aria-current={current ? 'page' : undefined}
          >
            {section.label}
          </Link>
        )
      })}
    </nav>
  )
}
