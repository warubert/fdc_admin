import type { Result } from '../../catalog/application/ports'
import type { RequestScope } from '../../identity/application/ports'
import type { AssignableRole, TeamMember } from '../domain/team'

export type { Result } from '../../catalog/application/ports'

export interface InvitationInput {
  readonly email: string
  readonly role: AssignableRole
}

export interface CreatedInvitation {
  readonly id: string
  /** Unix, em segundos. */
  readonly expiresAt: number
}

/** Porta para a API da equipe; nunca lança exceções para respostas HTTP ou rede. */
export interface TeamGateway {
  /** Membros ativos da loja ativa, na ordem do servidor. */
  list(signal?: AbortSignal): Promise<Result<TeamMember[]>>
  /** Define o papel. Nunca repetido. */
  changeRole(userId: string, role: AssignableRole): Promise<Result<void>>
  /** Cria o convite. Nunca repetido. */
  invite(input: InvitationInput): Promise<Result<CreatedInvitation>>
  /** Desativa a membership. Nunca repetido. */
  remove(userId: string): Promise<Result<void>>
}

export interface TeamDeps {
  teamGateway: TeamGateway
  requestScope: RequestScope
}
