'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { Dialog } from '../../shared/ui/Dialog'
import {
  buttonClass,
  dialogActionsClass,
  fieldClass,
  fieldErrorClass,
  formErrorClass,
  inputClass,
  labelClass,
} from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { inviteMember } from '../application/teamThunks'
import { validateInvitation, type InvitationErrors } from '../domain/invitation'
import type { AssignableRole } from '../domain/team'
import { selectCanManageTeam } from '../state/teamSelectors'
import { RoleSelect } from './RoleSelect'
import { EMAIL_ERRORS, ROLE_REQUIRED, teamErrorMessage, type TeamMessage } from './teamMessages'

export interface InviteMemberDialogProps {
  onClose: () => void
  onInvited: (invitation: { email: string; expiresAt: number }) => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Convite por e-mail e papel; o rascunho e os erros ficam no componente, fora do store. */
export function InviteMemberDialog({
  onClose,
  onInvited,
  returnFocusFallback,
}: InviteMemberDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<AssignableRole | ''>('')
  const [errors, setErrors] = useState<InvitationErrors>({})
  const [message, setMessage] = useState<TeamMessage | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const emailRef = useRef<HTMLInputElement>(null)
  const roleRef = useRef<HTMLSelectElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  // Gestão retirada com o diálogo aberto (403): mantém dados e mensagem, sem permitir envio.
  const canManage = useAppSelector(selectCanManageTeam)
  const emailId = useId()
  const emailErrorId = useId()

  // Após uma recusa, o foco vai ao campo com erro, ao envio ou a "Cancelar".
  useEffect(() => {
    if (!message) return
    const target = !canManage ? cancelRef : message.field === 'email' ? emailRef : submitRef
    target.current?.focus()
  }, [message, canManage])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canManage) return
    const validation = validateInvitation({ email, role })
    if (!validation.ok) {
      setErrors(validation.errors)
      setMessage(null)
      const target = validation.errors.email ? emailRef : roleRef
      target.current?.focus()
      return
    }
    setErrors({})
    setMessage(null)
    submittingRef.current = true
    setSubmitting(true)
    const result = await dispatch(inviteMember(validation.value))
    submittingRef.current = false
    setSubmitting(false)
    if (inviteMember.fulfilled.match(result)) {
      onInvited({ email: validation.value.email, expiresAt: result.payload.expiresAt })
      return
    }
    // Resposta de outra loja ou de uma sessão encerrada: nada a mostrar aqui.
    if (result.meta.discarded || !result.payload) return
    const error = result.payload
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    setMessage(teamErrorMessage('invite', error))
  }

  const emailError = errors.email
    ? EMAIL_ERRORS[errors.email]
    : message?.field === 'email'
      ? message.text
      : null

  return (
    <Dialog
      title="Convidar membro"
      onRequestClose={() => {
        if (!submittingRef.current) onClose()
      }}
      initialFocusRef={emailRef}
      returnFocusFallback={returnFocusFallback}
      size="lg"
    >
      <form
        className="flex flex-col gap-3.5"
        onSubmit={handleSubmit}
        aria-busy={submitting}
        noValidate
      >
        <div className={fieldClass}>
          <label htmlFor={emailId} className={labelClass}>
            E-mail
          </label>
          <input
            ref={emailRef}
            id={emailId}
            className={inputClass}
            type="email"
            autoComplete="off"
            value={email}
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? emailErrorId : undefined}
            onChange={(event) => setEmail(event.target.value)}
          />
          {emailError && (
            <p id={emailErrorId} className={fieldErrorClass}>
              {emailError}
            </p>
          )}
        </div>
        <RoleSelect
          value={role}
          onChange={setRole}
          placeholder="Selecione um papel"
          error={errors.role ? ROLE_REQUIRED : undefined}
          selectRef={roleRef}
        />
        {message && !message.field && (
          <p className={formErrorClass} role="alert">
            {message.text}
          </p>
        )}
        <div className={dialogActionsClass}>
          <button
            ref={cancelRef}
            type="button"
            className={buttonClass()}
            disabled={submitting}
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            ref={submitRef}
            type="submit"
            className={buttonClass({ variant: 'primary' })}
            disabled={submitting || !canManage}
          >
            {submitting ? 'Enviando…' : 'Enviar convite'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
