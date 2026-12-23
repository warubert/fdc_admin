import { formatOccurredAt } from '../../inventory/domain/stockFormat'
import { dueDateText } from '../domain/productionFormat'
import type { Order } from '../domain/productionOrder'
import { PRODUCTION_LIST_CLASS, PRODUCTION_PANEL_CLASS } from './productionStyles'

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-xs font-bold text-muted">{label}</dt>
      <dd className="m-0 wrap-anywhere">{children}</dd>
    </div>
  )
}

const instant = (iso: string | null) => (iso ? formatOccurredAt(iso) : null)

/** Dados da ordem e instantes do ciclo de vida; ids de usuário nunca aparecem. */
export function OrderDetails({ order }: { order: Order }) {
  const stamps: [string, string | null][] = [
    ['Criada em', instant(order.createdAt)],
    ['Planejada em', instant(order.plannedAt)],
    ['Liberada em', instant(order.releasedAt)],
    ['Iniciada em', instant(order.startedAt)],
    ['Concluída em', instant(order.completedAt)],
    ['Encerrada em', instant(order.closedAt)],
    ['Cancelada em', instant(order.cancelled?.at ?? null)],
  ]
  return (
    <div className={PRODUCTION_PANEL_CLASS}>
      <dl className={PRODUCTION_LIST_CLASS}>
        <Item label="Quantidade">{order.quantity}</Item>
        <Item label="Prazo">{dueDateText(order.dueDate)}</Item>
        <Item label="Ficha">Versão {order.specificationVersionNumber}</Item>
        <Item label="Peças boas">{order.goodQuantity}</Item>
        <Item label="Refugo">{order.scrapQuantity}</Item>
        {order.note !== null && <Item label="Observação">{order.note}</Item>}
        {stamps.map(
          ([label, value]) =>
            value !== null && (
              <Item key={label} label={label}>
                {value}
              </Item>
            ),
        )}
        {order.cancelled && <Item label="Motivo do cancelamento">{order.cancelled.reason}</Item>}
        {order.completionReason !== null && (
          <Item label="Motivo da conclusão">{order.completionReason}</Item>
        )}
        {order.closingNote !== null && (
          <Item label="Nota de encerramento">{order.closingNote}</Item>
        )}
      </dl>
      {order.pauses.length > 0 && (
        <div>
          <h3 className="text-sm font-bold">Pausas</h3>
          <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0">
            {order.pauses.map((pause) => (
              <li key={pause.pausedAt} className="wrap-anywhere">
                Pausada em {formatOccurredAt(pause.pausedAt)}: {pause.reason}
                {pause.resumedAt
                  ? ` — retomada em ${formatOccurredAt(pause.resumedAt)}`
                  : ' — ainda pausada'}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
