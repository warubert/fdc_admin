import { createApiClients, createAuthorizedClient } from '../../api/client'
import type { paths as IdentityPaths } from '../../api/generated/identity'
import { toIdentity } from '../domain/identity'
import { parseRetryAfter } from '../domain/rateLimit'
import type { Identity, IdentityDto, IdentityError, Role } from '../domain/types'
import type { CredentialStore, IdentityGateway, LoginSuccess, Result } from '../application/ports'

export interface HttpIdentityGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  /** Exclusão mútua entre abas para a renovação; padrão: `navigator.locks`, se existir. */
  lock?: LockRunner
  fetch?: typeof fetch
}

/** Executa `run` com o lock `name` adquirido. */
export type LockRunner = <T>(name: string, run: () => Promise<T>) => Promise<T>

/**
 * Nome do lock da renovação. As abas compartilham o cookie de uso único; renovações
 * simultâneas seriam tratadas como reuso e revogariam a sessão (ADR-014).
 */
const REFRESH_LOCK = 'fdc-admin-session-refresh'

/** Web Locks API quando disponível; sem ela, apenas o single-flight da aba. */
const browserLock: LockRunner = (name, run) => {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  return locks ? (locks.request(name, run) as ReturnType<typeof run>) : run()
}

type ErrorKind = IdentityError['kind']
/** Status documentados por operação; qualquer outro vira `unexpected`. */
type StatusMap = Partial<Record<number, ErrorKind>>

const LOGIN_ERRORS: StatusMap = {
  401: 'invalid_credentials',
  422: 'validation',
  429: 'rate_limited',
  503: 'unavailable',
}
const LOGOUT_ERRORS: StatusMap = { 401: 'unauthorized' }
const REFRESH_ERRORS: StatusMap = { 401: 'unauthorized', 403: 'forbidden' }
/** Login, refresh e logout precisam do cookie HttpOnly de refresh (ADR-014). */
const WITH_REFRESH_COOKIE = { credentials: 'include' } as const
const GET_IDENTITY_ERRORS: StatusMap = { 401: 'unauthorized', 503: 'unavailable' }
const SELECT_TENANT_ERRORS: StatusMap = {
  401: 'unauthorized',
  403: 'forbidden',
  422: 'validation',
  503: 'unavailable',
}

const PASSWORD_RESET_ERRORS: StatusMap = {
  422: 'validation',
  429: 'rate_limited',
  503: 'unavailable',
}
/** O `401` da confirmação é token inválido ou expirado, nunca sessão: não renova. */
const PASSWORD_RESET_CONFIRM_ERRORS: StatusMap = { ...PASSWORD_RESET_ERRORS, 401: 'unauthorized' }

const ROLES: ReadonlySet<string> = new Set<Role>([
  'owner',
  'administrator',
  'catalog_manager',
  'materials_manager',
  'inventory_manager',
  'procurement_manager',
  'customer_manager',
  'production_manager',
  'auditor',
])

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string')

function isMembershipDto(value: unknown): value is IdentityDto['memberships'][number] {
  return (
    isRecord(value) &&
    typeof value.tenant_id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.slug === 'string' &&
    typeof value.is_owner === 'boolean' &&
    typeof value.role === 'string' &&
    ROLES.has(value.role) &&
    isStringArray(value.permissions)
  )
}

function isIdentityDto(value: unknown): value is IdentityDto {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.email === 'string' &&
    (value.active_tenant_id === null || typeof value.active_tenant_id === 'string') &&
    Array.isArray(value.memberships) &&
    value.memberships.every(isMembershipDto)
  )
}

function isLoginDto(value: unknown): value is { access_token: string; expires_at: number } {
  return (
    isRecord(value) &&
    typeof value.access_token === 'string' &&
    value.access_token.length > 0 &&
    typeof value.expires_at === 'number' &&
    Number.isFinite(value.expires_at)
  )
}

const failure = (error: IdentityError): { ok: false; error: IdentityError } => ({
  ok: false,
  error,
})
const UNEXPECTED = failure({ kind: 'unexpected' })

