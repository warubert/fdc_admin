import { createAuthorizedClient } from '../../api/client'
import type { components, paths as IdentityPaths } from '../../api/generated/identity'
import {
  attempt,
  COMMON_ERRORS,
  errorFrom,
  failure,
  isRecord,
  noContent,
  type StatusMap,
} from '../../catalog/infrastructure/catalogHttp'
import type { CredentialStore } from '../../identity/application/ports'
import type { Role } from '../../identity/domain/types'
import { isAssignableRole, type TeamMember } from '../domain/team'
import type { CreatedInvitation, Result, TeamGateway } from '../application/ports'

export interface HttpTeamGatewayOptions {
  baseUrl: string
  credentials: CredentialStore
  onUnauthorized: () => Promise<boolean>
  fetch?: typeof fetch
}

type TeamMemberDto = components['schemas']['TeamMember']

const LIST_ERRORS: StatusMap = COMMON_ERRORS
const CHANGE_ROLE_ERRORS: StatusMap = { ...COMMON_ERRORS, 404: 'not_found', 422: 'validation' }
const INVITE_ERRORS: StatusMap = { ...COMMON_ERRORS, 409: 'conflict', 422: 'validation' }
const REMOVE_ERRORS: StatusMap = COMMON_ERRORS

const TEAM = '/api/v1/identity/team'
const MEMBER = '/api/v1/identity/team/{user_id}'
const MEMBER_ROLE = '/api/v1/identity/team/{user_id}/role'
const INVITATIONS = '/api/v1/identity/invitations'

const isRole = (value: unknown): value is Role =>
  value === 'owner' || (typeof value === 'string' && isAssignableRole(value as Role))

function isMemberDto(value: unknown): value is TeamMemberDto {
  return (
    isRecord(value) &&
    typeof value.user_id === 'string' &&
    typeof value.email === 'string' &&
    typeof value.is_owner === 'boolean' &&
    isRole(value.role) &&
    Array.isArray(value.permissions) &&
    value.permissions.every((permission) => typeof permission === 'string')
  )
}

const toMember = (dto: TeamMemberDto): TeamMember => ({
  userId: dto.user_id,
  email: dto.email,
  isOwner: dto.is_owner,
  role: dto.role,
  permissions: [...dto.permissions],
})

/**
 * Gateway da equipe sobre o cliente tipado autenticado. Só a consulta é repetida após renovar
 * a sessão; nada é registrado em log.
 */
export function createHttpTeamGateway(options: HttpTeamGatewayOptions): TeamGateway {
  const client = createAuthorizedClient<IdentityPaths>(options)

  return {
    list: (signal) =>
      attempt(async (): Promise<Result<TeamMember[]>> => {
        const { data, response } = await client.GET(TEAM, { signal })
        if (response.status !== 200) return errorFrom(response, LIST_ERRORS)
        const body: unknown = data
        if (!Array.isArray(body) || !body.every(isMemberDto)) return failure({ kind: 'unexpected' })
        return { ok: true, value: body.map(toMember) }
      }),

    changeRole: (userId, role) =>
      attempt(async () => {
        const { response } = await client.PUT(MEMBER_ROLE, {
          params: { path: { user_id: userId } },
          body: { role },
        })
        return noContent(response, CHANGE_ROLE_ERRORS)
      }),

    invite: (input) =>
      attempt(async (): Promise<Result<CreatedInvitation>> => {
        const { data, response } = await client.POST(INVITATIONS, {
          body: { email: input.email, role: input.role },
        })
        if (response.status !== 202) return errorFrom(response, INVITE_ERRORS)
        const body: unknown = data
        if (!isRecord(body) || typeof body.id !== 'string' || typeof body.expires_at !== 'number')
          return failure({ kind: 'unexpected' })
        return { ok: true, value: { id: body.id, expiresAt: body.expires_at } }
      }),

    remove: (userId) =>
      attempt(async () => {
        const { response } = await client.DELETE(MEMBER, {
          params: { path: { user_id: userId } },
        })
        return noContent(response, REMOVE_ERRORS)
      }),
  }
}
