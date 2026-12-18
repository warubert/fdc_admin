'use client'

import { formErrorClass } from '../../shared/ui/styles'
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
import {
  gateActionsClass,
  gateTextClass,
  gateTitleClass,
  tenantListClass,
  tenantOptionClass,
  tenantOptionNameClass,
  tenantOptionRoleClass,
} from './styles'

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
      <h1 className={gateTitleClass}>Escolha uma loja</h1>
      <p className={gateTextClass}>Selecione a loja que deseja administrar.</p>
      {error && (
        <p className={formErrorClass} role="alert">
          {tenantSwitchMessage(error)}
        </p>
      )}
      <ul className={tenantListClass}>
        {identity?.memberships.map((membership) => (
          <li key={membership.tenantId}>
            <button
              type="button"
              className={tenantOptionClass}
              disabled={switching}
              onClick={() => void dispatch(selectTenant({ tenantId: membership.tenantId }))}
            >
              <span className={tenantOptionNameClass}>{membership.name}</span>
              <span className={tenantOptionRoleClass}>{roleLabel(membership.role)}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className={gateActionsClass}>
        <LogoutButton />
      </div>
    </GateMessage>
  )
}
