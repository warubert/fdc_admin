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
import { loadWorkCenterPage } from '../application/workCenterThunks'
import type { ResourceStatusFilter as Filter } from '../domain/resource'
import {
  parsePageParam,
  parseResourceStatusParam,
  RESOURCE_PAGE_SIZE,
  WORK_CENTERS_PATH,
  workCenterHref,
  workCentersHref,
} from '../domain/resourcesPagination'
import {
  selectCanManageResources,
  selectCanReadResources,
  selectWorkCenterList,
  selectWorkCenterListRequired,
} from '../state/resourceSelectors'
import { workCenterListApplied } from '../state/workCentersSlice'
import { resourceErrorMessage } from './resourceMessages'
import { ResourceStatusFilter } from './ResourceStatusFilter'
import { RESOURCE_LINK_CLASS, RESOURCE_MESSAGE_CLASS } from './resourcesStyles'
import { WorkCenterFormDialog } from './WorkCenterFormDialog'
import { statusLabel } from '../domain/resourceFormat'

/** Lista de centros de trabalho: paginada e filtrada pelo endereço (contracts/ui-resources.md). */
export function WorkCentersScreen() {
  const canRead = useAppSelector(selectCanReadResources)
  if (!canRead) return <AccessDenied />
  return <WorkCentersContent />
}

function NewWorkCenterButton({ onClick }: { onClick?: () => void }) {
  return (
    <button type="button" className={buttonClass({ variant: 'primary' })} onClick={onClick}>
      <Plus size={16} aria-hidden="true" />
      Novo centro de trabalho
    </button>
  )
}

function WorkCentersContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const dispatch = useAppDispatch()
  const canManage = useAppSelector(selectCanManageResources)
  const list = useAppSelector(selectWorkCenterList)
  const listRequired = useAppSelector(selectWorkCenterListRequired)
  const switching = useAppSelector(selectIsSwitchingTenant)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [creating, setCreating] = useState(false)

  const pageParam = parsePageParam(searchParams.get('pagina'))
  const statusParam = parseResourceStatusParam(searchParams.get('estado'))
  const page = pageParam.page
  const status = statusParam.status
  const normalized = pageParam.normalized || statusParam.normalized
  const beyondLimit = isBeyondOffsetLimit(page, RESOURCE_PAGE_SIZE)
  // Durante a troca de loja a lista fica inerte.
  const blocked = switching || normalized || beyondLimit

  // Quem está na lista já cumpriu o "voltar à lista" de uma troca de loja; sem descartar o sinal
  // aqui, a próxima página de centro aberta voltaria à lista (defeito D17 da etapa 8).
  useEffect(() => {
    if (!switching && listRequired) dispatch(workCenterListApplied())
  }, [switching, listRequired, dispatch])

  useEffect(() => {
    if (!switching && normalized) router.replace(WORK_CENTERS_PATH)
  }, [switching, normalized, router])

  const reload = useCallback(() => {
    void dispatch(loadWorkCenterPage({ page, status }))
  }, [dispatch, page, status])

  useEffect(() => {
    if (!blocked) reload()
  }, [blocked, reload])

  const navigate = (target: number) =>
    router.push(workCentersHref({ page: target, status }), { scroll: false })
  const changeFilter = (next: Filter) =>
    router.push(workCentersHref({ page: 1, status: next }), { scroll: false })
  // Criado: a página do centro mostra "Centro de trabalho criado." (aviso guardado no slice).
  const handleSaved = (_kind: 'created' | 'updated', created: { id: string }) => {
    setCreating(false)
    router.push(workCenterHref(created.id))
  }

  const { load, items, error } = list
  const current = list.page === page && list.status === status
  const loading = load === 'loading' || load === 'idle' || !current
  const failed = load === 'failed' && current
  const initialLoading = !beyondLimit && loading && items.length === 0 && !failed

  let body: ReactNode
  if (beyondLimit) {
    body = <EndOfList status={status} />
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
  } else if (items.length === 0 && page === 1 && status === null) {
    body = (
      <div className={RESOURCE_MESSAGE_CLASS}>
        <p>Nenhum centro de trabalho cadastrado.</p>
        {canManage && <NewWorkCenterButton onClick={() => setCreating(true)} />}
      </div>
    )
  } else if (items.length === 0 && page === 1) {
    body = (
      <div className={RESOURCE_MESSAGE_CLASS}>
        <p>Nenhum centro de trabalho neste estado.</p>
        <Link href={WORK_CENTERS_PATH} className={RESOURCE_LINK_CLASS}>
          Ver todos
        </Link>
      </div>
    )
  } else if (items.length === 0) {
    body = <EndOfList status={status} />
  } else {
    body = (
      <div className="mt-5 aria-busy:opacity-60" aria-busy={loading || undefined}>
        <table className={TABLE_CLASS}>
          <thead className={TABLE_HEAD_CLASS}>
            <tr>
              {['Nome', 'Código', 'Estado'].map((label) => (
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
                  <Link href={workCenterHref(item.id)} className={RESOURCE_LINK_CLASS}>
                    {item.name}
                  </Link>
                </td>
                <td data-label="Código" className={TABLE_MONO_CELL_CLASS}>
                  {item.code}
                </td>
                <td data-label="Estado" className={TABLE_CELL_CLASS}>
                  {statusLabel(item.status)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <ListPagination
          label="Paginação dos centros de trabalho"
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
            Centros de trabalho
          </h1>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <ResourceStatusFilter value={status} onChange={changeFilter} disabled={switching} />
          {canManage && <NewWorkCenterButton onClick={() => setCreating(true)} />}
        </div>
      </header>
      {/* Região de status única da página: carregamento inicial. */}
      <p className={RESOURCE_MESSAGE_CLASS} role="status" aria-live="polite">
        {initialLoading ? 'Carregando centros de trabalho…' : ''}
      </p>
      {body}
      {creating && (
        <WorkCenterFormDialog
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

function EndOfList({ status }: { status: Filter }) {
  return (
    <div className={RESOURCE_MESSAGE_CLASS}>
      <p>Não há mais centros de trabalho.</p>
      <Link href={workCentersHref({ page: 1, status })} className={RESOURCE_LINK_CLASS}>
        Ir para a primeira página
      </Link>
    </div>
  )
}
