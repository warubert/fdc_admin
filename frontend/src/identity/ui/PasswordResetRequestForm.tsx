'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  buttonClass,
  fieldClass,
  formErrorClass,
  inputClass,
  labelClass,
  textLinkClass,
} from '../../shared/ui/styles'
import { useAppDispatch } from '../../store/hooks'
import { requestPasswordReset } from '../application/passwordReset'
import type { IdentityError } from '../domain/types'
import { gateTextClass } from './styles'
import { useRateLimitCountdown } from './useRateLimitCountdown'

const MESSAGES: Record<Exclude<IdentityError['kind'], 'rate_limited'>, string> = {
  validation: 'Informe um e-mail válido.',
  unavailable: 'O envio de e-mail está indisponível no momento. Tente novamente mais tarde.',
  network: 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
  unexpected: 'Não foi possível enviar a solicitação. Tente novamente.',
  invalid_credentials: 'Não foi possível enviar a solicitação. Tente novamente.',
  unauthorized: 'Não foi possível enviar a solicitação. Tente novamente.',
  forbidden: 'Não foi possível enviar a solicitação. Tente novamente.',
  not_found: 'Não foi possível enviar a solicitação. Tente novamente.',
}

export function PasswordResetRequestForm() {
  const dispatch = useAppDispatch()
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<IdentityError | null>(null)
  const [rateLimitedUntil, setRateLimitedUntil] = useState<number | null>(null)
  const remainingSeconds = useRateLimitCountdown(rateLimitedUntil)
  const inFlight = useRef(false)
  const alertRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (error) alertRef.current?.focus()
  }, [error])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current || remainingSeconds > 0) return
    inFlight.current = true
    setSubmitting(true)
    setError(null)
    try {
      const result = await dispatch(requestPasswordReset(email.trim()))
      if (result.ok) {
        setSent(true)
        return
      }
      if (result.error.kind === 'rate_limited') {
        setRateLimitedUntil(Date.now() + result.error.retryAfterSeconds * 1000)
      }
      setError(result.error)
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  const backToLogin = (
    <Link className={textLinkClass} href="/login">
      Voltar ao login
    </Link>
  )

  if (sent) {
    return (
      <div className="flex flex-col gap-4">
        <p className="rounded-md bg-info-soft px-3.5 py-3 text-sm text-info-ink" role="status">
          Se o e-mail estiver cadastrado, você receberá um token para redefinir a senha. O token
          vale por uma hora.
        </p>
        <Link className={buttonClass({ variant: 'primary' })} href="/redefinir-senha">
          Já tenho o token
        </Link>
        {backToLogin}
      </div>
    )
  }

  let message: string | null = null
  if (error?.kind === 'rate_limited') {
    if (remainingSeconds > 0)
      message = `Muitas tentativas. Tente novamente em ${remainingSeconds} s.`
  } else if (error) {
    message = MESSAGES[error.kind]
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit} aria-busy={submitting}>
      <p className={gateTextClass}>
        Informe o e-mail da sua conta. Enviaremos um token para você definir uma nova senha.
      </p>
      <div className={fieldClass}>
        <label htmlFor="reset-email" className={labelClass}>
          E-mail
        </label>
        <input
          id="reset-email"
          className={inputClass}
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      {message && (
        <p ref={alertRef} className={formErrorClass} role="alert" tabIndex={-1}>
          {message}
        </p>
      )}
      <button
        className={buttonClass({ variant: 'primary' })}
        type="submit"
        disabled={submitting || remainingSeconds > 0}
      >
        {submitting ? 'Enviando…' : 'Enviar token'}
      </button>
      {backToLogin}
    </form>
  )
}
