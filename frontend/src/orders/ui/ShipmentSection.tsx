import { formatStoreDateTime } from '../../shared/domain/storeTime'
import type { Shipment } from '../domain/order'
import { EVENT_KIND_LABELS, SHIPMENT_STATUS_LABELS } from '../domain/orderLabels'
import { DetailList } from './DetailList'
import { DetailSection } from './DetailSection'

/** Expedição e eventos, do mais antigo ao mais novo. */
export function ShipmentSection({ shipment }: { shipment: Shipment }) {
  return (
    <DetailSection title="Expedição">
      <DetailList
        rows={[
          ['Transportadora', shipment.carrier],
          ['Código de rastreio', shipment.trackingCode],
          ['Situação', SHIPMENT_STATUS_LABELS[shipment.status]],
          ['Expedido em', formatStoreDateTime(shipment.shippedAt)],
        ]}
      />
      <ol className="flex flex-col gap-2 text-sm" aria-label="Eventos de rastreio">
        {shipment.events.map((event) => (
          <li key={event.position} className="border-l-2 border-line pl-3 wrap-anywhere">
            <span className="font-bold">{EVENT_KIND_LABELS[event.kind]}</span>
            {' · '}
            {formatStoreDateTime(event.occurredAt)}
            {event.description && <p>{event.description}</p>}
            {(event.carrier || event.trackingCode) && (
              <p className="text-ink-soft">
                {[event.carrier, event.trackingCode].filter(Boolean).join(' · ')}
              </p>
            )}
          </li>
        ))}
      </ol>
    </DetailSection>
  )
}
