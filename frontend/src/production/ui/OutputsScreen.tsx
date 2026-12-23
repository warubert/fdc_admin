'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import {
  TABLE_ACTIONS_CELL_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_HEADER_CLASS,
  TABLE_ROW_CLASS,
} from '../../catalog/ui/catalogStyles'
import { ListPagination } from '../../catalog/ui/ListPagination'
import { selectIsSwitchingTenant } from '../../identity/state/selectors'
import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import { variantStockHref } from '../../inventory/ui/stockRoute'
import { buttonClass, textLinkClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadOutputs, reverseOutput } from '../application/recordThunks'
import { orderActions } from '../domain/orderActions'
import { RECORDS_PAGE_SIZE } from '../domain/productionPagination'
import type { ProductionOutput } from '../domain/productionRecord'
import { selectOutputsEntry } from '../state/productionSelectors'
import { CompletionActions } from './CompletionActions'
import { OrderFrame, type OrderViewContext } from './OrderFrame'
import { OutputDialog } from './OutputDialog'
import { ReasonDialog } from './ReasonDialog'
import { productionMessage } from './productionMessages'
import {
  PRODUCTION_MESSAGE_CLASS,
  PRODUCTION_NUMBER_CLASS,
  PRODUCTION_PANEL_CLASS,
} from './productionStyles'
import { useProductionWrite } from './useProductionWrite'
import { useRecordIntent } from './useRecordIntent'

/** Entregas, conclusão e encerramento (`/producao/{id}/entregas`). */
export function OutputsScreen() {
  return <OrderFrame section="entregas">{(context) => <OutputsView {...context} />}</OrderFrame>
}

function OutputsView({ order, canManage, variantRef, reload, left }: OrderViewContext) {
  const dispatch = useAppDispatch()
  const switching = useAppSelector(selectIsSwitchingTenant)
  const entry = useAppSelector((state) => selectOutputsEntry(state, order.id))
  const [page, setPage] = useState(1)
  const [registering, setRegistering] = useState(false)
  const [reversing, setReversing] = useState<ProductionOutput | null>(null)
  const reverseWrite = useProductionWrite()
  const intents = useRecordIntent<{ entryId: string; reason: string }>()
  const blocked = switching || left

  useEffect(() => {
    if (!blocked) void dispatch(loadOutputs({ orderId: order.id, page }))
  }, [blocked, dispatch, order.id, page])

  const actions = canManage ? orderActions(order.status) : []
  const canRecord = actions.includes('record')
  const canReverse = actions.includes('reverse')
  const data = entry.value?.page === page ? entry.value : undefined
  const fallback = () => document.getElementById('register-output')

  return (
    <div className="flex flex-col gap-4">
      <div
        className={`${PRODUCTION_PANEL_CLASS} flex flex-wrap items-center justify-between gap-3`}
      >
        <p className="font-bold">
          Peças boas {order.goodQuantity} de {order.quantity}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {variantRef && (
            <Link
              href={variantStockHref(variantRef.productId, variantRef.variantId)}
              className={textLinkClass}
            >
              Ver estoque da variante
            </Link>
          )}
          {canRecord && (
            <button
              id="register-output"
              type="button"
              className={buttonClass({ variant: 'primary' })}
              onClick={() => setRegistering(true)}
            >
              Registrar entrega
            </button>
          )}
        </div>
      </div>
      <CompletionActions order={order} canManage={canManage} onReload={reload} />
      {entry.status === 'failed' && (
        <div className={PRODUCTION_MESSAGE_CLASS}>
          <p role="alert">
            {productionMessage(entry.error ?? { kind: 'unexpected' }, 'query').text}
          </p>
          <button
            type="button"
            className={buttonClass()}
            onClick={() => void dispatch(loadOutputs({ orderId: order.id, page }))}
          >
            Tentar de novo
          </button>
        </div>
      )}
      {entry.status === 'loading' && !data && (
        <p className={PRODUCTION_MESSAGE_CLASS} role="status" aria-busy="true">
          Carregando entregas…
        </p>
      )}
      {data && data.items.length === 0 && (
        <p className={PRODUCTION_MESSAGE_CLASS}>Nenhuma entrega registrada.</p>
      )}
      {data && data.items.length > 0 && (
        <>
          <p className={PRODUCTION_MESSAGE_CLASS}>
            {data.total} {data.total === 1 ? 'entrega registrada' : 'entregas registradas'}.
          </p>
          <table className={TABLE_CLASS} aria-label="Entregas">
            <thead className={TABLE_HEAD_CLASS}>
              <tr>
                {['Data', 'Quantidade', 'Situação', ...(canReverse ? ['Ações'] : [])].map(
                  (label) => (
                    <th key={label} scope="col" className={TABLE_HEADER_CLASS}>
                      {label}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={item.id} className={TABLE_ROW_CLASS}>
                  <td data-label="Data" className={TABLE_CELL_CLASS}>
                    {formatOccurredAt(item.recordedAt)}
                  </td>
                  <td
                    data-label="Quantidade"
                    className={`${TABLE_CELL_CLASS} ${PRODUCTION_NUMBER_CLASS}`}
                  >
                    {item.quantity}
                  </td>
                  <td data-label="Situação" className={TABLE_CELL_CLASS}>
                    {item.reversal
                      ? `Estornada em ${formatOccurredAt(item.reversal.at)}${item.reversal.reason ? `: ${item.reversal.reason}` : ''}`
                      : 'Ativa'}
                  </td>
                  {canReverse && (
                    <td data-label="Ações" className={TABLE_ACTIONS_CELL_CLASS}>
                      {item.reversal === null && (
                        <button
                          type="button"
                          className={buttonClass({ variant: 'ghost', size: 'sm' })}
                          aria-label={`Estornar entrega de ${item.quantity} peças`}
                          onClick={() => {
                            reverseWrite.clearFailure()
                            setReversing(item)
                          }}
                        >
                          Estornar
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {(page > 1 || data?.hasNext === true) && (
        <ListPagination
          label="Paginação das entregas"
          page={page}
          itemCount={data?.items.length ?? 0}
          pageSize={RECORDS_PAGE_SIZE}
          loading={entry.status === 'loading'}
          onNavigate={setPage}
        />
      )}
      {registering && (
        <OutputDialog
          orderId={order.id}
          page={page}
          onClose={() => setRegistering(false)}
          onRecorded={() => setRegistering(false)}
          onReload={reload}
          returnFocusFallback={fallback}
        />
      )}
      {reversing && (
        <ReasonDialog
          title="Estornar entrega"
          description="O estorno retira as peças do estoque da variante; a entrega original permanece no histórico."
          confirmLabel="Confirmar estorno"
          danger
          write={reverseWrite}
          submit={async (reason) => {
            const intent = intents.intent({ entryId: reversing.id, reason })
            const outcome = await reverseWrite.run(() =>
              dispatch(
                reverseOutput({
                  id: order.id,
                  entryId: reversing.id,
                  key: intent.key,
                  reason,
                  page,
                }),
              ),
            )
            if (outcome?.kind === 'failed' && outcome.error.code === 'idempotency_key_reused') {
              intents.reset()
            }
            return outcome
          }}
          onClose={() => setReversing(null)}
          onDone={() => setReversing(null)}
          onReload={reload}
          returnFocusFallback={fallback}
        />
      )}
    </div>
  )
}