function errorFromResponse(response: Response, map: StatusMap) {
  const kind = map[response.status]
  if (!kind) return UNEXPECTED
  if (kind === 'rate_limited') {
    return failure({
      kind,
      retryAfterSeconds: parseRetryAfter(response.headers.get('Retry-After')),
    })
  }
  return failure({ kind })
}

function errorFromException(error: unknown) {
  // Cancelamento é descartado pelo thunk; falha de transporte do fetch é TypeError.
  if (error instanceof Error && error.name === 'AbortError') return UNEXPECTED
  if (error instanceof TypeError) return failure({ kind: 'network' })
  return UNEXPECTED
}

async function attempt<T>(run: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await run()
  } catch (error) {
    return errorFromException(error)
  }
}

function loginResult(data: unknown, response: Response, map: StatusMap): Result<LoginSuccess> {
  if (response.status !== 200) return errorFromResponse(response, map)
  if (!isLoginDto(data)) return UNEXPECTED
  return { ok: true, value: { accessToken: data.access_token, expiresAt: data.expires_at } }
}

function identityResult(data: unknown, response: Response, map: StatusMap): Result<Identity> {
  if (response.status !== 200) return errorFromResponse(response, map)
  return isIdentityDto(data) ? { ok: true, value: toIdentity(data) } : UNEXPECTED
}

export function createHttpIdentityGateway(options: HttpIdentityGatewayOptions): IdentityGateway {
  const publicClient = createApiClients(options.baseUrl, options.fetch).identity
  const client = createAuthorizedClient<IdentityPaths>(options)
  let refreshing: Promise<Result<LoginSuccess>> | null = null
  const lock = options.lock ?? browserLock

  const requestRefresh = () =>
    attempt(async () => {
      const { data, response } = await publicClient.POST('/api/v1/auth/refresh', {
        ...WITH_REFRESH_COOKIE,
      })
      return loginResult(data, response, REFRESH_ERRORS)
    })

  return {
    login: (input) =>
      attempt(async () => {
        const { data, response } = await publicClient.POST('/api/v1/auth/login', {
          body: { email: input.email, password: input.password },
          ...WITH_REFRESH_COOKIE,
        })
        return loginResult(data, response, LOGIN_ERRORS)
      }),

    logout: () =>
      attempt(async (): Promise<Result<void>> => {
        const { response } = await client.POST('/api/v1/auth/logout', { ...WITH_REFRESH_COOKIE })
        if (response.status === 204) return { ok: true, value: undefined }
        return errorFromResponse(response, LOGOUT_ERRORS)
      }),

    refresh: () => {
      refreshing ??= attempt(() => lock(REFRESH_LOCK, requestRefresh)).finally(() => {
        refreshing = null
      })
      return refreshing
    },

    getIdentity: (signal) =>
      attempt(async () => {
        const { data, response } = await client.GET('/api/v1/identity', { signal })
        return identityResult(data, response, GET_IDENTITY_ERRORS)
      }),

    selectTenant: (tenantId, signal) =>
      attempt(async () => {
        const { data, response } = await client.PUT('/api/v1/identity/tenant', {
          body: { tenant_id: tenantId },
          signal,
        })
        return identityResult(data, response, SELECT_TENANT_ERRORS)
      }),

    requestPasswordReset: (email) =>
      attempt(async (): Promise<Result<void>> => {
        const { response } = await publicClient.POST('/api/v1/auth/password-reset', {
          body: { email },
        })
        if (response.status === 202) return { ok: true, value: undefined }
        return errorFromResponse(response, PASSWORD_RESET_ERRORS)
      }),

    confirmPasswordReset: (input) =>
      attempt(async (): Promise<Result<void>> => {
        const { response } = await publicClient.POST('/api/v1/auth/password-reset/confirm', {
          body: { token: input.token, new_password: input.newPassword },
        })
        if (response.status === 204) return { ok: true, value: undefined }
        return errorFromResponse(response, PASSWORD_RESET_CONFIRM_ERRORS)
      }),
  }
}
