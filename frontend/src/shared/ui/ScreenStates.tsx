import Link from 'next/link'
import type { ReactNode } from 'react'
import { CATALOG_MESSAGE_CLASS, MESSAGE_LINK_CLASS } from '../../catalog/ui/catalogStyles'
import { buttonClass, eyebrowClass, pageTitleClass } from './styles'

export function ScreenHeader({
  title,
  eyebrow = 'VITRINE',
  children,
}: {
  title: string
  /** Área da tela, acima do título. */
  eyebrow?: string
  children?: ReactNode
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-6">
      <div className="min-w-0">
        <p className={eyebrowClass}>{eyebrow}</p>
        <h1 className={`${pageTitleClass} wrap-anywhere`}>{title}</h1>
      </div>
      {children}
    </header>
  )
}

export function Loading({ text = 'Carregando…' }: { text?: string }) {
  return (
    <p className={CATALOG_MESSAGE_CLASS} role="status">
      {text}
    </p>
  )
}

export function LoadFailure({
  message,
  disabled,
  onRetry,
}: {
  message: string
  disabled?: boolean
  onRetry: () => void
}) {
  return (
    <div className={CATALOG_MESSAGE_CLASS}>
      <p role="alert">{message}</p>
      <button type="button" className={buttonClass()} disabled={disabled} onClick={onRetry}>
        Tentar de novo
      </button>
    </div>
  )
}

export function Missing({
  message,
  href,
  linkText,
}: {
  message: string
  href: string
  linkText: string
}) {
  return (
    <div className={CATALOG_MESSAGE_CLASS}>
      <p>{message}</p>
      <Link href={href} className={MESSAGE_LINK_CLASS}>
        {linkText}
      </Link>
    </div>
  )
}
