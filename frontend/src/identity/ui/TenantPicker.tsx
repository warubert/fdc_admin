'use client'

import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { selectTenant } from '../application/thunks'
import { roleLabel } from '../domain/identity'
import type { IdentityError } from '../domain/types'
import {
  selectIdentity,
  selectTenantSwitchError,
  selectTenantSwitchStatus,
} from '../state/selectors'
import { GateMessage } from './GateMessage'
import { LogoutButton } from './LogoutButton'

function tenantSwitchMessage(error: IdentityError) {
  return error.kind === 'forbidden'
    ? 'Você não tem acesso a esta loja.'
    : 'Não foi possível abrir a loja. Tente novamente.'
}

export function TenantPicker() {
  const dispatch = useAppDispatch()
  const identity = useAppSelector(selectIdentity)
  const switching = useAppSelector(selectTenantSwitchStatus) === 'switching'
  const error = useAppSelector(selectTenantSwitchError)

  return (
    <GateMessage busy={switching}>
      <h1>Escolha uma loja</h1>
      <p>Selecione a loja que deseja administrar.</p>
      {error && (
        <p className="form-error" role="alert">
          {tenantSwitchMessage(error)}
        </p>
      )}
      <ul className="tenant-list">
        {identity?.memberships.map((membership) => (
          <li key={membership.tenantId}>
            <button
              type="button"
              className="tenant-option"
              disabled={switching}
              onClick={() => void dispatch(selectTenant({ tenantId: membership.tenantId }))}
            >
              <span className="tenant-option-name">{membership.name}</span>
              <span className="tenant-option-role">{roleLabel(membership.role)}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="gate-actions">
        <LogoutButton />
      </div>
    </GateMessage>
  )
}
