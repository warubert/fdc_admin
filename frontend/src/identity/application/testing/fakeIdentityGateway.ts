// Apenas para testes: gateway configurável por resposta, com registro de chamadas.
import type { Identity, IdentityError, Membership } from '../../domain/types'
import type { IdentityGateway, LoginSuccess, Result } from '../ports'

type Responder<A extends unknown[], T> =
  Result<T> | Promise<Result<T>> | ((...args: A) => Result<T> | Promise<Result<T>>)

export interface FakeResponses {
  login: Responder<[{ email: string; password: string }], LoginSuccess>
  logout: Responder<[], void>
  refresh: Responder<[], LoginSuccess>
  getIdentity: Responder<[AbortSignal | undefined], Identity>
  selectTenant: Responder<[string, AbortSignal | undefined], Identity>
  requestPasswordReset: Responder<[string], void>
  confirmPasswordReset: Responder<[{ token: string; newPassword: string }], void>
}

export interface FakeIdentityGateway extends IdentityGateway {
  calls: {
    login: { email: string; password: string }[]
    logout: number
    refresh: number
    getIdentity: (AbortSignal | undefined)[]
    selectTenant: { tenantId: string; signal: AbortSignal | undefined }[]
    requestPasswordReset: string[]
    confirmPasswordReset: { token: string; newPassword: string }[]
  }
  respond<K extends keyof FakeResponses>(method: K, responder: FakeResponses[K]): void
}

export const ok = <T>(value: T): Result<T> => ({ ok: true, value })
export const fail = (error: IdentityError): Result<never> => ({ ok: false, error })

export function membership(overrides: Partial<Membership> = {}): Membership {
  return {
    tenantId: 'tenant-a',
    name: 'Loja Alfa',
    slug: 'loja-alfa',
    isOwner: true,
    role: 'owner',
    permissions: [],
    ...overrides,
  }
}

export function buildIdentity(overrides: Partial<Identity> = {}): Identity {
  return {
    user: { id: 'user-1', email: 'pessoa@example.test' },
    memberships: [membership()],
    activeTenantId: null,
    ...overrides,
  }
}

/** Duas lojas: Alfa (proprietário) e Beta (auditor). */
export function twoTenantIdentity(activeTenantId: string | null = null): Identity {
  return buildIdentity({
    activeTenantId,
    memberships: [
      membership(),
      membership({
        tenantId: 'tenant-b',
        name: 'Loja Beta',
        slug: 'loja-beta',
        isOwner: false,
        role: 'auditor',
      }),
    ],
  })
}

export const FAKE_TOKEN = 'fake-access-token'
export const RENEWED_TOKEN = 'renewed-access-token'
/** Expiração distante (Unix, segundos). */
export const FAR_FUTURE = 4_102_444_800

export function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

function run<A extends unknown[], T>(responder: Responder<A, T>, args: A) {
  return Promise.resolve(typeof responder === 'function' ? responder(...args) : responder)
}

export function createFakeIdentityGateway(
  responses: Partial<FakeResponses> = {},
): FakeIdentityGateway {
  const current: FakeResponses = {
    login: ok({ accessToken: FAKE_TOKEN, expiresAt: FAR_FUTURE }),
    logout: ok(undefined),
    // Sem cookie de refresh por padrão: a restauração no carregamento falha.
    refresh: fail({ kind: 'unauthorized' }),
    getIdentity: ok(buildIdentity()),
    selectTenant: (tenantId) => ok({ ...buildIdentity(), activeTenantId: tenantId }),
    requestPasswordReset: ok(undefined),
    confirmPasswordReset: ok(undefined),
    ...responses,
  }
  const calls: FakeIdentityGateway['calls'] = {
    login: [],
    logout: 0,
    refresh: 0,
    getIdentity: [],
    selectTenant: [],
    requestPasswordReset: [],
    confirmPasswordReset: [],
  }

  return {
    calls,
    respond(method, responder) {
      current[method] = responder
    },
    login(input) {
      calls.login.push(input)
      return run(current.login, [input])
    },
    logout() {
      calls.logout += 1
      return run(current.logout, [])
    },
    refresh() {
      calls.refresh += 1
      return run(current.refresh, [])
    },
    getIdentity(signal) {
      calls.getIdentity.push(signal)
      return run(current.getIdentity, [signal])
    },
    selectTenant(tenantId, signal) {
      calls.selectTenant.push({ tenantId, signal })
      return run(current.selectTenant, [tenantId, signal])
    },
    requestPasswordReset(email) {
      calls.requestPasswordReset.push(email)
      return run(current.requestPasswordReset, [email])
    },
    confirmPasswordReset(input) {
      calls.confirmPasswordReset.push(input)
      return run(current.confirmPasswordReset, [input])
    },
  }
}
