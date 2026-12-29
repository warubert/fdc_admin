'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { selectIsSwitchingTenant, selectTenantContextVersion } from '../../identity/state/selectors'
import { useConfirmDiscard, useHasUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadStorefrontSettings } from '../application/settingsThunks'
import { selectCanReadStorefront } from '../state/storefrontSelectors'

const SECTIONS = [
  ['Produtos publicados', '/vitrine'],
  ['Informações', '/vitrine/informacoes'],
  ['Páginas', '/vitrine/paginas'],
  ['Banners', '/vitrine/banners'],
  ['Coleções', '/vitrine/colecoes'],
  ['Homepage', '/vitrine/homepage'],
  ['Configurações', '/vitrine/configuracoes'],
] as const

/** Seções da vitrine; também lê o fuso da loja uma vez por loja. */
export function StorefrontAreaNav() {
  const dispatch = useAppDispatch()
  const pathname = usePathname()
  const router = useRouter()
  const canRead = useAppSelector(selectCanReadStorefront)
  const switching = useAppSelector(selectIsSwitchingTenant)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  const hasUnsavedChanges = useHasUnsavedChanges()
  const confirmDiscard = useConfirmDiscard()

  useEffect(() => {
    if (canRead && !switching) void dispatch(loadStorefrontSettings())
  }, [canRead, switching, contextVersion, dispatch])

  if (!canRead) return null

  const guard = (href: string) => (event: { preventDefault: () => void }) => {
    if (!hasUnsavedChanges()) return
    event.preventDefault()
    void confirmDiscard().then((discard) => {
      if (discard) router.push(href)
    })
  }
  const active = (href: string) =>
    href === '/vitrine' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)

  return (
    <nav aria-label="Seções da vitrine" className="mb-6">
      <ul className="flex flex-wrap gap-1.5">
        {SECTIONS.map(([label, href]) => (
          <li key={href}>
            <Link
              href={href}
              className="inline-flex min-h-8 items-center rounded-full border border-line bg-white px-3 text-[13px] font-bold text-ink-soft no-underline aria-[current=page]:border-brand aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand-ink"
              aria-current={active(href) ? 'page' : undefined}
              onNavigate={guard(href)}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
