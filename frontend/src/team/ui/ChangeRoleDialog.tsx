'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass, formErrorClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { changeMemberRole } from '../application/teamThunks'
import { isAssignableRole, type AssignableRole, type TeamMember } from '../domain/team'
import { selectCanManageTeam } from '../state/teamSelectors'
import { RoleSelect } from './RoleSelect'
import { teamErrorMessage } from './teamMessages'

export interface ChangeRoleDialogProps {
  member: TeamMember
  onClose: () => void
  onChanged: (role: AssignableRole) => void
  /** O membro já não faz parte da equipe. */
  onMemberGone: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Troca de papel: parte do papel atual e só envia ao confirmar. */
export function ChangeRoleDialog({
  member,
  onClose,
  onChanged,
  onMemberGone,
  returnFocusFallback,
}: ChangeRoleDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const initialRole = isAssignableRole(member.role) ? member.role : ''
  const [role, setRole] = useState<AssignableRole | ''>(initialRole)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const submittingRef = useRef(false)
  const selectRef = useRef<HTMLSelectElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  // Gestão retirada com o diálogo aberto (403): mantém a mensagem, sem permitir envio.
  const canManage = useAppSelector(selectCanManageTeam)

  // Após uma recusa, o foco volta ao envio (desabilitado durante a chamada) ou a "Cancelar".
  useEffect(() => {
    if (message) (canManage ? submitRef : cancelRef).current?.focus()
  }, [message, canManage])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || !canManage || role === '') return
    if (role === initialRole) {
      onClose()
      return
    }
    submittingRef.current = true
    setSubmitting(true)
    setMessage(null)
    const result = await dispatch(changeMemberRole({ userId: member.userId, role }))
    submittingRef.current = false
    setSubmitting(false)
    if (changeMemberRole.fulfilled.match(result)) {
      onChanged(role)
      return
    }
    // Resposta de outra loja ou de uma sessão encerrada: nada a mostrar aqui.
    if (result.meta.discarded || !result.payload) return
    const error = result.payload
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    if (error.kind === 'not_found') {
      onMemberGone()
      return
    }
    setMessage(teamErrorMessage('changeRole', error).text)
  }

  return (
    <Dialog
      title="Alterar papel"
      description={<strong className="wrap-anywhere">{member.email}</strong>}
      onRequestClose={() => {
        if (!submittingRef.current) onClose()
      }}
      initialFocusRef={selectRef}
      returnFocusFallback={returnFocusFallback}
    >
      <form className="flex flex-col gap-3.5" onSubmit={handleSubmit} aria-busy={submitting}>
        <RoleSelect value={role} onChange={setRole} selectRef={selectRef} />
        {message && (
          <p className={formErrorClass} role="alert">
            {message}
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
            {submitting ? 'Salvando…' : 'Salvar papel'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
