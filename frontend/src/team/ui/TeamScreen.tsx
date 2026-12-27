'use client'

import { Plus } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { CATALOG_MESSAGE_CLASS, CATALOG_STATUS_CLASS } from '../../catalog/ui/catalogStyles'
import { selectIsSwitchingTenant, selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { roleLabel } from '../../identity/domain/identity'
import { buttonClass, eyebrowClass, pageTitleClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadTeam } from '../application/teamThunks'
import { formatExpiry } from '../domain/invitation'
import type { AssignableRole, TeamMember } from '../domain/team'
import {
  selectCanManageTeam,
  selectCanReadTeam,
  selectCurrentUserId,
  selectTeamList,
} from '../state/teamSelectors'
import { ChangeRoleDialog } from './ChangeRoleDialog'
import { InviteMemberDialog } from './InviteMemberDialog'
import { RemoveMemberDialog } from './RemoveMemberDialog'
import { TeamMemberList } from './TeamMemberList'
import {
  invitationSentMessage,
  MEMBER_GONE,
  memberRemovedMessage,
  roleChangedMessage,
  teamErrorMessage,
} from './teamMessages'

/** Área "Equipe" (contracts/ui-routes.md). */
export function TeamScreen() {
  const canRead = useAppSelector(selectCanReadTeam)
  // A cada troca de loja a tela recomeça: diálogos, avisos e expansões são descartados.
  const contextVersion = useAppSelector(selectTenantContextVersion)
  if (!canRead) return <AccessDenied />
  return <TeamContent key={contextVersion} />
}

function TeamContent() {
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const currentUserId = useAppSelector(selectCurrentUserId)
  const { status: loadStatus, items, error } = useAppSelector(selectTeamList)
  const canManage = useAppSelector(selectCanManageTeam)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [dialog, setDialog] = useState<
    { kind: 'invite' } | { kind: 'changeRole' | 'remove'; member: TeamMember } | null
  >(null)
  const [status, setStatus] = useState('')
  // A ação que abriu o diálogo vai sumir da lista: o foco segue para o título.
  const focusTitleOnClose = useRef(false)
  useEffect(() => {
    if (dialog || !focusTitleOnClose.current) return
    focusTitleOnClose.current = false
    titleRef.current?.focus()
  }, [dialog])

  const reload = useCallback(() => {
    void dispatch(loadTeam())
  }, [dispatch])

  useEffect(() => {
    if (!switching) reload()
  }, [switching, reload])

  const openChangeRole = (member: TeamMember) => {
    setStatus('')
    setDialog({ kind: 'changeRole', member })
  }
  const openInvite = () => {
    setStatus('')
    setDialog({ kind: 'invite' })
  }
  const openRemove = (member: TeamMember) => {
    setStatus('')
    setDialog({ kind: 'remove', member })
  }
  const closeDialog = () => setDialog(null)
  // O convidado só entra na lista depois de aceitar: nada a recarregar.
  const handleInvited = ({ email, expiresAt }: { email: string; expiresAt: number }) => {
    closeDialog()
    setStatus(invitationSentMessage(email, formatExpiry(expiresAt)))
  }
  const handleRoleChanged = (member: TeamMember, role: AssignableRole) => {
    closeDialog()
    setStatus(roleChangedMessage(member.email, roleLabel(role)))
    reload()
  }
  /** Fecha o diálogo de um membro que sai da lista, avisa e recarrega. */
  const closeAndReload = (message: string) => {
    focusTitleOnClose.current = true
    closeDialog()
    setStatus(message)
    reload()
  }

  const loading = loadStatus === 'idle' || loadStatus === 'loading'

  let body: ReactNode = null
  if (loadStatus === 'failed') {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p role="alert">{error ? teamErrorMessage('list', error).text : ''}</p>
        <button type="button" className={buttonClass()} onClick={reload}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (items.length > 0) {
    body = (
      <TeamMemberList
        members={items}
        currentUserId={currentUserId}
        busy={loading}
        canManage={canManage}
        onChangeRole={openChangeRole}
        onRemove={openRemove}
      />
    )
  } else if (!loading) {
    body = (
      <div className={CATALOG_MESSAGE_CLASS}>
        <p>Nenhum membro encontrado.</p>
      </div>
    )
  }

  const initialLoading = loading && items.length === 0

  return (
    <section>
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className={eyebrowClass}>IDENTIDADE</p>
          <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
            Equipe
          </h1>
        </div>
        {canManage && (
          <button
            type="button"
            className={buttonClass({ variant: 'primary' })}
            onClick={openInvite}
          >
            <Plus size={16} aria-hidden="true" />
            Convidar membro
          </button>
        )}
      </header>
      {/* Região de status única da página: carregamento inicial e avisos de sucesso. */}
      <p
        className={status ? CATALOG_STATUS_CLASS : CATALOG_MESSAGE_CLASS}
        role="status"
        aria-live="polite"
      >
        {status || (initialLoading ? 'Carregando equipe…' : '')}
      </p>
      {body}
      {/* Um diálogo aberto continua visível, com a mensagem, se um 403 retirar a gestão. */}
      {dialog?.kind === 'invite' && (
        <InviteMemberDialog
          onClose={closeDialog}
          onInvited={handleInvited}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {dialog?.kind === 'changeRole' && (
        <ChangeRoleDialog
          member={dialog.member}
          onClose={closeDialog}
          onChanged={(role) => handleRoleChanged(dialog.member, role)}
          onMemberGone={() => closeAndReload(MEMBER_GONE)}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {dialog?.kind === 'remove' && (
        <RemoveMemberDialog
          member={dialog.member}
          onClose={closeDialog}
          onRemoved={() => closeAndReload(memberRemovedMessage(dialog.member.email))}
          onRefused={() =>
            closeAndReload(
              teamErrorMessage('remove', { kind: 'forbidden' }, { email: dialog.member.email })
                .text,
            )
          }
          returnFocusFallback={() => titleRef.current}
        />
      )}
    </section>
  )
}
