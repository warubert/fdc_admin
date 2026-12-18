'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { buttonClass, overlayClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { enterAfterLogin } from '../application/thunks'
import {
  selectAutoSelectAttempted,
  selectIdentity,
  selectIdentityStatus,
  selectSessionStatus,
  selectTenantEntry,
  selectTenantSwitchStatus,
} from '../state/selectors'
import { GateLoading, GateMessage } from './GateMessage'
import { LogoutButton } from './LogoutButton'
import { NoTenantNotice } from './Notices'
import { TenantPicker } from './TenantPicker'
import { gateActionsClass, gateTextClass, gateTitleClass } from './styles'
import { useSessionRestore } from './useSessionRestore'

const noopSubscribe = () => () => {}

/** `false` no servidor e na hidratação; `true` depois, no navegador. */
function useIsClient() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  )
}

/**
 * Decide o que o painel mostra a partir da sessão e da identidade (contracts/ui-routes.md).
 * A sessão só existe no navegador, então nada aqui é decidido no servidor. Sem sessão em
 * memória, tenta primeiro restaurá-la pelo cookie de refresh; só então redireciona ao login.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const isClient = useIsClient()
  const router = useRouter()
  const dispatch = useAppDispatch()
  const sessionStatus = useAppSelector(selectSessionStatus)
  const identity = useAppSelector(selectIdentity)
  const identityStatus = useAppSelector(selectIdentityStatus)
  const entry = useAppSelector(selectTenantEntry)
  const switchStatus = useAppSelector(selectTenantSwitchStatus)
  const autoSelectAttempted = useAppSelector(selectAutoSelectAttempted)
  // Na recarga, a sessão pode ser restaurada pelo cookie de refresh antes de ir ao login.
  const restoring = useSessionRestore()

  useEffect(() => {
    if (sessionStatus !== 'anonymous' || restoring) return
    const current = window.location.pathname + window.location.search
    router.replace(`/login?returnTo=${encodeURIComponent(current)}`)
  }, [sessionStatus, restoring, router])

  if (!isClient || sessionStatus !== 'authenticated') return <GateLoading text="Carregando…" />

  if (!identity || !entry) {
    if (identityStatus === 'failed') {
      return (
        <GateMessage>
          <h1 className={gateTitleClass}>Não foi possível carregar sua conta.</h1>
          <p className={gateTextClass}>Verifique sua conexão e tente novamente.</p>
          <div className={gateActionsClass}>
            <button
              type="button"
              className={buttonClass({ variant: 'primary' })}
              onClick={() => void dispatch(enterAfterLogin())}
            >
              Tentar novamente
            </button>
            <LogoutButton />
          </div>
        </GateMessage>
      )
    }
    return <GateLoading text="Carregando sua conta…" />
  }

  const switching = switchStatus === 'switching'

  switch (entry.kind) {
    case 'none':
      return <NoTenantNotice />
    case 'active':
      // A chave é a loja ativa confirmada: a página não remonta numa recarga da identidade
      // nem durante a troca (fica inerte sob o bloqueio), mas remonta quando a nova loja é
      // confirmada, descartando estado local (formulários, filtros) da anterior (FR-017).
      return (
        <>
          <div key={entry.tenantId} className="contents" inert={switching}>
            {children}
          </div>
          {switching && (
            <div className={overlayClass} role="status" aria-busy="true">
              <p className="rounded-lg bg-white px-6 py-4 font-bold">Trocando de loja…</p>
            </div>
          )}
        </>
      )
    case 'auto':
      if (switching) return <GateLoading text="Abrindo sua loja…" />
      // Seleção já tentada ou troca recusada/falha: o seletor mostra o motivo e permite sair.
      if (autoSelectAttempted || switchStatus === 'failed') return <TenantPicker />
      // A seleção automática é disparada em seguida por enterAfterLogin ou handleForbidden.
      return <GateLoading text="Abrindo sua loja…" />
    case 'choose':
      return <TenantPicker />
  }
}
