'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect } from 'react'
import { useAppSelector } from '../../store/hooks'
import { sanitizeReturnTo } from '../domain/returnTo'
import { selectEndReason, selectIsAuthenticated } from '../state/selectors'
import type { SessionEndReason } from '../state/types'
import { LoginForm } from './LoginForm'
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
    <main className="login-page">
      <div className="login-card">
        <span className="brand">
          <span className="brand-mark" aria-hidden="true">
            f.
          </span>
          <span>
            FDC <span className="brand-light">Admin</span>
          </span>
        </span>
        <h1>Entrar no painel</h1>
        {restoring ? (
          <p className="gate-status" role="status" aria-busy="true">
            Verificando sua sessão…
          </p>
        ) : (
          <>
            {notice && (
              <p className="login-notice" role="status">
                {notice}
              </p>
            )}
            <LoginForm />
          </>
        )}
      </div>
    </main>
  )
}
