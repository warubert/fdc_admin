import { describe, expect, it } from 'vitest'
import {
  CANCEL_REASON_LABELS,
  EVENT_KIND_LABELS,
  FULFILLMENT_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  SHIPMENT_STATUS_LABELS,
} from './orderLabels'

const PAID = /\bpag[oa]\b|pagamento (recebido|confirmado)/i

describe('rótulos dos pedidos', () => {
  it('pedido, pagamento e atendimento', () => {
    expect(ORDER_STATUS_LABELS).toEqual({
      awaiting_payment: 'Aguardando pagamento',
      confirmed: 'Confirmado',
      cancelled: 'Cancelado',
      expired: 'Vencido',
    })
    expect(PAYMENT_STATUS_LABELS).toEqual({ pending: 'Pendente', cancelled: 'Cancelado' })
    expect(FULFILLMENT_STATUS_LABELS).toEqual({
      unfulfilled: 'Não expedido',
      shipped: 'Expedido',
      delivered: 'Entregue',
      returned: 'Devolvido',
    })
  })

  it('expedição, eventos e motivos', () => {
    expect(SHIPMENT_STATUS_LABELS).toEqual({
      shipped: 'Expedido',
      in_transit: 'Em trânsito',
      out_for_delivery: 'Saiu para entrega',
      delivery_failed: 'Tentativa sem sucesso',
      delivered: 'Entregue',
      returned: 'Devolvido',
    })
    expect(EVENT_KIND_LABELS).toEqual({
      ...SHIPMENT_STATUS_LABELS,
      info_corrected: 'Correção de transportadora ou código',
    })
    expect(CANCEL_REASON_LABELS).toEqual({
      customer_request: 'Pedido do cliente',
      out_of_stock: 'Falta de estoque',
      payment_not_received: 'Pagamento não recebido',
      suspected_fraud: 'Suspeita de fraude',
      other: 'Outro',
      consumer_requested: 'Pedido pelo comprador',
      expired: 'Vencimento do prazo',
    })
  })

  it('nenhum rótulo afirma pagamento', () => {
    for (const map of [
      ORDER_STATUS_LABELS,
      PAYMENT_STATUS_LABELS,
      FULFILLMENT_STATUS_LABELS,
      SHIPMENT_STATUS_LABELS,
      EVENT_KIND_LABELS,
      CANCEL_REASON_LABELS,
    ]) {
      for (const label of Object.values(map)) expect(label).not.toMatch(PAID)
    }
  })
})
