'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { buttonClass, eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadMachine, setMachineStatus } from '../application/machineThunks'
import { loadWorkCenterIndex } from '../application/workCenterThunks'
import { nextStatus, type Machine, type ResourceStatus } from '../domain/resource'
import { statusLabel } from '../domain/resourceFormat'
import { isResourceId, MACHINES_PATH } from '../domain/resourcesPagination'
import { machineListApplied, machineNoticeShown } from '../state/machinesSlice'
import {
  selectCanManageResources,
  selectCanReadResources,
  selectCurrentMachine,
  selectMachineListRequired,
  selectMachineNotice,
  selectMachinesBackHref,
  selectWorkCenterIndex,
} from '../state/resourceSelectors'
import { outcomeOf } from './outcome'
import {
  RESOURCE_GONE,
  MACHINE_STATUS_COPY,
  RESOURCE_SUCCESS,
  resourceErrorMessage,
} from './resourceMessages'
import { ResourceStatusDialog } from './ResourceStatusDialog'
import {
  RESOURCE_BADGE_CLASS,
  RESOURCE_DATA_LABEL_CLASS,
  RESOURCE_DATA_LIST_CLASS,
  RESOURCE_MESSAGE_CLASS,
  RESOURCE_STATUS_CLASS,
} from './resourcesStyles'
import { RateSection } from './RateSection'
import { MachineFormDialog } from './MachineFormDialog'

/**
 * Saída para a lista após a troca de loja: o id aberto é da loja anterior e não é mais
 * consultado, mesmo antes de a navegação desmontar a página. Fica fora da verificação de
 * permissão: a nova loja pode não dar leitura de recursos.
 */
function useLeaveAfterTenantSwitch(): RefObject<boolean> {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const listRequired = useAppSelector(selectMachineListRequired)
  const leftRef = useRef(false)
  useEffect(() => {
    if (switching || !listRequired) return
    leftRef.current = true
    router.replace(MACHINES_PATH)
    dispatch(machineListApplied())
  }, [switching, listRequired, router, dispatch])
  return leftRef
}

/** Página própria da máquina (`/recursos/maquinas/{id}`; contracts/ui-resources.md). */
export function MachineDetailScreen() {
  const canRead = useAppSelector(selectCanReadResources)
  const leftRef = useLeaveAfterTenantSwitch()
  if (!canRead) return <AccessDenied />
  return <MachineDetailContent leftRef={leftRef} />
}

type DialogState = { kind: 'edit' | 'status'; machine: Machine } | null

