import type { Identity, IdentityError } from '../domain/types'

export type Result<T> = { ok: true; value: T } | { ok: false; error: IdentityError }

export interface LoginSuccess {
  accessToken: string
  /** Unix, em segundos. */
  expiresAt: number
}

/** Porta para a API de identidade; nunca lança exceções para respostas HTTP ou rede. */
export interface IdentityGateway {
  login(input: { email: string; password: string }): Promise<Result<LoginSuccess>>
  logout(): Promise<Result<void>>
  /**
   * Renova a sessão pelo cookie HttpOnly de refresh (ADR-014). Chamadas simultâneas
   * compartilham uma única requisição, pois o refresh token é de uso único.
   */
  refresh(): Promise<Result<LoginSuccess>>
  getIdentity(signal?: AbortSignal): Promise<Result<Identity>>
  selectTenant(tenantId: string, signal?: AbortSignal): Promise<Result<Identity>>
  /** Pede o e-mail de recuperação; o `202` não revela se a conta existe. */
  requestPasswordReset(email: string): Promise<Result<void>>
  /** Define a nova senha com o token do e-mail; o `401` indica token inválido ou expirado. */
  confirmPasswordReset(input: { token: string; newPassword: string }): Promise<Result<void>>
}

/** Token bearer somente em memória, fora do estado Redux. */
export interface CredentialStore {
  get(): string | null
  set(token: string): void
  clear(): void
}

/** Sinal de cancelamento das requisições do contexto (loja/sessão) atual. */
export interface RequestScope {
  signal(): AbortSignal
  abortAll(): void
}

export interface Clock {
  /** Epoch em milissegundos. */
  now(): number
}

export interface IdentityDeps {
  gateway: IdentityGateway
  credentials: CredentialStore
  requestScope: RequestScope
  clock: Clock
}
