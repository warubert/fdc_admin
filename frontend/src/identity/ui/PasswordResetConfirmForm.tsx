'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  buttonClass,
  fieldClass,
  fieldErrorClass,
  fieldHintClass,
  formErrorClass,
  inputClass,
  labelClass,
  textLinkClass,
} from '../../shared/ui/styles'
import { useAppDispatch } from '../../store/hooks'
import { confirmPasswordReset } from '../application/passwordReset'
import {
  normalizeResetToken,
  validatePasswordReset,
  type PasswordResetErrors,
} from '../domain/passwordReset'
import type { IdentityError } from '../domain/types'
import { gateTextClass } from './styles'
import { useRateLimitCountdown } from './useRateLimitCountdown'

/** Destino depois da troca: o login mostra o aviso correspondente. */
export const PASSWORD_RESET_DONE_URL = '/login?aviso=senha-redefinida'

const MESSAGES: Record<Exclude<IdentityError['kind'], 'rate_limited' | 'unauthorized'>, string> = {
  validation: 'Verifique o token e a nova senha informados.',
  unavailable: 'Serviço temporariamente indisponível. Tente novamente em instantes.',
  network: 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
  unexpected: 'Não foi possível redefinir a senha. Tente novamente.',
  invalid_credentials: 'Não foi possível redefinir a senha. Tente novamente.',
  forbidden: 'Não foi possível redefinir a senha. Tente novamente.',
  not_found: 'Não foi possível redefinir a senha. Tente novamente.',
}

export function PasswordResetConfirmForm() {
  const dispatch = useAppDispatch()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [token, setToken] = useState(() => normalizeResetToken(params.get('token')))
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [fieldErrors, setFieldErrors] = useState<PasswordResetErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<IdentityError | null>(null)
  const [rateLimitedUntil, setRateLimitedUntil] = useState<number | null>(null)
  const remainingSeconds = useRateLimitCountdown(rateLimitedUntil)
  const inFlight = useRef(false)
  const alertRef = useRef<HTMLDivElement>(null)
  const tokenInUrl = params.has('token')

  // O token não fica no endereço (histórico, Referer): é lido uma vez e retirado da URL.
  useEffect(() => {
    if (tokenInUrl) router.replace(pathname)
  }, [tokenInUrl, pathname, router])

  useEffect(() => {
    if (error) alertRef.current?.focus()
  }, [error])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current || remainingSeconds > 0) return
    const errors = validatePasswordReset({ token, newPassword, confirmation })
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return
    inFlight.current = true
    setSubmitting(true)
    setError(null)
    try {
      const result = await dispatch(
        confirmPasswordReset({ token: normalizeResetToken(token), newPassword }),
      )
      if (result.ok) {
        router.replace(PASSWORD_RESET_DONE_URL)
        return
      }
      // As senhas não ficam na tela depois de uma tentativa recusada.
      setNewPassword('')
      setConfirmation('')
      if (result.error.kind === 'rate_limited') {
        setRateLimitedUntil(Date.now() + result.error.retryAfterSeconds * 1000)
      }
      setError(result.error)
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  let alert: ReactNode = null
  if (error?.kind === 'rate_limited') {
    if (remainingSeconds > 0) alert = `Muitas tentativas. Tente novamente em ${remainingSeconds} s.`
  } else if (error?.kind === 'unauthorized') {
    alert = (
      <>
        Token inválido ou expirado. Solicite um novo token.{' '}
        <Link className={textLinkClass} href="/recuperar-senha">
          Solicitar novo token
        </Link>
      </>
    )
  } else if (error) {
    alert = MESSAGES[error.kind]
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit} aria-busy={submitting} noValidate>
      <p className={gateTextClass}>
        Cole o token recebido por e-mail e escolha a nova senha. Ao concluir, as sessões abertas são
        encerradas.
      </p>
      <div className={fieldClass}>
        <label htmlFor="reset-token" className={labelClass}>
          Token recebido por e-mail
        </label>
        <input
          id="reset-token"
          className={`${inputClass} font-mono`}
          name="token"
          type="text"
          autoComplete="one-time-code"
          spellCheck={false}
          value={token}
          aria-invalid={fieldErrors.token ? true : undefined}
          aria-describedby={fieldErrors.token ? 'reset-token-error' : undefined}
          onChange={(event) => setToken(normalizeResetToken(event.target.value))}
        />
        {fieldErrors.token && (
          <p id="reset-token-error" className={fieldErrorClass}>
            {fieldErrors.token}
          </p>
        )}
      </div>
      <div className={fieldClass}>
        <label htmlFor="reset-new-password" className={labelClass}>
          Nova senha
        </label>
        <input
          id="reset-new-password"
          className={inputClass}
          name="new-password"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          aria-invalid={fieldErrors.newPassword ? true : undefined}
          aria-describedby={
            fieldErrors.newPassword ? 'reset-new-password-error' : 'reset-new-password-hint'
          }
          onChange={(event) => setNewPassword(event.target.value)}
        />
        {fieldErrors.newPassword ? (
          <p id="reset-new-password-error" className={fieldErrorClass}>
            {fieldErrors.newPassword}
          </p>
        ) : (
          <p id="reset-new-password-hint" className={fieldHintClass}>
            Pelo menos 12 caracteres.
          </p>
        )}
      </div>
      <div className={fieldClass}>
        <label htmlFor="reset-confirmation" className={labelClass}>
          Confirme a nova senha
        </label>
        <input
          id="reset-confirmation"
          className={inputClass}
          name="confirmation"
          type="password"
          autoComplete="new-password"
          value={confirmation}
          aria-invalid={fieldErrors.confirmation ? true : undefined}
          aria-describedby={fieldErrors.confirmation ? 'reset-confirmation-error' : undefined}
          onChange={(event) => setConfirmation(event.target.value)}
        />
        {fieldErrors.confirmation && (
          <p id="reset-confirmation-error" className={fieldErrorClass}>
            {fieldErrors.confirmation}
          </p>
        )}
      </div>
      {alert && (
        <div ref={alertRef} className={formErrorClass} role="alert" tabIndex={-1}>
          {alert}
        </div>
      )}
      <button
        className={buttonClass({ variant: 'primary' })}
        type="submit"
        disabled={submitting || remainingSeconds > 0}
      >
        {submitting ? 'Redefinindo…' : 'Redefinir senha'}
      </button>
      <Link className={textLinkClass} href="/login">
        Voltar ao login
      </Link>
    </form>
  )
}
