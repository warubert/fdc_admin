'use client'

import { useEffect, useRef, useState } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass, formErrorClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { removeMember } from '../application/teamThunks'
import type { TeamMember } from '../domain/team'
import { selectCanManageTeam } from '../state/teamSelectors'
import { teamErrorMessage } from './teamMessages'

export interface RemoveMemberDialogProps {
  member: TeamMember
  onClose: () => void
  onRemoved: () => void
  /** O servidor negou (`403`): a lista mostrada já não reflete o estado real. */
  onRefused: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** Confirmação de remoção com o e-mail do membro; um único envio por confirmação. */
export function RemoveMemberDialog({
  member,
  onClose,
  onRemoved,
  onRefused,
  returnFocusFallback,
}: RemoveMemberDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const submittingRef = useRef(false)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const canManage = useAppSelector(selectCanManageTeam)

  // Após uma falha, o foco volta ao botão de confirmar (desabilitado durante a chamada).
  useEffect(() => {
    if (message) (canManage ? confirmRef : cancelRef).current?.focus()
  }, [message, canManage])

  async function handleConfirm() {
    if (submittingRef.current || !canManage) return
    submittingRef.current = true
    setSubmitting(true)
    setMessage(null)
    const result = await dispatch(removeMember({ userId: member.userId }))
    submittingRef.current = false
    setSubmitting(false)
    if (removeMember.fulfilled.match(result)) {
      onRemoved()
      return
    }
    // Resposta de outra loja ou de uma sessão encerrada: nada a mostrar aqui.
    if (result.meta.discarded || !result.payload) return
    const error = result.payload
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    if (error.kind === 'forbidden') {
      onRefused()
      return
    }
    setMessage(teamErrorMessage('remove', error).text)
  }

  return (
    <Dialog
      title="Remover membro"
      description={
        <>
          <strong className="wrap-anywhere">{member.email}</strong> perde o acesso a esta loja
          imediatamente. Para voltar, será preciso um novo convite.
        </>
      }
      onRequestClose={() => {
        if (!submittingRef.current) onClose()
      }}
      initialFocusRef={cancelRef}
      returnFocusFallback={returnFocusFallback}
    >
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
          ref={confirmRef}
          type="button"
          className={buttonClass({ variant: 'danger' })}
          disabled={submitting || !canManage}
          onClick={() => void handleConfirm()}
        >
          {submitting ? 'Removendo…' : 'Remover'}
        </button>
      </div>
    </Dialog>
  )
}
