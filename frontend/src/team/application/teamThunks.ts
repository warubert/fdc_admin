import { catalogThunkCreator, DISCARDED, settle } from '../../catalog/application/catalogThunk'
import type { AssignableRole, TeamMember } from '../domain/team'
import type { CreatedInvitation, InvitationInput, TeamDeps } from './ports'

// A consulta usa o sinal do escopo de requisições; mutações não recebem sinal e nunca são
// repetidas.

const createTeamThunk = catalogThunkCreator<TeamDeps>()

export const loadTeam = createTeamThunk<TeamMember[], void>('team/load', async (_, tools) => {
  const { extra, rejectWithValue, fulfillWithValue } = tools
  const outcome = await settle(tools, () => extra.teamGateway.list(extra.requestScope.signal()))
  if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
  if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  return fulfillWithValue(outcome.result.value)
})

export const changeMemberRole = createTeamThunk<void, { userId: string; role: AssignableRole }>(
  'team/changeRole',
  async ({ userId, role }, tools) => {
    const { extra, rejectWithValue } = tools
    const outcome = await settle(tools, () => extra.teamGateway.changeRole(userId, role))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  },
)

export const inviteMember = createTeamThunk<CreatedInvitation, InvitationInput>(
  'team/invite',
  async (input, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const outcome = await settle(tools, () => extra.teamGateway.invite(input))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(outcome.result.value)
  },
)

export const removeMember = createTeamThunk<void, { userId: string }>(
  'team/remove',
  async ({ userId }, tools) => {
    const { extra, rejectWithValue } = tools
    const outcome = await settle(tools, () => extra.teamGateway.remove(userId))
    if (outcome.discarded) return rejectWithValue(DISCARDED, { discarded: true })
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
  },
)
