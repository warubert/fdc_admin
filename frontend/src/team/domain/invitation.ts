// Convite para a equipe. Sem dependência de React, Next, Redux ou HTTP.
import type { AssignableRole } from './team'

export interface InvitationDraft {
  readonly email: string
  readonly role: AssignableRole | ''
}

export interface InvitationErrors {
  readonly email?: 'required' | 'invalid'
  readonly role?: 'required'
}

export type InvitationValidation =
  | { ok: true; value: { email: string; role: AssignableRole } }
  | { ok: false; errors: InvitationErrors }

const EMAIL_MAX_LENGTH = 254
// Só orienta o preenchimento; o servidor continua a autoridade (422).
const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateInvitation({ email, role }: InvitationDraft): InvitationValidation {
  const trimmed = email.trim()
  const emailError =
    trimmed === ''
      ? 'required'
      : trimmed.length > EMAIL_MAX_LENGTH || !EMAIL_FORMAT.test(trimmed)
        ? 'invalid'
        : undefined
  if (emailError || role === '') {
    return {
      ok: false,
      errors: {
        ...(emailError ? { email: emailError } : {}),
        ...(role === '' ? { role: 'required' as const } : {}),
      },
    }
  }
  return { ok: true, value: { email: trimmed, role } }
}

/** Data e hora da expiração (Unix, segundos) no fuso do navegador, ou no informado. */
export function formatExpiry(expiresAt: number, timeZone?: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(expiresAt * 1000))
}
