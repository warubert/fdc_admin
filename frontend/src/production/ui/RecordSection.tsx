'use client'

import { useEffect, useId, useState, type ReactNode } from 'react'
import { ListPagination } from '../../catalog/ui/ListPagination'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { buttonClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadRecords } from '../application/recordThunks'
import { RECORDS_PAGE_SIZE } from '../domain/productionPagination'
import type { Order } from '../domain/productionOrder'
import type { ProductionRecord, RecordKind } from '../domain/productionRecord'
import { selectRecordsEntry } from '../state/productionSelectors'
import { productionMessage } from './productionMessages'
import { PRODUCTION_MESSAGE_CLASS, PRODUCTION_SECTION_TITLE_CLASS } from './productionStyles'
import { RecordTable } from './RecordTable'
import { ReverseDialog } from './ReverseDialog'
import type { useProductionReferences } from './useProductionReferences'

export interface RecordSectionProps {
  kind: RecordKind
  title: string
  openLabel: string
  order: Order
  names: ReturnType<typeof useProductionReferences>
  employeeName: (id: string) => string | null
  canManage: boolean
  left: boolean
  onReload: () => void
  /** Aviso no lugar do botão de registro (ex.: sem permissão para ver colaboradores). */
  notice?: string
  /** `false` esconde o botão de registro (ex.: sem colaboradores). */
  canRegister?: boolean
  renderDialog: (props: {
    page: number
    onClose: () => void
    onRecorded: () => void
    returnFocusFallback: () => HTMLElement | null
  }) => ReactNode
}

/** Uma seção de apontamentos: lista paginada, registro e estorno. */
export function RecordSection({
  kind,
  title,
  openLabel,
  order,
  names,
  employeeName,
  canManage,
  left,
  onReload,
  notice,
  canRegister = true,
  renderDialog,
}: RecordSectionProps) {
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const entry = useAppSelector((state) => selectRecordsEntry(state, order.id, kind))
  const [page, setPage] = useState(1)
  const [registering, setRegistering] = useState(false)
  const [reversing, setReversing] = useState<ProductionRecord | null>(null)
  const titleId = useId()
  const blocked = switching || left

  useEffect(() => {
    if (!blocked) void dispatch(loadRecords({ orderId: order.id, kind, page }))
  }, [blocked, dispatch, order.id, kind, page])

  const inProduction = order.status === 'in_progress'
  const canWrite = canManage && inProduction
  const records = entry.value?.page === page ? entry.value.items : []
  const loading = entry.status === 'loading'
  const fallback = () => document.getElementById(`${titleId}-open`)

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={titleId} className={PRODUCTION_SECTION_TITLE_CLASS}>
          {title}
        </h2>
        {canWrite && canRegister && (
          <button
            id={`${titleId}-open`}
            type="button"
            className={buttonClass({ variant: 'primary' })}
            onClick={() => setRegistering(true)}
          >
            {openLabel}
          </button>
        )}
      </div>
      {notice && <p className={PRODUCTION_MESSAGE_CLASS}>{notice}</p>}
      {entry.status === 'failed' && (
        <div className={PRODUCTION_MESSAGE_CLASS}>
          <p role="alert">
            {productionMessage(entry.error ?? { kind: 'unexpected' }, 'query').text}
          </p>
          <button
            type="button"
            className={buttonClass()}
            onClick={() => void dispatch(loadRecords({ orderId: order.id, kind, page }))}
          >
            Tentar de novo
          </button>
        </div>
      )}
      {entry.status === 'ready' && records.length === 0 && (
        <p className={PRODUCTION_MESSAGE_CLASS}>Nenhum registro.</p>
      )}
      {entry.status === 'loading' && entry.value === undefined && (
        <p className={PRODUCTION_MESSAGE_CLASS} role="status" aria-busy="true">
          Carregando…
        </p>
      )}
      {records.length > 0 && (
        <RecordTable
          kind={kind}
          title={title}
          records={records}
          order={order}
          names={names}
          employeeName={employeeName}
          canReverse={canWrite}
          busy={false}
          onReverse={setReversing}
        />
      )}
      {(page > 1 || entry.value?.hasNext === true) && (
        <ListPagination
          label={`Paginação de ${title.toLowerCase()}`}
          page={page}
          itemCount={records.length}
          pageSize={RECORDS_PAGE_SIZE}
          loading={loading}
          onNavigate={setPage}
        />
      )}
      {registering &&
        renderDialog({
          page,
          onClose: () => setRegistering(false),
          onRecorded: () => setRegistering(false),
          returnFocusFallback: fallback,
        })}
      {reversing && (
        <ReverseDialog
          orderId={order.id}
          kind={kind}
          entryId={reversing.id}
          page={page}
          onClose={() => setReversing(null)}
          onDone={() => setReversing(null)}
          onReload={onReload}
          returnFocusFallback={fallback}
        />
      )}
    </section>
  )
}
