'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { buttonClass, eyebrowClass, pageTitleClass, textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadWorkCenter, setWorkCenterStatus } from '../application/workCenterThunks'
import { nextStatus, type ResourceStatus, type WorkCenter } from '../domain/resource'
import { statusLabel } from '../domain/resourceFormat'
import { isResourceId, WORK_CENTERS_PATH } from '../domain/resourcesPagination'
import {
  selectCanManageResources,
  selectCanReadResources,
  selectCurrentWorkCenter,
  selectWorkCenterListRequired,
  selectWorkCenterNotice,
  selectWorkCentersBackHref,
} from '../state/resourceSelectors'
import { workCenterListApplied, workCenterNoticeShown } from '../state/workCentersSlice'
import { outcomeOf } from './outcome'
import {
  RESOURCE_GONE,
  RESOURCE_SUCCESS,
  resourceErrorMessage,
  WORK_CENTER_STATUS_COPY,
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
import { WorkCenterFormDialog } from './WorkCenterFormDialog'

/**
 * Saída para a lista após a troca de loja: o id aberto é da loja anterior e não é mais
 * consultado, mesmo antes de a navegação desmontar a página. Fica fora da verificação de
 * permissão: a nova loja pode não dar leitura de recursos.
 */
function useLeaveAfterTenantSwitch(): RefObject<boolean> {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const listRequired = useAppSelector(selectWorkCenterListRequired)
  const leftRef = useRef(false)
  useEffect(() => {
    if (switching || !listRequired) return
    leftRef.current = true
    router.replace(WORK_CENTERS_PATH)
    dispatch(workCenterListApplied())
  }, [switching, listRequired, router, dispatch])
  return leftRef
}

/** Página própria do centro de trabalho (`/recursos/centros/{id}`; contracts/ui-resources.md). */
export function WorkCenterDetailScreen() {
  const canRead = useAppSelector(selectCanReadResources)
  const leftRef = useLeaveAfterTenantSwitch()
  if (!canRead) return <AccessDenied />
  return <WorkCenterDetailContent leftRef={leftRef} />
}

type DialogState = { kind: 'edit' | 'status'; workCenter: WorkCenter } | null

function WorkCenterDetailContent({ leftRef }: { leftRef: RefObject<boolean> }) {
  const params = useParams<{ centroId?: string | string[] }>()
  const workCenterId = typeof params.centroId === 'string' ? params.centroId : ''
  const validId = isResourceId(workCenterId)
  const dispatch = useAppDispatch()
  const canManage = useAppSelector(selectCanManageResources)
  const switching = useAppSelector(selectIsSwitchingTenant)
  const listRequired = useAppSelector(selectWorkCenterListRequired)
  const backHref = useAppSelector(selectWorkCentersBackHref)
  const current = useAppSelector(selectCurrentWorkCenter)
  const notice = useAppSelector((state) => selectWorkCenterNotice(state, workCenterId))
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [dialog, setDialog] = useState<DialogState>(null)
  // "Centro de trabalho criado." aparece uma única vez: o aviso, gravado pela criação na lista
  // antes da navegação, é lido ao abrir a página e limpo em seguida.
  const [status, setStatus] = useState<string>(() =>
    notice ? RESOURCE_SUCCESS.workCenterCreated : '',
  )

  const blocked = !validId || switching || listRequired

  const reload = useCallback(() => {
    void dispatch(loadWorkCenter({ id: workCenterId }))
  }, [dispatch, workCenterId])

  useEffect(() => {
    if (!blocked && !leftRef.current) reload()
  }, [blocked, reload, leftRef])
  useEffect(() => {
    if (notice) dispatch(workCenterNoticeShown())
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
        ? RESOURCE_SUCCESS.workCenterInactivated
        : RESOURCE_SUCCESS.workCenterReactivated,
    )
  // O centro deixou de existir (404 após uma ação): a nova consulta mostra a indisponibilidade.
  const handleUnavailable = () => {
    setDialog(null)
    setStatus('')
    reload()
  }

  const mine = current.id === workCenterId
  const item = mine ? current.item : null
  const failed = mine && current.load === 'failed'
  const gone = !validId || (failed && current.error?.kind === 'not_found')
  const unavailable = gone || (failed && current.error?.kind === 'forbidden')
  const loading = !unavailable && !failed && item === null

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
      {status || (loading ? 'Carregando centro de trabalho…' : '')}
    </p>
  )

  let body: ReactNode
  if (unavailable) {
    body = <WorkCenterUnavailable backHref={backHref} titleRef={unavailableTitleRef} />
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
          Voltar aos centros de trabalho
        </Link>
        <header className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
          <div>
            <p className={eyebrowClass}>CENTRO DE TRABALHO</p>
            <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
              {item.name}
            </h1>
            <dl className={RESOURCE_DATA_LIST_CLASS}>
              <dt className={RESOURCE_DATA_LABEL_CLASS}>Código</dt>
              <dd>{item.code}</dd>
              <dt className={RESOURCE_DATA_LABEL_CLASS}>Descrição</dt>
              <dd>{item.description ?? 'Sem descrição'}</dd>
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
                onClick={() => openDialog({ kind: 'edit', workCenter: item })}
              >
                Editar
              </button>
              <button
                type="button"
                className={buttonClass({
                  variant: item.status === 'active' ? 'danger' : 'primary',
                })}
                onClick={() => openDialog({ kind: 'status', workCenter: item })}
              >
                {item.status === 'active' ? 'Inativar' : 'Reativar'}
              </button>
            </div>
          )}
        </header>
        {statusRegion}
        <RateSection
          owner={{ kind: 'work_center', id: item.id }}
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
        <WorkCenterFormDialog
          mode="edit"
          workCenter={dialog.workCenter}
          onClose={closeDialog}
          onSaved={() => handleDone(RESOURCE_SUCCESS.workCenterUpdated)}
          onRefresh={reload}
          onGone={handleUnavailable}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {dialog?.kind === 'status' && (
        <ResourceStatusDialog
          name={dialog.workCenter.name}
          target={nextStatus(dialog.workCenter.status)}
          copy={WORK_CENTER_STATUS_COPY}
          canManage={canManage}
          perform={async () =>
            outcomeOf(
              await dispatch(
                setWorkCenterStatus({
                  id: dialog.workCenter.id,
                  status: nextStatus(dialog.workCenter.status),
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
function WorkCenterUnavailable({
  backHref,
  titleRef,
}: {
  backHref: string
  titleRef: RefObject<HTMLHeadingElement | null>
}) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className={eyebrowClass}>CENTRO DE TRABALHO</p>
        <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
          Centro de trabalho
        </h1>
      </div>
      <p className="text-sm text-ink-soft">{RESOURCE_GONE}</p>
      <Link href={backHref} className={textLinkClass}>
        Voltar aos centros de trabalho
      </Link>
    </div>
  )
}
