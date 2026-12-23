'use client'

import { useId } from 'react'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { operationTransition } from '../application/orderThunks'
import { selectIsWriting } from '../state/productionSelectors'
import { AvailabilitySection } from './AvailabilitySection'
import { CompletionActions } from './CompletionActions'
import { OperationsTable } from './OperationsTable'
import { OrderActions } from './OrderActions'
import { OrderDetails } from './OrderDetails'
import { OrderFrame, type OrderViewContext } from './OrderFrame'
import { PlannedMaterialsTable } from './PlannedMaterialsTable'
import { PRODUCTION_MESSAGE_CLASS, PRODUCTION_SECTION_TITLE_CLASS } from './productionStyles'
import { ReservationsTable } from './ReservationsTable'
import { TransitionFailure } from './TransitionFailure'
import { useProductionWrite } from './useProductionWrite'

/** Resumo da ordem (`/producao/{id}`; contracts/ui-production.md). */
export function OrderScreen() {
  return <OrderFrame section="resumo">{(context) => <OrderSummary {...context} />}</OrderFrame>
}

function OrderSummary({ order, canManage, names, reload, left }: OrderViewContext) {
  const dispatch = useAppDispatch()
  const write = useProductionWrite()
  const writing = useAppSelector((state) => selectIsWriting(state, order.id))
  const busy = write.submitting || writing
  const materialsId = useId()
  const operationsId = useId()
  const reservationsId = useId()

  return (
    <>
      <OrderDetails order={order} />
      <OrderActions
        order={order}
        canManage={canManage}
        write={write}
        busy={busy}
        onReload={reload}
      />
      <CompletionActions order={order} canManage={canManage} onReload={reload} />
      <TransitionFailure
        failure={write.failure}
        disabled={busy}
        onReload={reload}
        onRetry={() => void write.retry()}
      />
      <section aria-labelledby={materialsId}>
        <h2 id={materialsId} className={PRODUCTION_SECTION_TITLE_CLASS}>
          Materiais
        </h2>
        {order.materials.length === 0 ? (
          <p className={PRODUCTION_MESSAGE_CLASS}>Os materiais aparecem após o planejamento.</p>
        ) : (
          <PlannedMaterialsTable materials={order.materials} materialName={names.materialName} />
        )}
      </section>
      <AvailabilitySection order={order} materialName={names.materialName} left={left} />
      {order.reservations.length > 0 && (
        <section aria-labelledby={reservationsId}>
          <h2 id={reservationsId} className={PRODUCTION_SECTION_TITLE_CLASS}>
            Reservas
          </h2>
          <ReservationsTable
            reservations={order.reservations}
            materials={order.materials}
            materialName={names.materialName}
          />
        </section>
      )}
      <section aria-labelledby={operationsId}>
        <h2 id={operationsId} className={PRODUCTION_SECTION_TITLE_CLASS}>
          Operações
        </h2>
        {order.operations.length === 0 ? (
          <p className={PRODUCTION_MESSAGE_CLASS}>As operações aparecem após o planejamento.</p>
        ) : (
          <OperationsTable
            order={order}
            workCenterName={names.workCenterName}
            machineName={names.machineName}
            canManage={canManage}
            busy={busy}
            onAction={(operation, action) =>
              void write.run(() =>
                dispatch(operationTransition({ id: order.id, operationId: operation.id, action })),
              )
            }
          />
        )}
      </section>
    </>
  )
}
