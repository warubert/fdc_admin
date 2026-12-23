import { buttonClass, formErrorClass } from '../../shared/ui/styles'
import type { ProductionMessage } from './productionMessages'

export interface TransitionFailureProps {
  failure: ProductionMessage | null
  disabled?: boolean
  onReload: () => void
  onRetry: () => void
}

/** Recusa de uma transição: mensagem em português, "Recarregar ordem" e "Tentar de novo". */
export function TransitionFailure({
  failure,
  disabled = false,
  onReload,
  onRetry,
}: TransitionFailureProps) {
  if (!failure) return null
  return (
    <div className="flex flex-col items-start gap-2">
      <p className={formErrorClass} role="alert">
        {failure.text}
      </p>
      {(failure.reload || failure.retry) && (
        <div className="flex flex-wrap gap-2">
          {failure.reload && (
            <button type="button" className={buttonClass()} onClick={onReload}>
              Recarregar ordem
            </button>
          )}
          {failure.retry && (
            <button type="button" className={buttonClass()} disabled={disabled} onClick={onRetry}>
              Tentar de novo
            </button>
          )}
        </div>
      )}
    </div>
  )
}
