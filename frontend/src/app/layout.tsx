import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import StoreProvider from '../store/StoreProvider'
import './globals.css'

export const metadata: Metadata = { title: 'FDC Admin' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  )
}