function MachineDetailContent({ leftRef }: { leftRef: RefObject<boolean> }) {
  const params = useParams<{ maquinaId?: string | string[] }>()
  const machineId = typeof params.maquinaId === 'string' ? params.maquinaId : ''
  const validId = isResourceId(machineId)
  const dispatch = useAppDispatch()
  const canManage = useAppSelector(selectCanManageResources)
  const switching = useAppSelector(selectIsSwitchingTenant)
  const listRequired = useAppSelector(selectMachineListRequired)
  const backHref = useAppSelector(selectMachinesBackHref)
  const current = useAppSelector(selectCurrentMachine)
  const notice = useAppSelector((state) => selectMachineNotice(state, machineId))
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [dialog, setDialog] = useState<DialogState>(null)
  // "Centro de trabalho criado." aparece uma única vez: o aviso, gravado pela criação na lista
  // antes da navegação, é lido ao abrir a página e limpo em seguida.
  const [status, setStatus] = useState<string>(() =>
    notice ? RESOURCE_SUCCESS.machineCreated : '',
  )

  const blocked = !validId || switching || listRequired

  const reload = useCallback(() => {
    void dispatch(loadMachine({ id: machineId }))
  }, [dispatch, machineId])

  useEffect(() => {
    if (!blocked && !leftRef.current) reload()
  }, [blocked, reload, leftRef])
  // Índice de centros (D2): indica o centro inativo e alimenta o formulário de edição.
  useEffect(() => {
    if (!blocked && !leftRef.current) void dispatch(loadWorkCenterIndex())
  }, [blocked, dispatch, leftRef])
  useEffect(() => {
    if (notice) dispatch(machineNoticeShown())
  }, [notice, dispatch])

  const closeDialog = () => setDialog(null)
  const openDialog = (next: DialogState) => {
    setStatus('')
    setDialog(next)
  }
  const handleDone = (text: string) => {
    setDialog(null)
    setStatus(text)
  }
  const handleStatusDone = (next: ResourceStatus) =>
    handleDone(
      next === 'inactive'
        ? RESOURCE_SUCCESS.machineInactivated
        : RESOURCE_SUCCESS.machineReactivated,
    )
  // O centro deixou de existir (404 após uma ação): a nova consulta mostra a indisponibilidade.
  const handleUnavailable = () => {
    setDialog(null)
    setStatus('')
    reload()
  }

  const centers = useAppSelector(selectWorkCenterIndex)
  const mine = current.id === machineId
  const item = mine ? current.item : null
  const failed = mine && current.load === 'failed'
  const gone = !validId || (failed && current.error?.kind === 'not_found')
  const unavailable = gone || (failed && current.error?.kind === 'forbidden')
  const loading = !unavailable && !failed && item === null
  const centerInactive =
    item !== null &&
    centers.items.some((center) => center.id === item.workCenterId && center.status === 'inactive')

  // O centro exibido deixou de existir: o foco vai ao título da página.
  const shownRef = useRef(false)
  const unavailableTitleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (item) shownRef.current = true
    else if (unavailable && shownRef.current) {
      shownRef.current = false
      unavailableTitleRef.current?.focus()
    }
  }, [item, unavailable])

  // Região de status única da página: carregamento e avisos de sucesso.
  const statusRegion = (
    <p
      className={status ? RESOURCE_STATUS_CLASS : RESOURCE_MESSAGE_CLASS}
      role="status"
      aria-live="polite"
    >
      {status || (loading ? 'Carregando máquina…' : '')}
    </p>
  )

  let body: ReactNode
  if (unavailable) {
    body = <MachineUnavailable backHref={backHref} titleRef={unavailableTitleRef} />
  } else if (failed && current.error) {
    body = (
      <div className={RESOURCE_MESSAGE_CLASS}>
        <p role="alert">{resourceErrorMessage('resource_query', current.error).text}</p>
        <button type="button" className={buttonClass()} onClick={reload}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (item) {
    body = (
      <>
        <Link href={backHref} className={textLinkClass}>
          Voltar às máquinas
        </Link>
        <header className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
          <div>
            <p className={eyebrowClass}>MÁQUINA</p>
            <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
              {item.name}
            </h1>
            <dl className={RESOURCE_DATA_LIST_CLASS}>
              <dt className={RESOURCE_DATA_LABEL_CLASS}>Código</dt>
              <dd>{item.code}</dd>
              <dt className={RESOURCE_DATA_LABEL_CLASS}>Centro de trabalho</dt>
              <dd>
                {item.workCenterCode}
                {centerInactive ? ' (inativo)' : ''}
              </dd>
              <dt className={RESOURCE_DATA_LABEL_CLASS}>Estado</dt>
              <dd>
                <span className={RESOURCE_BADGE_CLASS}>{statusLabel(item.status)}</span>
              </dd>
            </dl>
          </div>
          {canManage && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={buttonClass()}
                onClick={() => openDialog({ kind: 'edit', machine: item })}
              >
                Editar
              </button>
              <button
                type="button"
                className={buttonClass({
                  variant: item.status === 'active' ? 'danger' : 'primary',
                })}
                onClick={() => openDialog({ kind: 'status', machine: item })}
              >
                {item.status === 'active' ? 'Inativar' : 'Reativar'}
              </button>
            </div>
          )}
        </header>
        {statusRegion}
        <RateSection
          owner={{ kind: 'machine', id: item.id }}
          ownerActive={item.status === 'active'}
          onNotice={setStatus}
          onUnavailable={handleUnavailable}
        />
      </>
    )
  }

  return (
    <section>
      {body}
      {!item && statusRegion}
      {dialog?.kind === 'edit' && (
        <MachineFormDialog
          mode="edit"
          machine={dialog.machine}
          onClose={closeDialog}
          onSaved={() => handleDone(RESOURCE_SUCCESS.machineUpdated)}
          onRefresh={reload}
          onGone={handleUnavailable}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {dialog?.kind === 'status' && (
        <ResourceStatusDialog
          name={dialog.machine.name}
          target={nextStatus(dialog.machine.status)}
          copy={MACHINE_STATUS_COPY}
          canManage={canManage}
          perform={async () =>
            outcomeOf(
              await dispatch(
                setMachineStatus({
                  id: dialog.machine.id,
                  status: nextStatus(dialog.machine.status),
                }),
              ),
            )
          }
          onClose={closeDialog}
          onDone={handleStatusDone}
          onUnavailable={handleUnavailable}
          onRefresh={reload}
          returnFocusFallback={() => titleRef.current}
        />
      )}
    </section>
  )
}

/** Id inválido, `404` ou `403`: mensagem neutra, sem revelar outra loja. */
function MachineUnavailable({
  backHref,
  titleRef,
}: {
  backHref: string
  titleRef: RefObject<HTMLHeadingElement | null>
}) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className={eyebrowClass}>MÁQUINA</p>
        <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
          Máquina
        </h1>
      </div>
      <p className="text-sm text-ink-soft">{RESOURCE_GONE}</p>
      <Link href={backHref} className={textLinkClass}>
        Voltar às máquinas
      </Link>
    </div>
  )
}
