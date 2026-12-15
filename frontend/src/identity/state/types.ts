import type { Identity, IdentityError } from '../domain/types'

export type SessionEndReason = 'logout' | 'logout_unconfirmed' | 'expired' | 'revoked'

export interface SessionState {
  status: 'anonymous' | 'authenticating' | 'authenticated' | 'ending'
  /** Unix, em segundos. */
  expiresAt: number | null
  endReason: SessionEndReason | null
  loginError: IdentityError | null
  /** Epoch em milissegundos. */
  rateLimitedUntil: number | null
  /**
   * Restauração pelo cookie de refresh ao carregar a página (ADR-014): `pending` antes da
   * tentativa, `running` durante e `done` depois dela, de um login ou do fim da sessão.
   */
  restore: 'pending' | 'running' | 'done'
}

export interface TenantSwitchState {
  status: 'idle' | 'switching' | 'failed'
  targetTenantId: string | null
  error: IdentityError | null
}

export interface IdentityState {
  status: 'idle' | 'loading' | 'ready' | 'failed'
  identity: Identity | null
  error: IdentityError | null
  tenantSwitch: TenantSwitchState
  autoSelectAttempted: boolean
  refreshing: boolean
  tenantContextVersion: number
}

/** Parte do estado raiz que o domínio de identidade conhece. */
export interface IdentityRootState {
  session: SessionState
  identity: IdentityState
}
