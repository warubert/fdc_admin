import { useRateLimitCountdown } from '../../identity/ui/useRateLimitCountdown'
import { useAppSelector } from '../../store/hooks'
import { selectOrderAction } from '../state/ordersSelectors'

/** Envios bloqueados: há uma ação em andamento ou a espera de um `429` não terminou. */
export function useOrderBlocked() {
  const { status, error } = useAppSelector(selectOrderAction)
  const waiting = useRateLimitCountdown(error?.retryUntil ?? null)
  return status === 'pending' || waiting > 0
}
