import { describe, expect, it } from 'vitest'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import { loadTeam } from '../application/teamThunks'
import { member } from '../application/testing/fakeTeamGateway'
import { initialTeamState, teamSlice } from './teamSlice'

const reducer = teamSlice.reducer
const members = [member()]

const pending = (requestId: string, state = initialTeamState) =>
  reducer(state, loadTeam.pending(requestId))
const ready = () => reducer(pending('r1'), loadTeam.fulfilled(members, 'r1'))
const rejected = (requestId: string, discarded: boolean, state = pending('r1')) =>
  reducer(state, {
    type: loadTeam.rejected.type,
    payload: { kind: 'network' },
    meta: { requestId, discarded },
  })

describe('slice team', () => {
  it('pending mantém os itens na recarga', () => {
    const state = pending('r2', ready())
    expect(state.list).toMatchObject({ status: 'loading', requestId: 'r2', items: members })
  })

  it('fulfilled do último pedido deixa a lista pronta', () => {
    expect(ready().list).toMatchObject({ status: 'ready', items: members, error: null })
  })

  it('ignora respostas de pedidos anteriores', () => {
    const state = pending('r2')
    expect(reducer(state, loadTeam.fulfilled(members, 'r1'))).toEqual(state)
    expect(rejected('r1', false, state)).toEqual(state)
  })

  it('falha guarda o erro; descarte é ignorado', () => {
    expect(rejected('r1', false).list).toMatchObject({
      status: 'failed',
      error: { kind: 'network' },
    })
    expect(rejected('r1', true).list.status).toBe('loading')
  })

  it.each([
    ['troca de loja', tenantContextReset({ reason: 'switch' })],
    ['fim da sessão', sessionEnded({ reason: 'logout' })],
  ])('%s zera a lista', (_, action) => {
    expect(reducer(ready(), action)).toEqual(initialTeamState)
  })
})
