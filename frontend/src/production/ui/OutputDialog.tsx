'use client'

import { useRef, useState } from 'react'
import { useAppDispatch } from '../../store/hooks'
import { recordOutput } from '../application/recordThunks'
import { validateOutputQuantity } from '../domain/recordDrafts'
import { RecordForm, TextField } from './RecordForm'
import { piecesMessage } from './recordMessages'
import { OUTPUT_CONFLICT_TEXTS } from './productionMessages'
import { useProductionWrite } from './useProductionWrite'
import { useRecordIntent } from './useRecordIntent'

export interface OutputDialogProps {
  orderId: string
  page: number
  onClose: () => void
  onRecorded: () => void
  onReload: () => void
  returnFocusFallback?: () => HTMLElement | null
}

/** "Registrar entrega": peças inteiras de 1 a 1.000.000; chave por intenção (R5). */
export function OutputDialog({
  orderId,
  page,
  onClose,
  onRecorded,
  onReload,
  returnFocusFallback,
}: OutputDialogProps) {
  const dispatch = useAppDispatch()
  const write = useProductionWrite(OUTPUT_CONFLICT_TEXTS)
  const intents = useRecordIntent<{ quantity: number }>()
  const [text, setText] = useState('')
  const [error, setError] = useState<ReturnType<typeof piecesMessage> | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleSubmit() {
    const parsed = validateOutputQuantity(text)
    if (!parsed.ok) {
      setError(piecesMessage(parsed.error))
      return
    }
    setError(null)
    const intent = intents.intent({ quantity: parsed.value })
    const outcome = await write.run(() =>
      dispatch(recordOutput({ id: orderId, key: intent.key, quantity: parsed.value, page })),
    )
    if (outcome?.kind === 'done') {
      intents.reset()
      onRecorded()
    } else if (outcome?.kind === 'failed' && outcome.error.code === 'idempotency_key_reused') {
      intents.reset()
    }
  }

  return (
    <RecordForm
      title="Registrar entrega"
      dirty={text !== ''}
      submitting={write.submitting}
      failure={write.failure}
      onSubmit={() => void handleSubmit()}
      onClose={onClose}
      onReload={onReload}
      initialFocusRef={inputRef}
      returnFocusFallback={returnFocusFallback}
    >
      <TextField
        label="Quantidade"
        inputMode="numeric"
        value={text}
        inputRef={inputRef}
        disabled={write.submitting}
        error={error}
        onChange={(value) => {
          setText(value)
          write.clearFailure()
        }}
      />
    </RecordForm>
  )
}
