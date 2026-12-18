import { STOCK_FAILED_CLASS, STOCK_RETRY_BUTTON_CLASS } from '../../inventory/ui/stockStyles'
import { formatMaterialQuantity } from '../domain/materialStockFormat'
import type { Loadable } from '../state/materialStockSlice'
import type { MaterialBalance } from '../domain/materialStock'
import { BALANCE_FAILED, BALANCE_LABEL, BALANCE_LOADING } from './materialStockMessages'

export interface MaterialBalanceSummaryProps {
  balance: Loadable<MaterialBalance>
  onRetry: () => void
}

/** "Saldo atual" na unidade-base: valor, carregando ou falha com nova tentativa. */
export function MaterialBalanceSummary({ balance, onRetry }: MaterialBalanceSummaryProps) {
  let value
  if (balance.data) {
    value = (
      <p className="font-display text-2xl font-bold">
        {formatMaterialQuantity(balance.data.quantity, balance.data.unit)}
      </p>
    )
  } else if (balance.status === 'failed') {
    value = (
      <p className={STOCK_FAILED_CLASS}>
        {BALANCE_FAILED}
        <button type="button" className={STOCK_RETRY_BUTTON_CLASS} onClick={onRetry}>
          Tentar de novo
        </button>
      </p>
    )
  } else {
    value = <p aria-busy="true">{BALANCE_LOADING}</p>
  }
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="text-sm text-ink-soft">{BALANCE_LABEL}</p>
      {value}
    </div>
  )
}
