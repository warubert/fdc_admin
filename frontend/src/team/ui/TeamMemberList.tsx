'use client'

import { useId, useState } from 'react'
import { STATUS_BADGE_CLASS, TABLE_ACTION_BUTTON_CLASS } from '../../catalog/ui/catalogStyles'
import { roleLabel } from '../../identity/domain/identity'
import { permissionLabel } from '../domain/permissionLabels'
import { canManageMember, isSelf, type TeamMember } from '../domain/team'
import {
  MEMBER_ACTIONS_CLASS,
  MEMBER_EMAIL_CLASS,
  MEMBER_ITEM_CLASS,
  MEMBER_LIST_CLASS,
  MEMBER_ROW_CLASS,
  PERMISSION_LIST_CLASS,
} from './teamStyles'

export interface TeamMemberListProps {
  members: readonly TeamMember[]
  currentUserId: string | null
  /** A lista está sendo recarregada. */
  busy: boolean
  /** Orienta as ações; o proprietário nunca as tem. */
  canManage: boolean
  onChangeRole: (member: TeamMember) => void
  onRemove: (member: TeamMember) => void
}

export function TeamMemberList({
  members,
  currentUserId,
  busy,
  canManage,
  onChangeRole,
  onRemove,
}: TeamMemberListProps) {
  return (
    <ul className={MEMBER_LIST_CLASS} aria-label="Membros da equipe" aria-busy={busy || undefined}>
      {members.map((member) => (
        <MemberItem
          key={member.userId}
          member={member}
          self={isSelf(member, currentUserId)}
          manageable={canManageMember(member, canManage)}
          onChangeRole={onChangeRole}
          onRemove={onRemove}
        />
      ))}
    </ul>
  )
}

function MemberItem({
  member,
  self,
  manageable,
  onChangeRole,
  onRemove,
}: {
  member: TeamMember
  self: boolean
  manageable: boolean
  onChangeRole: (member: TeamMember) => void
  onRemove: (member: TeamMember) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const permissionsId = useId()

  return (
    <li className={MEMBER_ITEM_CLASS}>
      <div className={MEMBER_ROW_CLASS}>
        <div className="flex min-w-0 flex-col gap-1">
          <p className={MEMBER_EMAIL_CLASS}>
            <span className="min-w-0 wrap-anywhere">{member.email}</span>
            {self && <span className="font-normal text-muted">(você)</span>}
            {member.isOwner && <span className={STATUS_BADGE_CLASS}>Proprietário</span>}
          </p>
          <p className="text-sm text-ink-soft">{roleLabel(member.role)}</p>
        </div>
        <div className={MEMBER_ACTIONS_CLASS}>
          <button
            type="button"
            className={TABLE_ACTION_BUTTON_CLASS}
            aria-expanded={expanded}
            aria-controls={permissionsId}
            aria-label={`${expanded ? 'Ocultar' : 'Ver'} permissões de ${member.email}`}
            onClick={() => setExpanded((current) => !current)}
          >
            {expanded ? 'Ocultar permissões' : 'Ver permissões'}
          </button>
          {manageable && (
            <>
              <button
                type="button"
                className={TABLE_ACTION_BUTTON_CLASS}
                aria-label={`Alterar papel de ${member.email}`}
                onClick={() => onChangeRole(member)}
              >
                Alterar papel
              </button>
              <button
                type="button"
                className={TABLE_ACTION_BUTTON_CLASS}
                aria-label={`Remover ${member.email}`}
                onClick={() => onRemove(member)}
              >
                Remover
              </button>
            </>
          )}
        </div>
      </div>
      {/* Sempre no DOM para `aria-controls`; `hidden` a tira da tela e da árvore acessível. */}
      <ul
        id={permissionsId}
        className={PERMISSION_LIST_CLASS}
        aria-label={`Permissões de ${member.email}`}
        hidden={!expanded}
      >
        {member.permissions.map((permission) => (
          <li key={permission}>{permissionLabel(permission)}</li>
        ))}
      </ul>
    </li>
  )
}
