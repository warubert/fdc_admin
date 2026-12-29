import { createAction } from '@reduxjs/toolkit'
import type { Shipment } from '../domain/order'

/** O servidor devolveu a expedição atual do pedido (antes da releitura do pedido). */
export const shipmentReceived = createAction<{ orderId: string; shipment: Shipment }>(
  'orders/shipmentReceived',
)
