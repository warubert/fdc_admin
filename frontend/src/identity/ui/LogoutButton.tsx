'use client'

import { LogOut } from 'lucide-react'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { logout } from '../application/thunks'
import { selectSessionStatus } from '../state/selectors'
import { useConfirmDiscard } from './unsavedChangesContext'

export function LogoutButton() {
  const dispatch = useAppDispatch()
  const confirmDiscard = useConfirmDiscard()
  const ending = useAppSelector(selectSessionStatus) === 'ending'

  async function handleClick() {
    if (!(await confirmDiscard())) return
    await dispatch(logout())
  }

  return (
    <button type="button" className="button button-ghost" onClick={handleClick} disabled={ending}>
      <LogOut size={16} aria-hidden="true" />
      Sair
    </button>
  )
}
