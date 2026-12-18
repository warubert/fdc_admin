'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect } from 'react'
import { pageTitleClass } from '../../shared/ui/styles'
import { useAppSelector } from '../../store/hooks'
import { sanitizeReturnTo } from '../domain/returnTo'
import { selectEndReason, selectIsAuthenticated } from '../state/selectors'
import type { SessionEndReason } from '../state/types'
import { BrandContent } from './BrandContent'
import { GateMessage } from './GateMessage'
import { LoginForm } from './LoginForm'
import { brandClass, gateStatusClass } from './styles'
import { useSessionRestore } from './useSessionRestore'

const END_NOTICES: Partial<Record<SessionEndReason, string>> = {
  expired: 'Sua sessão terminou. Entre novamente.',
  revoked: 'Sua sessão terminou. Entre novamente.',
  logout_unconfirmed:
    'Você saiu, mas não foi possível confirmar o encerramento no servidor. A sessão pode continuar válida até expirar.',
}

export function LoginScreen() {
  const router = useRouter()
  const returnTo = useSearchParams().get('returnTo')
  const isAuthenticated = useAppSelector(selectIsAuthenticated)
  const endReason = useAppSelector(selectEndReason)
  const notice = endReason ? END_NOTICES[endReason] : undefined
  // Uma sessão restaurada pelo cookie de refresh segue direto para o destino.
  const restoring = useSessionRestore()

  useEffect(() => {
    if (isAuthenticated) router.replace(sanitizeReturnTo(returnTo))
  }, [isAuthenticated, returnTo, router])

  return (
    <GateMessage>
      <span className={brandClass}>
        <BrandContent />
      </span>
      <h1 className={pageTitleClass}>Entrar no painel</h1>
      {restoring ? (
        <p className={gateStatusClass} role="status" aria-busy="true">
          Verificando sua sessão…
        </p>
      ) : (
        <>
          {notice && (
            <p className="rounded-md bg-info-soft px-3.5 py-3 text-sm text-info-ink" role="status">
              {notice}
            </p>
          )}
          <LoginForm />
        </>
      )}
    </GateMessage>
  )
}
