// Textos da área de equipe por operação e erro (contracts/ui-routes.md).
import type { CatalogError, CatalogErrorKind } from '../../catalog/domain/category'

export type TeamOperation = 'list' | 'changeRole' | 'invite' | 'remove'

export interface TeamMessage {
  text: string
  /** Campo ao qual a mensagem se refere; ausente, é geral. */
  field?: 'email'
}

const UNAVAILABLE = 'Serviço temporariamente indisponível. Tente novamente em instantes.'
const CONNECTION = 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.'
const SESSION = 'Não foi possível confirmar sua sessão. Envie novamente.'
const UNCERTAIN =
  'Não foi possível confirmar se a alteração foi feita. Confira a lista antes de tentar de novo.'

export const MEMBER_GONE = 'Este membro não faz mais parte da equipe.'

export const EMAIL_ERRORS = {
  required: 'Informe o e-mail.',
  invalid: 'Informe um e-mail válido.',
} as const

export const ROLE_REQUIRED = 'Escolha um papel.'

export const memberRemovedMessage = (email: string) => `${email} foi removido da equipe.`

const removeRefusedMessage = (email: string) =>
  `Não foi possível remover ${email}. A lista foi atualizada.`

export const invitationSentMessage = (email: string, expiry: string) =>
  `Convite enviado para ${email}. Ele vale até ${expiry}.`

export const roleChangedMessage = (email: string, role: string) =>
  `Papel de ${email} alterado para ${role}.`

const MESSAGES: Record<
  TeamOperation,
  { fallback: string; byKind: Partial<Record<CatalogErrorKind, string>> }
> = {
  list: {
    fallback: 'Não foi possível carregar a equipe.',
    byKind: {
      forbidden: 'Você não tem permissão para ver a equipe desta loja.',
      unavailable: UNAVAILABLE,
      network: CONNECTION,
      unexpected: CONNECTION,
    },
  },
  changeRole: {
    fallback: UNCERTAIN,
    byKind: {
      forbidden: 'Você não tem permissão para alterar este membro.',
      not_found: MEMBER_GONE,
      validation: 'Este papel não pode ser atribuído.',
      unauthorized: SESSION,
      unavailable: UNAVAILABLE,
    },
  },
  invite: {
    fallback:
      'Não foi possível confirmar se o convite foi enviado. Confira a lista antes de tentar de novo.',
    byKind: {
      conflict: 'Esta pessoa já faz parte da equipe.',
      validation: 'Não foi possível enviar. Verifique o e-mail e o papel.',
      unavailable: 'O envio de convites não está disponível agora. Tente novamente mais tarde.',
      forbidden: 'Você não tem permissão para convidar membros.',
      unauthorized: SESSION,
    },
  },
  remove: {
    fallback: UNCERTAIN,
    byKind: {
      unauthorized: SESSION,
      unavailable: UNAVAILABLE,
    },
  },
}

export function teamErrorMessage(
  operation: TeamOperation,
  error: CatalogError,
  { email = '' }: { email?: string } = {},
): TeamMessage {
  // A recusa da remoção cita o membro: a mensagem vai para a página, já sem o diálogo.
  if (operation === 'remove' && error.kind === 'forbidden') {
    return { text: removeRefusedMessage(email) }
  }
  const { byKind, fallback } = MESSAGES[operation]
  const text = byKind[error.kind] ?? fallback
  return operation === 'invite' && error.kind === 'conflict' ? { text, field: 'email' } : { text }
}
