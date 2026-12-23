'use client'

import { useRef, useState } from 'react'
import { selectIsAuthenticated } from '../../identity/state/selectors'
import { formatMoney } from '../../shared/domain/decimalDisplay'
import { Dialog } from '../../shared/ui/Dialog'
import { buttonClass, dialogActionsClass, formErrorClass } from '../../shared/ui/styles'
import { useAppDispatch, useAppSelector, useAppStore } from '../../store/hooks'
import { fixStandardCost, issueCostingIdempotencyKey } from '../application/variantCostThunks'
import { intentFor, type CostingIntent } from '../domain/costingIntent'
import type { StandardCost } from '../domain/variantCost'
import { selectCanManageCosting } from '../state/costingSelectors'
import { costingErrorMessage, type CostingMessage } from './costingMessages'
import { outcomeOf } from './outcome'

export interface FixStandardCostDialogProps {
  variantId: string
  sku: string
  /** Total da estimativa completa, como a API devolveu. */
  total: string
  onClose: () => void
  /** O padrão foi fixado. */
  onFixed: (standardCost: StandardCost) => void
  /** O custo mudou (ou a chave não serve mais): fecha e recarrega o custo. */
  onReload: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/**
 * Confirmação de "Fixar custo padrão": um `POST` sem corpo por confirmação (duplo clique
 * ignorado). A chave nasce na primeira confirmação; "Tentar de novo" após resultado incerto a
 * reutiliza (research R5). Nada é repetido sozinho.
 */
export function FixStandardCostDialog({
  variantId,
  sku,
  total,
  onClose,
  onFixed,
  onReload,
  returnFocusFallback,
}: FixStandardCostDialogProps) {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const canManage = useAppSelector(selectCanManageCosting)
  const [failure, setFailure] = useState<CostingMessage | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const busyRef = useRef(false)
  const intentRef = useRef<CostingIntent | null>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  async function handleConfirm() {
    if (busyRef.current || !canManage) return
    const intent = intentFor(intentRef.current, '', () => dispatch(issueCostingIdempotencyKey()))
    intentRef.current = intent
    busyRef.current = true
    setSubmitting(true)
    setFailure(null)
    const outcome = outcomeOf<StandardCost>(
      await dispatch(fixStandardCost({ variantId, idempotencyKey: intent.key })),
    )
    busyRef.current = false
    setSubmitting(false)
    if (outcome.kind === 'done') {
      intentRef.current = null
      onFixed(outcome.value)
      return
    }
    if (outcome.kind === 'discarded') return
    const { error } = outcome
    // Sessão encerrada pela renovação recusada: o SessionGate leva ao login, sem mensagem.
    if (error.kind === 'unauthorized' && !selectIsAuthenticated(store.getState())) return
    // A chave recusada por reuso não serve mais; as demais ficam para o reenvio idêntico.
    if (error.code === 'idempotency_key_reused') intentRef.current = null
    setFailure(costingErrorMessage('fix', error))
  }

  return (
    <Dialog
      title="Fixar custo padrão"
      description={`Fixar o custo estimado de ${formatMoney(total)} como custo padrão de ${sku}?`}
      onRequestClose={() => {
        if (!submitting) onClose()
      }}
      initialFocusRef={cancelRef}
      returnFocusFallback={returnFocusFallback}
    >
      <div aria-busy={submitting} className="flex flex-col gap-3.5">
        {failure && (
          <div className="flex flex-col items-start gap-2">
            <p className={formErrorClass} role="alert">
              {failure.text}
            </p>
            {failure.reload && (
              <button type="button" className={buttonClass()} onClick={onReload}>
                Recarregar custo
              </button>
            )}
          </div>
        )}
        <div className={dialogActionsClass}>
          <button
            ref={cancelRef}
            type="button"
            className={buttonClass()}
            disabled={submitting}
            onClick={onClose}
          >
            Cancelar
          </button>
          {!failure?.reload && (
            <button
              type="button"
              className={buttonClass({ variant: 'primary' })}
              disabled={submitting || !canManage}
              onClick={() => void handleConfirm()}
            >
              {failure?.uncertain ? 'Tentar de novo' : 'Fixar'}
            </button>
          )}
        </div>
      </div>
    </Dialog>
  )
}
