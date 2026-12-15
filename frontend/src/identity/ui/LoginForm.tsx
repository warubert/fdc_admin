'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { login } from '../application/thunks'
import type { IdentityError } from '../domain/types'
import { selectLoginError, selectRateLimitedUntil, selectSessionStatus } from '../state/selectors'

const LOGIN_MESSAGES: Record<Exclude<IdentityError['kind'], 'rate_limited'>, string> = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  validation: 'Verifique o e-mail e a senha informados.',
  unavailable: 'Serviço temporariamente indisponível. Tente novamente em instantes.',
  network: 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
  unexpected: 'Não foi possível entrar. Tente novamente.',
  unauthorized: 'Não foi possível entrar. Tente novamente.',
  forbidden: 'Não foi possível entrar. Tente novamente.',
  not_found: 'Não foi possível entrar. Tente novamente.',
}

const secondsUntil = (until: number | null, now: number) =>
  until === null ? 0 : Math.max(0, Math.ceil((until - now) / 1000))

/** Segundos restantes do bloqueio por `Retry-After`, atualizados a cada segundo. */
function useRateLimitCountdown(until: number | null) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (until === null) return
    const tick = () => {
      const current = Date.now()
      setNow(current)
      if (current >= until) clearInterval(timer)
    }
    const timer = setInterval(tick, 1000)
    tick()
    return () => clearInterval(timer)
  }, [until])

  return secondsUntil(until, now)
}

export function LoginForm() {
  const dispatch = useAppDispatch()
  const status = useAppSelector(selectSessionStatus)
  const error = useAppSelector(selectLoginError)
  const rateLimitedUntil = useAppSelector(selectRateLimitedUntil)
  const remainingSeconds = useRateLimitCountdown(rateLimitedUntil)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const inFlight = useRef(false)
  const alertRef = useRef<HTMLParagraphElement>(null)
  const submitting = status === 'authenticating'

  useEffect(() => {
    if (error) alertRef.current?.focus()
  }, [error])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting || inFlight.current) return
    if (rateLimitedUntil !== null && Date.now() < rateLimitedUntil) return
    inFlight.current = true
    const input = { email, password }
    // A senha não fica na tela depois de cada tentativa.
    setPassword('')
    try {
      await dispatch(login(input))
    } finally {
      inFlight.current = false
    }
  }

  let message: string | null = null
  if (error?.kind === 'rate_limited') {
    if (remainingSeconds > 0) {
      message = `Muitas tentativas. Tente novamente em ${remainingSeconds} s.`
    }
  } else if (error) {
    message = LOGIN_MESSAGES[error.kind]
  }
  const locked = remainingSeconds > 0

  return (
    <form className="login-form" onSubmit={handleSubmit} aria-busy={submitting}>
      <div className="field">
        <label htmlFor="login-email">E-mail</label>
        <input
          id="login-email"
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="login-password">Senha</label>
        <input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
      {message && (
        <p ref={alertRef} className="form-error" role="alert" tabIndex={-1}>
          {message}
        </p>
      )}
      <button className="button button-primary" type="submit" disabled={submitting || locked}>
        {submitting ? 'Entrando…' : 'Entrar'}
      </button>
    </form>
  )
}
