// Regras do formulário de nova senha, alinhadas a `POST /auth/password-reset/confirm`.

const TOKEN_LENGTH = 64
const MIN_PASSWORD_LENGTH = 12
const MAX_PASSWORD_LENGTH = 1024

/** O token chega por e-mail; espaços e quebras de linha da cópia são descartados. */
export function normalizeResetToken(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, '')
}

export interface PasswordResetInput {
  token: string
  newPassword: string
  confirmation: string
}

export type PasswordResetErrors = Partial<Record<keyof PasswordResetInput, string>>

export function validatePasswordReset(input: PasswordResetInput): PasswordResetErrors {
  const errors: PasswordResetErrors = {}
  if (normalizeResetToken(input.token).length !== TOKEN_LENGTH) {
    errors.token = 'Cole o token de 64 caracteres recebido por e-mail.'
  }
  if (input.newPassword.length < MIN_PASSWORD_LENGTH) {
    errors.newPassword = 'A nova senha precisa ter pelo menos 12 caracteres.'
  } else if (input.newPassword.length > MAX_PASSWORD_LENGTH) {
    errors.newPassword = 'A nova senha pode ter no máximo 1024 caracteres.'
  }
  if (input.confirmation !== input.newPassword) {
    errors.confirmation = 'As senhas não coincidem.'
  }
  return errors
}
