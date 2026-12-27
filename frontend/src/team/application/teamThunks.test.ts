import { describe, expect, it } from 'vitest'
import {
  buildIdentity,
  createFakeIdentityGateway,
  deferred,
  membership,
  ok,
} from '../../identity/application/testing/fakeIdentityGateway'
import { login } from '../../identity/application/thunks'
import { tenantContextReset } from '../../identity/state/events'
import { makeStore } from '../../store/store'
import type { Result } from './ports'
import { changeMemberRole, inviteMember, loadTeam, removeMember } from './teamThunks'
import {
  createFakeTeamGateway,
  failResult,
  member,
  okResult,
  type FakeTeamGateway,
} from './testing/fakeTeamGateway'
import type { AppDispatch } from '../../store/store'

const identity = () =>
  buildIdentity({
    activeTenantId: 'tenant-a',
    memberships: [membership({ permissions: ['team.read', 'team.manage'] })],
  })

async function setup(teamGateway: FakeTeamGateway = createFakeTeamGateway()) {
  const gateway = createFakeIdentityGateway({ getIdentity: ok(identity()) })
  const store = makeStore({ gateway, teamGateway })
  await store.dispatch(login({ email: 'a@b.c', password: 'x' }))
  await new Promise((resolve) => setTimeout(resolve, 0))
  return { store, gateway, teamGateway }
}

const invite = { email: 'novo@example.test', role: 'auditor' } as const

const cases = [
  ['loadTeam', 'list', () => loadTeam()],
  ['changeMemberRole', 'changeRole', () => changeMemberRole({ userId: 'u2', role: 'auditor' })],
  ['inviteMember', 'invite', () => inviteMember(invite)],
  ['removeMember', 'remove', () => removeMember({ userId: 'u2' })],
] as const

/** União de thunks num despacho só: o tipo comum é o que os casos inspecionam. */
const dispatchCase = (dispatch: AppDispatch, thunk: (typeof cases)[number][2]) =>
  dispatch(thunk() as ReturnType<typeof loadTeam>)

describe('thunks da equipe', () => {
  it('resolvem com o valor da porta', async () => {
    const teamGateway = createFakeTeamGateway({
      list: okResult([member()]),
      invite: okResult({ id: 'i1', expiresAt: 10 }),
    })
    const { store } = await setup(teamGateway)
    expect((await store.dispatch(loadTeam())).payload).toEqual([member()])
    expect((await store.dispatch(inviteMember(invite))).payload).toEqual({
      id: 'i1',
      expiresAt: 10,
    })
    await store.dispatch(changeMemberRole({ userId: 'u2', role: 'auditor' }))
    await store.dispatch(removeMember({ userId: 'u3' }))
    expect(teamGateway.calls.changeRole).toEqual([{ userId: 'u2', role: 'auditor' }])
    expect(teamGateway.calls.invite).toEqual([invite])
    expect(teamGateway.calls.remove).toEqual(['u3'])
  })

  it('loadTeam usa o sinal do escopo de requisições', async () => {
    const { store, teamGateway } = await setup()
    await store.dispatch(loadTeam())
    expect(teamGateway.calls.list[0]).toBeInstanceOf(AbortSignal)
  })

  it.each(cases)('%s rejeita com o erro da porta', async (_, method, thunk) => {
    const teamGateway = createFakeTeamGateway()
    teamGateway.respond(method, failResult('unavailable'))
    const { store } = await setup(teamGateway)
    const action = await dispatchCase(store.dispatch, thunk)
    expect(action.payload).toEqual({ kind: 'unavailable' })
    expect(action.meta).toMatchObject({ discarded: false })
  })

  it.each(cases)('%s descarta a resposta após a troca de loja', async (_, method, thunk) => {
    const pending = deferred<Result<never>>()
    const teamGateway = createFakeTeamGateway()
    teamGateway.respond(method, () => pending.promise)
    const { store } = await setup(teamGateway)
    const running = dispatchCase(store.dispatch, thunk)
    store.dispatch(tenantContextReset({ reason: 'switch' }))
    pending.resolve(failResult('conflict'))
    expect((await running).meta).toMatchObject({ discarded: true })
  })

  it.each(cases)('%s recarrega as permissões em 403', async (_, method, thunk) => {
    const teamGateway = createFakeTeamGateway()
    teamGateway.respond(method, failResult('forbidden'))
    const { store, gateway } = await setup(teamGateway)
    const before = gateway.calls.getIdentity.length
    await dispatchCase(store.dispatch, thunk)
    expect(gateway.calls.getIdentity).toHaveLength(before + 1)
  })
})
