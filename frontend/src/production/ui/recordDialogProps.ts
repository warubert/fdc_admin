import type { Order } from '../domain/productionOrder'
import type { useProductionReferences } from './useProductionReferences'

export interface RecordDialogProps {
  order: Order
  names: ReturnType<typeof useProductionReferences>
  /** Página visível da lista, recarregada depois do registro. */
  page: number
  onClose: () => void
  onRecorded: () => void
  onReload: () => void
  returnFocusFallback?: () => HTMLElement | null
}
