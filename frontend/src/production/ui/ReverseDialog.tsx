'use client'

import { useAppDispatch } from '../../store/hooks'
import { reverseEntry } from '../application/recordThunks'
import type { RecordKind } from '../domain/productionRecord'
import { ReasonDialog } from './ReasonDialog'
import { useProductionWrite } from './useProductionWrite'
import { useRecordIntent } from './useRecordIntent'

export interface ReverseDialogProps {
  orderId: string
  kind: RecordKind
  entryId: string
  page: number
  onClose: () => void
  onDone: () => void
  onReload: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** "Estornar registro": confirmação com motivo; chave por intenção (mesmo motivo, mesma chave). */
export function ReverseDialog({
  orderId,
  kind,
  entryId,
  page,
  onClose,
  onDone,
  onReload,
  returnFocusFallback,
}: ReverseDialogProps) {
  const dispatch = useAppDispatch()
  const write = useProductionWrite()
  const intents = useRecordIntent<{ entryId: string; reason: string }>()
  return (
    <ReasonDialog
      title="Estornar registro"
      description="O estorno cria um lançamento inverso; o registro original permanece no histórico."
      confirmLabel="Confirmar estorno"
      danger
      write={write}
      submit={async (reason) => {
        const intent = intents.intent({ entryId, reason })
        const outcome = await write.run(() =>
          dispatch(reverseEntry({ id: orderId, kind, entryId, key: intent.key, reason, page })),
        )
        if (outcome?.kind === 'failed' && outcome.error.code === 'idempotency_key_reused') {
          intents.reset()
        }
        return outcome
      }}
      onClose={onClose}
      onDone={onDone}
      onReload={onReload}
      returnFocusFallback={returnFocusFallback}
    />
  )
}
