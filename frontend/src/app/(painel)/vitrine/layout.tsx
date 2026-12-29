import type { ReactNode } from 'react'
import { StorefrontAreaNav } from '../../../storefront/ui/StorefrontAreaNav'

export default function StorefrontLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <StorefrontAreaNav />
      {children}
    </>
  )
}
