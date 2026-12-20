'use client'

import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { isBeyondOffsetLimit } from '../../catalog/domain/listPagination'
import { ListPagination } from '../../catalog/ui/ListPagination'
import {
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_MONO_CELL_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { buttonClass, eyebrowClass, pageTitleClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadMachinePage } from '../application/machineThunks'
import { loadWorkCenterIndex } from '../application/workCenterThunks'
import type { ResourceStatusFilter as Filter, WorkCenter } from '../domain/resource'
import { statusLabel } from '../domain/resourceFormat'
import {
  isResourceId,
  MACHINES_PATH,
  machineHref,
  machinesHref,
  parsePageParam,
  parseResourceStatusParam,
  RESOURCE_PAGE_SIZE,
  WORK_CENTERS_PATH,
} from '../domain/resourcesPagination'
import { machineListApplied } from '../state/machinesSlice'
import {
  selectCanManageResources,
  selectCanReadResources,
  selectMachineList,
  selectMachineListRequired,
  selectWorkCenterIndex,
} from '../state/resourceSelectors'
import { MachineFormDialog } from './MachineFormDialog'
import { NEEDS_ACTIVE_CENTER, resourceErrorMessage } from './resourceMessages'
import { ResourceStatusFilter } from './ResourceStatusFilter'
import { RESOURCE_LINK_CLASS, RESOURCE_MESSAGE_CLASS } from './resourcesStyles'
import { WorkCenterFilter } from './WorkCenterFilter'

/** Lista de máquinas: paginada e filtrada por estado e centro pelo endereço. */
export function MachinesScreen() {
  const canRead = useAppSelector(selectCanReadResources)
  if (!canRead) return <AccessDenied />
  return <MachinesContent />
}

function NewMachineButton({ onClick }: { onClick?: () => void }) {
  return (
    <button type="button" className={buttonClass({ variant: 'primary' })} onClick={onClick}>
      <Plus size={16} aria-hidden="true" />
      Nova máquina
    </button>
  )
}

/** Sem centro ativo não há como criar máquinas: orienta e leva à lista de centros. */
function NeedsCenter() {
  return (
    <p className="text-sm text-ink-soft">
      {NEEDS_ACTIVE_CENTER}{' '}
      <Link href={WORK_CENTERS_PATH} className={RESOURCE_LINK_CLASS}>
        Centros de trabalho
      </Link>
    </p>
  )
}

function MachinesContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const dispatch = useAppDispatch()
  const canManage = useAppSelector(selectCanManageResources)
  const list = useAppSelector(selectMachineList)
  const listRequired = useAppSelector(selectMachineListRequired)
  const centers = useAppSelector(selectWorkCenterIndex)
  const switching = useAppSelector(selectIsSwitchingTenant)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [creating, setCreating] = useState(false)

  const pageParam = parsePageParam(searchParams.get('pagina'))
  const statusParam = parseResourceStatusParam(searchParams.get('estado'))
  const centerParam = searchParams.get('centro')
  const centerInvalid = centerParam !== null && !isResourceId(centerParam)
  const page = pageParam.page
  const status = statusParam.status
  const workCenterId = centerInvalid ? null : centerParam
  const normalized = pageParam.normalized || statusParam.normalized || centerInvalid
  const beyondLimit = isBeyondOffsetLimit(page, RESOURCE_PAGE_SIZE)
  // Durante a troca de loja a lista fica inerte.
  const blocked = switching || normalized || beyondLimit

  // Quem está na lista já cumpriu o "voltar à lista" de uma troca de loja; sem descartar o sinal
  // aqui, a próxima página de centro aberta voltaria à lista (defeito D17 da etapa 8).
  useEffect(() => {
    if (!switching && listRequired) dispatch(machineListApplied())
  }, [switching, listRequired, dispatch])

  useEffect(() => {
    if (!switching && normalized) router.replace(MACHINES_PATH)
  }, [switching, normalized, router])

  const reload = useCallback(() => {
    void dispatch(loadMachinePage({ page, status, workCenterId }))
  }, [dispatch, page, status, workCenterId])

  useEffect(() => {
    if (!blocked) reload()
  }, [blocked, reload])

  // Índice de centros (qualquer estado): filtro da lista e opções do formulário.
  useEffect(() => {
    if (!switching) void dispatch(loadWorkCenterIndex())
  }, [switching, dispatch])

  const navigate = (target: number) =>
    router.push(machinesHref({ page: target, status, workCenterId }), { scroll: false })
  const changeFilter = (next: { status: Filter; workCenterId: string | null }) =>
    router.push(machinesHref({ page: 1, ...next }), { scroll: false })
  // Criada: a página da máquina mostra "Máquina criada." (aviso guardado no slice).
  const handleSaved = (_kind: 'created' | 'updated', created: { id: string }) => {
    setCreating(false)
    router.push(machineHref(created.id))
  }

  const hasActiveCenter = centers.items.some((center: WorkCenter) => center.status === 'active')
  const centersReady = centers.load === 'ready'
  const createAction = !canManage ? null : centersReady && hasActiveCenter ? (
    <NewMachineButton onClick={() => setCreating(true)} />
  ) : centersReady ? (
    <NeedsCenter />
  ) : null

  const { load, items, error } = list
  const current = list.page === page && list.status === status && list.workCenterId === workCenterId
  const loading = load === 'loading' || load === 'idle' || !current
  const failed = load === 'failed' && current
  const initialLoading = !beyondLimit && loading && items.length === 0 && !failed

  let body: ReactNode
  if (beyondLimit) {
    body = <EndOfList status={status} workCenterId={workCenterId} />
  } else if (failed) {
    body = (
      <div className={RESOURCE_MESSAGE_CLASS}>
        <p role="alert">{error ? resourceErrorMessage('query', error).text : ''}</p>
        <button type="button" className={buttonClass()} onClick={reload}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (loading && items.length === 0) {
    // Anunciado pela região de status da página.
    body = null
  } else if (items.length === 0 && page === 1 && status === null && workCenterId === null) {
    body = (
      <div className={RESOURCE_MESSAGE_CLASS}>
        <p>Nenhuma máquina cadastrada.</p>
        {createAction}
      </div>
    )
  } else if (items.length === 0 && page === 1) {
    body = (
      <div className={RESOURCE_MESSAGE_CLASS}>
        <p>Nenhuma máquina com esses filtros.</p>
        <Link href={MACHINES_PATH} className={RESOURCE_LINK_CLASS}>
          Ver todos
        </Link>
      </div>
    )
  } else if (items.length === 0) {
    body = <EndOfList status={status} workCenterId={workCenterId} />
  } else {
    body = (
      <div className="mt-5 aria-busy:opacity-60" aria-busy={loading || undefined}>
        <table className={TABLE_CLASS}>
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              {['Nome', 'Código', 'Centro', 'Estado'].map((label) => (
                <th key={label} scope="col" className={TABLE_HEADER_CLASS}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className={TABLE_ROW_CLASS}>
                <td data-label="Nome" className={TABLE_CELL_CLASS}>
                  <Link href={machineHref(item.id)} className={RESOURCE_LINK_CLASS}>
                    {item.name}
                  </Link>
                </td>
                <td data-label="Código" className={TABLE_MONO_CELL_CLASS}>
                  {item.code}
                </td>
                <td data-label="Centro" className={TABLE_MONO_CELL_CLASS}>
                  {item.workCenterCode}
                </td>
                <td data-label="Estado" className={TABLE_CELL_CLASS}>
                  {statusLabel(item.status)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <ListPagination
          label="Paginação das máquinas"
          page={page}
          itemCount={items.length}
          pageSize={RESOURCE_PAGE_SIZE}
          loading={loading}
          onNavigate={navigate}
        />
      </div>
    )
  }

  return (
    <section>
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className={eyebrowClass}>RECURSOS</p>
          <h1 ref={titleRef} tabIndex={-1} className={pageTitleClass}>
            Máquinas
          </h1>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <ResourceStatusFilter
            value={status}
            onChange={(next) => changeFilter({ status: next, workCenterId })}
            disabled={switching}
          />
          <WorkCenterFilter
            value={workCenterId}
            centers={centers.items}
            onChange={(next) => changeFilter({ status, workCenterId: next })}
            disabled={switching}
          />
          {createAction}
        </div>
      </header>
      {/* Região de status única da página: carregamento inicial. */}
      <p className={RESOURCE_MESSAGE_CLASS} role="status" aria-live="polite">
        {initialLoading ? 'Carregando máquinas…' : ''}
      </p>
      {body}
      {creating && (
        <MachineFormDialog
          mode="create"
          onClose={() => setCreating(false)}
          onSaved={handleSaved}
          onRefresh={reload}
          returnFocusFallback={() => titleRef.current}
        />
      )}
    </section>
  )
}

function EndOfList({ status, workCenterId }: { status: Filter; workCenterId: string | null }) {
  return (
    <div className={RESOURCE_MESSAGE_CLASS}>
      <p>Não há mais máquinas.</p>
      <Link href={machinesHref({ page: 1, status, workCenterId })} className={RESOURCE_LINK_CLASS}>
        Ir para a primeira página
      </Link>
    </div>
  )
}
