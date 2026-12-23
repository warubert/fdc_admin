'use client'

import { useAppDispatch } from '../../store/hooks'
import { recordEntry } from '../application/recordThunks'
import type { RecordKind, RecordRequestByKind } from '../domain/productionRecord'
import { useProductionWrite } from './useProductionWrite'
import { useRecordIntent } from './useRecordIntent'

/** Envio de um apontamento: uma chave por intenção, um envio por vez, sem repetição sozinha. */
export function useRecordSubmit<K extends RecordKind>(
  orderId: string,
  kind: K,
  page: number,
  onRecorded: () => void,
) {
  const dispatch = useAppDispatch()
  const write = useProductionWrite()
  const intents = useRecordIntent<RecordRequestByKind[K]>()

  async function submit(request: RecordRequestByKind[K]) {
    const intent = intents.intent(request)
    const outcome = await write.run(() =>
      dispatch(recordEntry({ id: orderId, kind, key: intent.key, request, page })),
    )
    if (outcome?.kind === 'done') {
      intents.reset()
      onRecorded()
    } else if (outcome?.kind === 'failed' && outcome.error.code === 'idempotency_key_reused') {
      // A chave recusada por reuso não serve mais; o reenvio usa uma nova.
      intents.reset()
    }
  }

  return { write, submit }
}
