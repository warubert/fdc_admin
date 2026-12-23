import { buttonClass } from '../../shared/ui/styles'
import { isNotStarted, type CostingError } from '../domain/costingError'
import { COST_NOT_STARTED, COST_ORDER_NOT_FOUND, costingErrorMessage } from './costingMessages'
import { COSTING_MESSAGE_CLASS } from './costingStyles'

/** Falha do custo real ou da variação: informativo (não iniciada), não encontrada ou erro. */
export function CostQueryFailure({ error, onRetry }: { error: CostingError; onRetry: () => void }) {
  if (isNotStarted(error)) return <p className={COSTING_MESSAGE_CLASS}>{COST_NOT_STARTED}</p>
  if (error.kind === 'not_found') {
    return <p className={COSTING_MESSAGE_CLASS}>{COST_ORDER_NOT_FOUND}</p>
  }
  return (
    <div className={COSTING_MESSAGE_CLASS}>
      <p role="alert">{costingErrorMessage('query', error).text}</p>
      <button type="button" className={buttonClass()} onClick={onRetry}>
        Tentar de novo
      </button>
    </div>
  )
}
