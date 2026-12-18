'use client'

import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { selectTenant } from '../application/thunks'
import { roleLabel } from '../domain/identity'
import { selectActiveMembership, selectIdentity, selectIsSwitchingTenant } from '../state/selectors'
import {
  tenantCurrentClass,
  tenantListClass,
  tenantOptionClass,
  tenantOptionNameClass,
  tenantOptionRoleClass,
} from './styles'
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
    return <span className={tenantCurrentClass}>{current.name}</span>
  }

  async function choose(tenantId: string) {
    setOpen(false)
    if (tenantId === current?.tenantId) return
    if (!(await confirmDiscard())) return
    await dispatch(selectTenant({ tenantId }))
  }

  return (
    <div className="relative">
      <button
        type="button"
        className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border border-line bg-white px-2.5 disabled:cursor-not-allowed disabled:opacity-60"
        aria-expanded={open}
        aria-controls={listId}
        disabled={switching}
        onClick={() => setOpen((value) => !value)}
      >
        <span className={tenantCurrentClass}>{current.name}</span>
        <span className="sr-only"> — Trocar de loja</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <ul
          id={listId}
          className={`${tenantListClass} absolute top-[calc(100%+6px)] right-0 z-10 w-[min(280px,calc(100vw-32px))] rounded-lg border border-line bg-white p-2 shadow-[0_8px_24px_rgb(36_40_36/12%)]`}
          aria-label="Lojas"
        >
          {identity.memberships.map((membership) => (
            <li key={membership.tenantId}>
              <button
                type="button"
                className={tenantOptionClass}
                aria-current={membership.tenantId === current.tenantId ? 'true' : undefined}
                onClick={() => void choose(membership.tenantId)}
              >
                <span className={tenantOptionNameClass}>{membership.name}</span>
                <span className={tenantOptionRoleClass}>{roleLabel(membership.role)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
