'use client'

import { FolderTree, LayoutGrid, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { useAppSelector } from '../../store/hooks'
import { roleLabel } from '../domain/identity'
import { LogoutButton } from './LogoutButton'
import { TenantSwitcher } from './TenantSwitcher'
import {
  selectActiveMembership,
  selectIdentity,
  selectIsRefreshingIdentity,
  selectNavigationAreas,
} from '../state/selectors'

const AREA_ICONS: Record<string, LucideIcon> = { overview: LayoutGrid, categories: FolderTree }

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const identity = useAppSelector(selectIdentity)
  const membership = useAppSelector(selectActiveMembership)
  const areas = useAppSelector(selectNavigationAreas)
  const refreshing = useAppSelector(selectIsRefreshingIdentity)

  return (
    <div className="workspace">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="FDC Admin, início">
          <span className="brand-mark" aria-hidden="true">
            f.
          </span>
          <span>
            FDC <span className="brand-light">Admin</span>
          </span>
        </Link>
        <div className="topbar-context">
          <TenantSwitcher />
          <span className="topbar-refresh" data-testid="identity-refresh" aria-live="polite">
            {refreshing ? 'Atualizando permissões…' : ''}
          </span>
          <div className="user-info">
            {identity && <span className="user-email">{identity.user.email}</span>}
            {membership && <span className="user-role">{roleLabel(membership.role)}</span>}
          </div>
          <LogoutButton />
        </div>
      </header>
      <div className="workspace-body">
        <aside className="sidebar">
          <span className="sidebar-label">PAINEL</span>
          <nav aria-label="Navegação principal">
            {areas.map((area) => {
              const Icon = AREA_ICONS[area.id] ?? LayoutGrid
              return (
                <Link
                  key={area.id}
                  href={area.href}
                  className="nav-item"
                  aria-current={pathname === area.href ? 'page' : undefined}
                >
                  <Icon size={18} aria-hidden="true" />
                  {area.label}
                </Link>
              )
            })}
          </nav>
        </aside>
        <main className="main-content">{children}</main>
      </div>
    </div>
  )
}
