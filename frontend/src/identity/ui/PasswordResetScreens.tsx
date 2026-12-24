'use client'

import type { ReactNode } from 'react'
import { pageTitleClass } from '../../shared/ui/styles'
import { BrandContent } from './BrandContent'
import { GateMessage } from './GateMessage'
import { PasswordResetConfirmForm } from './PasswordResetConfirmForm'
import { PasswordResetRequestForm } from './PasswordResetRequestForm'
import { brandClass } from './styles'

function PublicScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <GateMessage>
      <span className={brandClass}>
        <BrandContent />
      </span>
      <h1 className={pageTitleClass}>{title}</h1>
      {children}
    </GateMessage>
  )
}

export function PasswordResetRequestScreen() {
  return (
    <PublicScreen title="Recuperar senha">
      <PasswordResetRequestForm />
    </PublicScreen>
  )
}

export function PasswordResetConfirmScreen() {
  return (
    <PublicScreen title="Definir nova senha">
      <PasswordResetConfirmForm />
    </PublicScreen>
  )
}
