'use client'

import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { selectTenant } from '../application/thunks'
import { roleLabel } from '../domain/identity'
import { selectActiveMembership, selectIdentity, selectIsSwitchingTenant } from '../state/selectors'
import { useConfirmDiscard } from './unsavedChangesContext'

/** Loja atual no cabeçalho; com duas ou mais lojas, permite trocar. */
export function TenantSwitcher() {
  const dispatch = useAppDispatch()
  const confirmDiscard = useConfirmDiscard()
  const identity = useAppSelector(selectIdentity)
  const current = useAppSelector(selectActiveMembership)
  const switching = useAppSelector(selectIsSwitchingTenant)
  const [open, setOpen] = useState(false)
  const listId = useId()

  if (!identity || !current) return null
  if (identity.memberships.length < 2) {
    return <span className="tenant-current">{current.name}</span>
  }

  async function choose(tenantId: string) {
    setOpen(false)
    if (tenantId === current?.tenantId) return
    if (!(await confirmDiscard())) return
    await dispatch(selectTenant({ tenantId }))
  }

  return (
    <div className="tenant-switcher">
      <button
        type="button"
        className="tenant-switcher-toggle"
        aria-expanded={open}
        aria-controls={listId}
        disabled={switching}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="tenant-current">{current.name}</span>
        <span className="sr-only"> — Trocar de loja</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <ul id={listId} className="tenant-menu" aria-label="Lojas">
          {identity.memberships.map((membership) => (
            <li key={membership.tenantId}>
              <button
                type="button"
                className="tenant-option"
                aria-current={membership.tenantId === current.tenantId ? 'true' : undefined}
                onClick={() => void choose(membership.tenantId)}
              >
                <span className="tenant-option-name">{membership.name}</span>
                <span className="tenant-option-role">{roleLabel(membership.role)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
