import Link from 'next/link'
import { formatBrl } from '../../catalog/domain/money'
import { formatDateText } from '../../shared/domain/dateText'
import { formatStoreDateTime } from '../../shared/domain/storeTime'
import type { OrderDetail } from '../domain/order'
import { CANCEL_REASON_LABELS } from '../domain/orderLabels'
import { DetailList } from './DetailList'
import { DetailSection } from './DetailSection'
import { OrderItemsTable } from './OrderItemsTable'
import { customerOrdersPath } from './orderRoute'
import { MESSAGE_LINK_CLASS } from './orderStyles'
import { ShipmentSection } from './ShipmentSection'

const instant = (value: string | null) => (value ? formatStoreDateTime(value) : null)

/** Dados do pedido, só para leitura (FR-007 a FR-009). */
export function OrderSections({ order }: { order: OrderDetail }) {
  const { shippingAddress: address, contact, shipping } = order
  return (
    <>
      <DetailSection title="Resumo">
        <DetailList
          rows={[
            ['Criado em', instant(order.createdAt)],
            ['Prazo de pagamento', instant(order.expiresAt)],
            ['Confirmado em', instant(order.confirmedAt)],
            ['Cancelado em', instant(order.cancelledAt)],
            [
              'Motivo do cancelamento',
              order.cancelReason ? CANCEL_REASON_LABELS[order.cancelReason] : null,
            ],
            ['Observação do cancelamento', order.cancelNote],
          ]}
        />
        {order.customerId && (
          <p className="text-sm">
            <Link href={customerOrdersPath(order.customerId)} className={MESSAGE_LINK_CLASS}>
              Ver pedidos deste cliente
            </Link>
          </p>
        )}
      </DetailSection>
      <DetailSection title="Itens">
        <OrderItemsTable items={order.items} />
      </DetailSection>
      <DetailSection title="Totais">
        <DetailList
          rows={[
            ['Subtotal', formatBrl(order.subtotal)],
            ['Desconto', formatBrl(order.discount)],
            ['Frete', formatBrl(order.shippingFee)],
            ['Total', formatBrl(order.total)],
          ]}
        />
        {order.coupon && <p className="text-sm">Cupom {order.coupon.code}</p>}
      </DetailSection>
      <DetailSection title="Contato">
        <DetailList
          rows={[
            ['Nome', contact.name],
            ['E-mail', contact.email],
            ['Telefone', contact.phone],
          ]}
        />
      </DetailSection>
      <DetailSection title="Entrega">
        <address className="text-sm wrap-anywhere not-italic">
          <p>{address.recipientName}</p>
          <p>
            {address.street}, {address.number}
          </p>
          {address.complement && <p>{address.complement}</p>}
          <p>
            {address.district}, {address.city} - {address.state}
          </p>
          <p>
            CEP {address.postalCode}, {address.country}
          </p>
        </address>
        <p className="text-sm">
          {shipping.methodName}: {formatBrl(shipping.fee)}
        </p>
        <p className="text-sm">
          Previsão: de {formatDateText(shipping.earliestDate)} a{' '}
          {formatDateText(shipping.latestDate)}
        </p>
      </DetailSection>
      {order.shipment && <ShipmentSection shipment={order.shipment} />}
    </>
  )
}
