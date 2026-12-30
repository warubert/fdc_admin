'use client'

import {
  ChartColumn,
  FolderTree,
  LayoutGrid,
  Package,
  ShoppingBag,
  Store,
  TicketPercent,
  Truck,
  type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import { NotificationBell } from '../../notifications/ui/NotificationBell'
import { useAppSelector } from '../../store/hooks'
import { roleLabel } from '../domain/identity'
import { isAreaActive } from '../domain/navigation'
import { BrandContent } from './BrandContent'
import { LogoutButton } from './LogoutButton'
import { brandClass } from './styles'
import { TenantSwitcher } from './TenantSwitcher'
import { useConfirmDiscard, useHasUnsavedChanges } from './unsavedChangesContext'
import {
  selectActiveMembership,
  selectIdentity,
  selectIsRefreshingIdentity,
  selectNavigationAreas,
} from '../state/selectors'

const AREA_ICONS: Record<string, LucideIcon> = {
  overview: LayoutGrid,
  categories: FolderTree,
  products: Package,
  storefront: Store,
  shipping: Truck,
  orders: ShoppingBag,
  coupons: TicketPercent,
  salesMetrics: ChartColumn,
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const identity = useAppSelector(selectIdentity)
  const membership = useAppSelector(selectActiveMembership)
  const areas = useAppSelector(selectNavigationAreas)
  const refreshing = useAppSelector(selectIsRefreshingIdentity)
  const router = useRouter()
  const hasUnsavedChanges = useHasUnsavedChanges()
  const confirmDiscard = useConfirmDiscard()

  // Sair por um link do painel com um formulário sujo pede a confirmação antes de navegar.
  const guard = (href: string) => (event: { preventDefault: () => void }) => {
    if (!hasUnsavedChanges()) return
    event.preventDefault()
    void confirmDiscard().then((discard) => {
      if (discard) router.push(href)
    })
  }

  return (
    <div className="min-h-screen">
      <header className="flex min-h-15 flex-wrap items-center justify-between gap-2 border-b border-line bg-white px-4 py-2.5 sm:h-17 sm:flex-nowrap sm:px-8 sm:py-0">
        <Link
          className={brandClass}
          href="/"
          aria-label="FDC Admin, início"
          onNavigate={guard('/')}
        >
          <BrandContent />
        </Link>
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-4 gap-y-2 max-sm:w-full max-sm:justify-between">
          <TenantSwitcher />
          <span
            className="text-xs text-muted empty:hidden"
            data-testid="identity-refresh"
            aria-live="polite"
          >
            {refreshing ? 'Atualizando permissões…' : ''}
          </span>
          <div className="flex min-w-0 flex-col items-end text-xs max-sm:items-start">
            {identity && (
              <span className="max-w-40 truncate sm:max-w-55">{identity.user.email}</span>
            )}
            {membership && <span className="text-muted">{roleLabel(membership.role)}</span>}
          </div>
          <NotificationBell />
          <LogoutButton />
        </div>
      </header>
      <div className="sm:grid sm:min-h-[calc(100vh-68px)] sm:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="border-b border-line bg-white px-5 py-3 sm:border-r sm:border-b-0 sm:px-4 sm:py-[37px]">
          <span className="hidden px-3 text-[10px] font-bold text-faint sm:block">PAINEL</span>
          <nav aria-label="Navegação principal">
            {areas.map((area) => {
              const Icon = AREA_ICONS[area.id] ?? LayoutGrid
              return (
                <Link
                  key={area.id}
                  href={area.href}
                  className="inline-flex items-center gap-[11px] rounded-[5px] bg-brand-soft px-3 py-[11px] text-[13px] font-bold text-brand-ink no-underline sm:mt-[15px] sm:flex"
                  aria-current={isAreaActive(area, pathname) ? 'page' : undefined}
                  onNavigate={guard(area.href)}
                >
                  <Icon size={18} aria-hidden="true" />
                  {area.label}
                </Link>
              )
            })}
          </nav>
        </aside>
        <main className="min-w-0 bg-linear-to-b from-canvas to-canvas-end px-[22px] py-8 sm:px-14 sm:py-12">
          {children}
        </main>
      </div>
    </div>
  )
}
