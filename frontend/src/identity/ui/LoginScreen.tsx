'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect } from 'react'
import { pageTitleClass, textLinkClass } from '../../shared/ui/styles'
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

/** Avisos conhecidos de `?aviso=`; qualquer outro valor é ignorado. */
const URL_NOTICES: Readonly<Record<string, string>> = {
  'senha-redefinida': 'Senha redefinida. Entre com a nova senha.',
}

export function LoginScreen() {
  const router = useRouter()
  const params = useSearchParams()
  const returnTo = params.get('returnTo')
  const isAuthenticated = useAppSelector(selectIsAuthenticated)
  const endReason = useAppSelector(selectEndReason)
  const aviso = params.get('aviso')
  const urlNotice = aviso && Object.hasOwn(URL_NOTICES, aviso) ? URL_NOTICES[aviso] : undefined
  const notice = (endReason ? END_NOTICES[endReason] : undefined) ?? urlNotice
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
          <Link className={textLinkClass} href="/recuperar-senha">
            Esqueci minha senha
          </Link>
        </>
      )}
    </GateMessage>
  )
}
