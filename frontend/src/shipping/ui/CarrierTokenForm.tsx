'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { MESSAGE_LINK_CLASS } from '../../catalog/ui/catalogStyles'
import { useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { isAmbiguous } from '../../shared/application/gatewayThunk'
import { errorText } from '../../shared/ui/errorText'
import {
  buttonClass,
  fieldClass,
  fieldErrorClass,
  fieldHintClass,
  inputClass,
  labelClass,
} from '../../shared/ui/styles'
import { useAction } from '../../shared/ui/useAction'
import { useAppDispatch } from '../../store/hooks'
import { connectCarrier } from '../application/shippingThunks'
import type { ShippingError } from '../domain/shippingSettings'
import { CARRIER_REASONS, TOKEN_CHECKING, TOKEN_REQUIRED } from './carrierMessages'
import { ROW_ACTIONS_CLASS } from './shippingStyles'

const INTEGRATIONS_URL = 'https://web.superfrete.com/#/integrations'
const SANDBOX_URL = 'https://sandbox.superfrete.com/#/integrations'

export interface CarrierTokenFormProps {
  canManage: boolean
  /** Já há uma conexão, que uma recusa não desfaz. */
  keepsConnection: boolean
  onSubmit: () => void
  onConnected: () => void
  onUncertain: () => void
  onCancel?: () => void
}

/** Um `422` sem código próprio só pode ser do token, o único campo enviado. */
const isTokenRefused = (error: ShippingError | null) =>
  error?.kind === 'validation' && error.reason !== 'carrier_origin_not_found'

/**
 * Conecta ou troca o token. O valor vive só neste componente, até a resposta: não vai para o
 * store, e o campo não tem `name`, para nunca aparecer num endereço.
 */
export function CarrierTokenForm({
  canManage,
  keepsConnection,
  onSubmit,
  onConnected,
  onUncertain,
  onCancel,
}: CarrierTokenFormProps) {
  const dispatch = useAppDispatch()
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [token, setToken] = useState('')
  const [missing, setMissing] = useState(false)
  const { busy, blocked, waiting, error, run, clear } = useAction<ShippingError>()
  useUnsavedChanges(token !== '')

  const refused = isTokenRefused(error)
  const message = missing
    ? TOKEN_REQUIRED
    : error &&
      [
        refused
          ? CARRIER_REASONS.carrier_token_invalid
          : errorText(error, CARRIER_REASONS, waiting),
        keepsConnection && (refused || error.reason) && 'A conexão anterior continua valendo.',
      ]
        .filter(Boolean)
        .join(' ')

  // Depois da resposta: durante o envio o campo está desabilitado e não recebe foco.
  useEffect(() => {
    if (refused || missing) inputRef.current?.focus()
  }, [refused, missing])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (blocked || !canManage) return
    onSubmit()
    const value = token.trim()
    setMissing(value === '')
    if (value === '') {
      clear()
      return
    }
    const result = await run(() => dispatch(connectCarrier({ token: () => value })))
    if (result.ok) {
      setToken('')
      onConnected()
      return
    }
    // Recusado: é preciso colar outro. Nas demais falhas, o mesmo token pode ser reenviado.
    if (isTokenRefused(result.error)) setToken('')
    if (isAmbiguous(result.error)) onUncertain()
  }

  return (
    <form className="flex flex-col gap-3" noValidate onSubmit={(event) => void handleSubmit(event)}>
      <div className={fieldClass}>
        <label htmlFor={id} className={labelClass}>
          Token do SuperFrete
        </label>
        {/* `new-password`: os navegadores ignoram `off` em campos de senha e preencheriam. */}
        <input
          ref={inputRef}
          id={id}
          type="password"
          className={inputClass}
          autoComplete="new-password"
          data-1p-ignore
          data-lpignore="true"
          spellCheck={false}
          value={token}
          disabled={busy || !canManage}
          aria-invalid={missing || refused || undefined}
          aria-describedby={message ? `${id}-erro ${id}-dica` : `${id}-dica`}
          onChange={(event) => {
            setToken(event.target.value)
            setMissing(false)
          }}
        />
        {message && (
          <p id={`${id}-erro`} className={fieldErrorClass} role="alert">
            {message}
          </p>
        )}
        <p id={`${id}-dica`} className={fieldHintClass}>
          Acesse{' '}
          <a
            href={INTEGRATIONS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={MESSAGE_LINK_CLASS}
          >
            {INTEGRATIONS_URL}
          </a>
          , clique em Integrar em Desenvolvedores, depois em Confirmar, e copie o token. Em ambiente
          de testes, use um token de{' '}
          <a
            href={SANDBOX_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={MESSAGE_LINK_CLASS}
          >
            {SANDBOX_URL}
          </a>
          .
        </p>
      </div>
      <p className="text-sm text-ink-soft empty:hidden" role="status">
        {busy ? TOKEN_CHECKING : ''}
      </p>
      <div className={ROW_ACTIONS_CLASS}>
        <button
          type="submit"
          className={buttonClass({ variant: 'primary' })}
          disabled={blocked || !canManage}
          aria-busy={busy || undefined}
        >
          {keepsConnection ? 'Salvar novo token' : 'Conectar'}
        </button>
        {onCancel && (
          <button type="button" className={buttonClass()} disabled={busy} onClick={onCancel}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  )
}
