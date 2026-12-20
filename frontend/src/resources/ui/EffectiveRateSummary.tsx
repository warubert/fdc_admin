import { buttonClass } from '../../shared/ui/styles'
import { formatCivilDate } from '../domain/civilDate'
import type { EffectiveRate } from '../domain/rate'
import { formatRateBrl } from '../domain/resourceFormat'
import type { ResourceError } from '../domain/resourceError'
import type { LoadState } from '../state/workCentersSlice'
import { NO_EFFECTIVE_RATE, resourceErrorMessage } from './resourceMessages'
import { RESOURCE_DATA_LABEL_CLASS, RESOURCE_MESSAGE_CLASS } from './resourcesStyles'

export interface EffectiveRateSummaryProps {
  value: EffectiveRate | null
  load: LoadState
  error: ResourceError | null
  onRetry: () => void
}

/** "Taxa vigente hoje": a resposta do servidor para a data UTC de hoje. */
export function EffectiveRateSummary({ value, load, error, onRetry }: EffectiveRateSummaryProps) {
  let content
  if (load === 'failed' && error) {
    content = (
      <div className={RESOURCE_MESSAGE_CLASS}>
        <p role="alert">{resourceErrorMessage('resource_query', error).text}</p>
        <button type="button" className={buttonClass()} onClick={onRetry}>
          Tentar novamente
        </button>
      </div>
    )
  } else if (value === null) {
    content = <p className="text-sm text-ink-soft">Carregando taxa vigente…</p>
  } else if (value.rate === null) {
    content = <p className="text-lg font-bold">{NO_EFFECTIVE_RATE}</p>
  } else {
    content = (
      <>
        <p className="text-lg font-bold">
          {formatRateBrl(value.rate.hourlyRate)} por hora desde{' '}
          {formatCivilDate(value.rate.effectiveFrom)}
        </p>
        {value.rate.ownerKind === 'machine' && (
          <ul className="mt-1 flex flex-wrap gap-x-5 text-sm text-ink-soft">
            <li>Depreciação: {formatRateBrl(value.rate.depreciationPerHour)}</li>
            <li>Energia: {formatRateBrl(value.rate.energyPerHour)}</li>
            <li>Manutenção: {formatRateBrl(value.rate.maintenancePerHour)}</li>
          </ul>
        )}
      </>
    )
  }
  return (
    <div className="mt-4">
      <p className={RESOURCE_DATA_LABEL_CLASS}>Taxa vigente hoje</p>
      {content}
    </div>
  )
}
