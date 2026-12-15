'use client'

import type { ReactNode } from 'react'
import { AdminShell } from '../../identity/ui/AdminShell'
import { SessionExpiryWatcher } from '../../identity/ui/SessionExpiryWatcher'
import { SessionGate } from '../../identity/ui/SessionGate'
import { UnsavedChangesProvider } from '../../identity/ui/UnsavedChanges'

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <UnsavedChangesProvider>
      <SessionExpiryWatcher />
      <SessionGate>
        <AdminShell>{children}</AdminShell>
      </SessionGate>
    </UnsavedChangesProvider>
  )
}
