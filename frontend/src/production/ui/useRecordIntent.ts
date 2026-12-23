'use client'

import { useRef } from 'react'
import { useAppDispatch } from '../../store/hooks'
import { issueProductionIdempotencyKey } from '../application/orderThunks'
import { nextProductionIntent, type ProductionIntent } from '../domain/productionIntent'

/**
 * Chave de idempotência por intenção (research R5): o mesmo pedido normalizado reutiliza a
 * chave ("Tentar de novo" não duplica o registro); qualquer mudança gera uma chave nova.
 */
export function useRecordIntent<R extends object>() {
  const dispatch = useAppDispatch()
  const ref = useRef<ProductionIntent<R> | null>(null)
  return {
    intent(request: R): ProductionIntent<R> {
      const next = nextProductionIntent(ref.current, request, () =>
        dispatch(issueProductionIdempotencyKey()),
      )
      ref.current = next
      return next
    },
    /** Descarta a intenção (chave recusada por reuso ou registro concluído). */
    reset() {
      ref.current = null
    },
  }
}
