'use client'

import { useState } from 'react'
import { buttonClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { closeOrder, completeOrder } from '../application/recordThunks'
import { orderActions } from '../domain/orderActions'
import type { Order } from '../domain/productionOrder'
import { validateClosingNote, validateCompletionReason } from '../domain/reasonDraft'
import { selectIsWriting } from '../state/productionSelectors'
import { ActionDialog } from './ActionDialog'
import { PRODUCTION_ACTIONS_CLASS } from './productionStyles'
import { useProductionWrite } from './useProductionWrite'

export interface CompletionActionsProps {
  order: Order
  canManage: boolean
  onReload: () => void
}

type Dialog = 'complete' | 'close' | null

/** "Concluir ordem" (em produção) e "Encerrar ordem" (concluída), sempre com confirmação. */
export function CompletionActions({ order, canManage, onReload }: CompletionActionsProps) {
  const dispatch = useAppDispatch()
  const write = useProductionWrite()
  const writing = useAppSelector((state) => selectIsWriting(state, order.id))
  const [dialog, setDialog] = useState<Dialog>(null)
  const actions = canManage ? orderActions(order.status) : []
  const canComplete = actions.includes('complete')
  const canClose = actions.includes('close')
  if (!canComplete && !canClose) return null
  const busy = writing || write.submitting
  const open = (next: Dialog) => {
    write.clearFailure()
    setDialog(next)
  }
  const close = () => setDialog(null)
  const fallback = () => document.getElementById(`finish-${order.id}`)

  return (
    <div className={PRODUCTION_ACTIONS_CLASS}>
      {canComplete && (
        <button
          id={`finish-${order.id}`}
          type="button"
          className={buttonClass({ variant: 'primary' })}
          disabled={busy}
          onClick={() => open('complete')}
        >
          Concluir ordem
        </button>
      )}
      {canClose && (
        <button
          id={`finish-${order.id}`}
          type="button"
          className={buttonClass({ variant: 'primary' })}
          disabled={busy}
          onClick={() => open('close')}
        >
          Encerrar ordem
        </button>
      )}
      {dialog === 'complete' && (
        <ActionDialog
          title="Concluir ordem"
          description={
            order.goodQuantity < order.quantity
              ? `Peças boas ${order.goodQuantity} de ${order.quantity}. Informe o motivo da conclusão com peças faltando.`
              : 'Todas as operações precisam estar concluídas.'
          }
          confirmLabel="Confirmar conclusão"
          field={{
            label: 'Motivo',
            validate: (text) => validateCompletionReason(text, order.goodQuantity, order.quantity),
            errors: {
              required: 'Informe o motivo da conclusão com peças faltando.',
              too_long: 'O motivo deve ter até 500 caracteres.',
            },
          }}
          write={write}
          submit={(reason) => write.run(() => dispatch(completeOrder({ id: order.id, reason })))}
          onClose={close}
          onDone={close}
          onReload={onReload}
          returnFocusFallback={fallback}
        />
      )}
      {dialog === 'close' && (
        <ActionDialog
          title="Encerrar ordem"
          description="As reservas restantes serão liberadas. A ordem não poderá mais ser alterada."
          confirmLabel="Confirmar encerramento"
          field={{
            label: 'Nota (opcional)',
            validate: validateClosingNote,
            errors: { too_long: 'A nota deve ter até 500 caracteres.' },
          }}
          write={write}
          submit={(note) => write.run(() => dispatch(closeOrder({ id: order.id, note })))}
          onClose={close}
          onDone={close}
          onReload={onReload}
          returnFocusFallback={fallback}
        />
      )}
    </div>
  )
}
