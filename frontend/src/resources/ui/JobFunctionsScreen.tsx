'use client'

import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { isBeyondOffsetLimit } from '../../catalog/domain/listPagination'
import { ListPagination } from '../../catalog/ui/ListPagination'
import {
  TABLE_ACTION_BUTTON_CLASS,
  TABLE_ACTIONS_CELL_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { buttonClass, eyebrowClass, pageTitleClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadJobFunctionPage, setJobFunctionStatus } from '../application/jobFunctionThunks'
import {
  nextStatus,
  type JobFunction,
  type ResourceStatus,
  type ResourceStatusFilter as Filter,
} from '../domain/resource'
import { statusLabel } from '../domain/resourceFormat'
import {
  JOB_FUNCTIONS_PATH,
  jobFunctionsHref,
  parsePageParam,
  parseResourceStatusParam,
  RESOURCE_PAGE_SIZE,
} from '../domain/resourcesPagination'
import {
  selectCanManageResources,
  selectCanReadResources,
  selectJobFunctionList,
} from '../state/resourceSelectors'
import { JobFunctionFormDialog, type JobFunctionSavedKind } from './JobFunctionFormDialog'
import { outcomeOf } from './outcome'
import {
  JOB_FUNCTION_STATUS_COPY,
  RESOURCE_GONE,
  RESOURCE_SUCCESS,
  resourceErrorMessage,
} from './resourceMessages'
import { ResourceStatusDialog } from './ResourceStatusDialog'
import { ResourceStatusFilter } from './ResourceStatusFilter'
import {
  RESOURCE_LINK_CLASS,
  RESOURCE_MESSAGE_CLASS,
  RESOURCE_STATUS_CLASS,
} from './resourcesStyles'

/** Lista de funções: paginada e filtrada pelo endereço; criar, renomear e mudar o estado por diálogos. */
export function JobFunctionsScreen() {
  const canRead = useAppSelector(selectCanReadResources)
  if (!canRead) return <AccessDenied />
  return <JobFunctionsContent />
}

type DialogState =
  | { kind: 'create' }
  | { kind: 'edit'; jobFunction: JobFunction }
  | { kind: 'status'; jobFunction: JobFunction }
  | null

function NewJobFunctionButton({ onClick }: { onClick?: () => void }) {
  return (
    <button type="button" className={buttonClass({ variant: 'primary' })} onClick={onClick}>
      <Plus size={16} aria-hidden="true" />
      Nova função
    </button>
  )
}

function JobFunctionsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const dispatch = useAppDispatch()
  const canManage = useAppSelector(selectCanManageResources)
  const list = useAppSelector(selectJobFunctionList)
  const switching = useAppSelector(selectIsSwitchingTenant)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [notice, setNotice] = useState('')

  const pageParam = parsePageParam(searchParams.get('pagina'))
  const statusParam = parseResourceStatusParam(searchParams.get('estado'))
  const page = pageParam.page
  const status = statusParam.status
  const normalized = pageParam.normalized || statusParam.normalized
  const beyondLimit = isBeyondOffsetLimit(page, RESOURCE_PAGE_SIZE)
  // Durante a troca de loja a lista fica inerte.
  const blocked = switching || normalized || beyondLimit

  useEffect(() => {
    if (!switching && normalized) router.replace(JOB_FUNCTIONS_PATH)
  }, [switching, normalized, router])

  const reload = useCallback(() => {
    void dispatch(loadJobFunctionPage({ page, status }))
  }, [dispatch, page, status])

  useEffect(() => {
    if (!blocked) reload()
  }, [blocked, reload])

  const navigate = (target: number) =>
    router.push(jobFunctionsHref({ page: target, status }), { scroll: false })
  const changeFilter = (next: Filter) =>
    router.push(jobFunctionsHref({ page: 1, status: next }), { scroll: false })

  const open = (next: DialogState) => {
    setNotice('')
    setDialog(next)
  }
  const closeDialog = () => setDialog(null)
  const handleSaved = (kind: JobFunctionSavedKind) => {
    setDialog(null)
    setNotice(
      kind === 'created'
        ? RESOURCE_SUCCESS.jobFunctionCreated
        : RESOURCE_SUCCESS.jobFunctionUpdated,
    )
    reload()
  }
  const handleStatusDone = (next: ResourceStatus) => {
    setDialog(null)
    setNotice(
      next === 'inactive'
        ? RESOURCE_SUCCESS.jobFunctionInactivated
        : RESOURCE_SUCCESS.jobFunctionReactivated,
    )
    reload()
  }
  // A função deixou de existir (404): avisa e confere a lista.
  const handleGone = () => {
    setDialog(null)
    setNotice(RESOURCE_GONE)
    reload()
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
        <p>Nenhuma função cadastrada.</p>
        {canManage && <NewJobFunctionButton onClick={() => open({ kind: 'create' })} />}
      </div>
    )
  } else if (items.length === 0 && page === 1) {
    body = (
      <div className={RESOURCE_MESSAGE_CLASS}>
        <p>Nenhuma função neste estado.</p>
        <Link href={JOB_FUNCTIONS_PATH} className={RESOURCE_LINK_CLASS}>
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
              {['Nome', 'Estado', ...(canManage ? ['Ações'] : [])].map((label) => (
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
                  {item.name}
                </td>
                <td data-label="Estado" className={TABLE_CELL_CLASS}>
                  {statusLabel(item.status)}
                </td>
                {canManage && (
                  <td data-label="Ações" className={TABLE_ACTIONS_CELL_CLASS}>
                    <button
                      type="button"
                      className={TABLE_ACTION_BUTTON_CLASS}
                      aria-label={`Editar função ${item.name}`}
                      onClick={() => open({ kind: 'edit', jobFunction: item })}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className={TABLE_ACTION_BUTTON_CLASS}
                      aria-label={`${item.status === 'active' ? 'Inativar' : 'Reativar'} função ${item.name}`}
                      onClick={() => open({ kind: 'status', jobFunction: item })}
                    >
                      {item.status === 'active' ? 'Inativar' : 'Reativar'}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        <ListPagination
          label="Paginação das funções"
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
            Funções
          </h1>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <ResourceStatusFilter value={status} onChange={changeFilter} disabled={switching} />
          {canManage && <NewJobFunctionButton onClick={() => open({ kind: 'create' })} />}
        </div>
      </header>
      {/* Região de status única da página: carregamento inicial e avisos de sucesso. */}
      <p
        className={notice ? RESOURCE_STATUS_CLASS : RESOURCE_MESSAGE_CLASS}
        role="status"
        aria-live="polite"
      >
        {notice || (initialLoading ? 'Carregando funções…' : '')}
      </p>
      {body}
      {dialog?.kind === 'create' && (
        <JobFunctionFormDialog
          mode="create"
          onClose={closeDialog}
          onSaved={handleSaved}
          onRefresh={reload}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {dialog?.kind === 'edit' && (
        <JobFunctionFormDialog
          mode="edit"
          jobFunction={dialog.jobFunction}
          onClose={closeDialog}
          onSaved={handleSaved}
          onRefresh={reload}
          onGone={handleGone}
          returnFocusFallback={() => titleRef.current}
        />
      )}
      {dialog?.kind === 'status' && (
        <ResourceStatusDialog
          name={dialog.jobFunction.name}
          target={nextStatus(dialog.jobFunction.status)}
          copy={JOB_FUNCTION_STATUS_COPY}
          canManage={canManage}
          perform={async () =>
            outcomeOf(
              await dispatch(
                setJobFunctionStatus({
                  id: dialog.jobFunction.id,
                  status: nextStatus(dialog.jobFunction.status),
                }),
              ),
            )
          }
          onClose={closeDialog}
          onDone={handleStatusDone}
          onUnavailable={handleGone}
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
      <p>Não há mais funções.</p>
      <Link href={jobFunctionsHref({ page: 1, status })} className={RESOURCE_LINK_CLASS}>
        Ir para a primeira página
      </Link>
    </div>
  )
}
