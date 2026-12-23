'use client'

import { useRef, useState } from 'react'
import { buttonClass } from '../../shared/ui/styles'
import { useAppDispatch } from '../../store/hooks'
import {
  cancelOrder,
  pauseOrder,
  planOrder,
  refreshSpecification,
  releaseOrder,
  resumeOrder,
  startOrder,
} from '../application/orderThunks'
import { orderActions } from '../domain/orderActions'
import type { Order } from '../domain/productionOrder'
import { ActionDialog } from './ActionDialog'
import { OrderDialog } from './OrderDialog'
import { ReasonDialog } from './ReasonDialog'
import { PRODUCTION_ACTIONS_CLASS } from './productionStyles'
import { useProductionWrite } from './useProductionWrite'

export type TransitionWrite = ReturnType<typeof useProductionWrite>

export interface OrderActionsProps {
  order: Order
  canManage: boolean
  write: TransitionWrite
  /** Transição em curso (local ou no store): botões desabilitados. */
  busy: boolean
  onReload: () => void
}

type DialogState = 'edit' | 'release' | 'cancel' | 'pause' | null

/** Ações de estado da ordem (só com `production.manage`; ações por estado — research R13). */
export function OrderActions({ order, canManage, write, busy, onReload }: OrderActionsProps) {
  const dispatch = useAppDispatch()
  const [dialog, setDialog] = useState<DialogState>(null)
  const editRef = useRef<HTMLButtonElement>(null)
  const dialogWrite = useProductionWrite()
  const actions = canManage ? orderActions(order.status) : []
  if (actions.length === 0) return null

  const open = (next: DialogState) => {
    dialogWrite.clearFailure()
    setDialog(next)
  }
  const close = () => setDialog(null)
  const fallback = () => editRef.current
  const send = (start: () => Promise<{ meta: object; payload?: unknown }>) => void write.run(start)

  return (
    <div className={PRODUCTION_ACTIONS_CLASS}>
      {actions.includes('edit') && (
        <button
          ref={editRef}
          type="button"
          className={buttonClass()}
          disabled={busy}
          onClick={() => open('edit')}
        >
          Editar
        </button>
      )}
      {actions.includes('refresh') && (
        <button
          type="button"
          className={buttonClass()}
          disabled={busy}
          onClick={() =>
            send(() => dispatch(refreshSpecification({ id: order.id, revision: order.revision })))
          }
        >
          Atualizar ficha
        </button>
      )}
      {actions.includes('plan') && (
        <button
          type="button"
          className={buttonClass({ variant: 'primary' })}
          disabled={busy}
          onClick={() =>
            send(() => dispatch(planOrder({ id: order.id, revision: order.revision })))
          }
        >
          Planejar
        </button>
      )}
      {actions.includes('release') && (
        <button
          type="button"
          className={buttonClass({ variant: 'primary' })}
          disabled={busy}
          onClick={() => open('release')}
        >
          Liberar
        </button>
      )}
      {actions.includes('start') && (
        <button
          type="button"
          className={buttonClass({ variant: 'primary' })}
          disabled={busy}
          onClick={() => send(() => dispatch(startOrder({ id: order.id })))}
        >
          Iniciar produção
        </button>
      )}
      {actions.includes('resume') && (
        <button
          type="button"
          className={buttonClass({ variant: 'primary' })}
          disabled={busy}
          onClick={() => send(() => dispatch(resumeOrder({ id: order.id })))}
        >
          Retomar
        </button>
      )}
      {actions.includes('pause') && (
        <button
          type="button"
          className={buttonClass()}
          disabled={busy}
          onClick={() => open('pause')}
        >
          Pausar
        </button>
      )}
      {actions.includes('cancel') && (
        <button
          type="button"
          className={buttonClass({ variant: 'danger' })}
          disabled={busy}
          onClick={() => open('cancel')}
        >
          Cancelar ordem
        </button>
      )}
      {dialog === 'release' && (
        <ActionDialog
          title="Liberar ordem?"
          description="As reservas de material serão criadas e a ordem poderá ser iniciada."
          confirmLabel="Confirmar liberação"
          write={dialogWrite}
          submit={() => dialogWrite.run(() => dispatch(releaseOrder({ id: order.id })))}
          onClose={close}
          onDone={close}
          onReload={onReload}
          returnFocusFallback={fallback}
        />
      )}
      {dialog === 'pause' && (
        <ReasonDialog
          title="Pausar ordem"
          confirmLabel="Confirmar pausa"
          write={dialogWrite}
          submit={(reason) => dialogWrite.run(() => dispatch(pauseOrder({ id: order.id, reason })))}
          onClose={close}
          onDone={close}
          onReload={onReload}
          returnFocusFallback={fallback}
        />
      )}
      {dialog === 'cancel' && (
        <ReasonDialog
          title="Cancelar ordem"
          description="A ordem será cancelada e as reservas de material, liberadas."
          confirmLabel="Confirmar cancelamento"
          danger
          write={dialogWrite}
          submit={(reason) =>
            dialogWrite.run(() => dispatch(cancelOrder({ id: order.id, reason })))
          }
          onClose={close}
          onDone={close}
          onReload={onReload}
          returnFocusFallback={fallback}
        />
      )}
      {dialog === 'edit' && (
        <OrderDialog
          mode="edit"
          order={order}
          onClose={close}
          onSaved={close}
          onReload={onReload}
          returnFocusFallback={fallback}
        />
      )}
    </div>
  )
}
