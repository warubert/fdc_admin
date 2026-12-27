// Apenas para testes: gateway da equipe configurável por resposta, com registro de chamadas.
import type { CatalogError } from '../../../catalog/domain/category'
import type { AssignableRole, TeamMember } from '../../domain/team'
import type { InvitationInput, Result, TeamGateway } from '../ports'

type Responder<A extends unknown[], T> =
  Result<T> | Promise<Result<T>> | ((...args: A) => Result<T> | Promise<Result<T>>)

export interface FakeTeamResponses {
  list: Responder<[AbortSignal | undefined], TeamMember[]>
  changeRole: Responder<[string, AssignableRole], void>
  invite: Responder<[InvitationInput], { id: string; expiresAt: number }>
  remove: Responder<[string], void>
}

export interface FakeTeamGateway extends TeamGateway {
  calls: {
    list: (AbortSignal | undefined)[]
    changeRole: { userId: string; role: AssignableRole }[]
    invite: InvitationInput[]
    remove: string[]
  }
  respond<K extends keyof FakeTeamResponses>(method: K, responder: FakeTeamResponses[K]): void
}

export const okResult = <T>(value: T): Result<T> => ({ ok: true, value })
export const failResult = (kind: CatalogError['kind']): Result<never> => ({
  ok: false,
  error: { kind },
})

export function member(overrides: Partial<TeamMember> = {}): TeamMember {
  return {
    userId: 'user-2',
    email: 'membro@example.test',
    isOwner: false,
    role: 'catalog_manager',
    permissions: ['catalog.products.read', 'catalog.products.write'],
    ...overrides,
  }
}

/** Devolve as respostas em sequência; a última se repete. */
export function sequence<T>(...results: Result<T>[]) {
  let index = 0
  return () => results[Math.min(index++, results.length - 1)]
}

function run<A extends unknown[], T>(responder: Responder<A, T>, args: A) {
  return Promise.resolve(typeof responder === 'function' ? responder(...args) : responder)
}

export function createFakeTeamGateway(responses: Partial<FakeTeamResponses> = {}): FakeTeamGateway {
  const current: FakeTeamResponses = {
    list: okResult([]),
    changeRole: okResult(undefined),
    invite: okResult({ id: 'invitation-1', expiresAt: 1_800_000_000 }),
    remove: okResult(undefined),
    ...responses,
  }
  const calls: FakeTeamGateway['calls'] = { list: [], changeRole: [], invite: [], remove: [] }

  return {
    calls,
    respond(method, responder) {
      current[method] = responder
    },
    list(signal) {
      calls.list.push(signal)
      return run(current.list, [signal])
    },
    changeRole(userId, role) {
      calls.changeRole.push({ userId, role })
      return run(current.changeRole, [userId, role])
    },
    invite(input) {
      calls.invite.push(input)
      return run(current.invite, [input])
    },
    remove(userId) {
      calls.remove.push(userId)
      return run(current.remove, [userId])
    },
  }
}
