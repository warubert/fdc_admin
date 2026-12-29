# Data Model: Pedidos (etapa 21)

Tipos do domínio do frontend (sem React, Redux nem HTTP), derivados de
[openapi-admin-orders.yaml](../../docs/openapi-admin-orders.yaml) v1.0.0 e
[openapi-admin-notifications.yaml](../../docs/openapi-admin-notifications.yaml) v1.2.0. Dinheiro
é sempre texto decimal (`Money`, `^[0-9]+\.[0-9]{2}$`); instantes recebidos são texto RFC 3339.

## orders/domain/order.ts

```text
OrderStatus        = 'awaiting_payment' | 'confirmed' | 'cancelled' | 'expired'
PaymentStatus      = 'pending' | 'cancelled'
FulfillmentStatus  = 'unfulfilled' | 'shipped' | 'delivered' | 'returned'
ShipmentStatus     = 'shipped' | 'in_transit' | 'out_for_delivery' | 'delivery_failed' | 'delivered' | 'returned'
EventKind          = ShipmentStatus | 'info_corrected'
AppendableEventKind = Exclude<EventKind, 'shipped'>
StoreCancelReason  = 'customer_request' | 'out_of_stock' | 'payment_not_received' | 'suspected_fraud' | 'other'
CancelReason       = StoreCancelReason | 'consumer_requested' | 'expired'

OrderSummary { id, number, status, paymentStatus, fulfillmentStatus, contactName,
               customerId: string|null, itemCount, total: Money, createdAt, expiresAt: string|null }

OrderItem { productId: string|null, variantId: string|null, productName, variantName, sku,
            options: {name, value}[], quantity, unitPrice, lineSubtotal, discount, lineTotal,
            requiresHeight: boolean, heightCm: number|null }

Shipment { id, status: ShipmentStatus, carrier: string|null, trackingCode: string|null,
           shippedAt, events: ShipmentEvent[] }          // eventos do mais antigo ao mais novo
ShipmentEvent { position, kind: EventKind, occurredAt, recordedAt, description: string|null,
                carrier: string|null, trackingCode: string|null }   // actor_user_id não é exibido

OrderDetail { id, number, status, paymentStatus, fulfillmentStatus, createdAt,
              expiresAt|null, confirmedAt|null, cancelledAt|null,
              cancelReason: CancelReason|null, cancelNote: string|null, customerId|null,
              items: OrderItem[], subtotal, discount, shippingFee, total,
              coupon: { code, discountType, discountValue } | null,
              shipping: { methodName, fee, earliestDate, latestDate, estimateOnly },
              contact: { name, email, phone|null },
              shippingAddress: { recipientName, postalCode, street, number, complement|null,
                                 district, city, state, country },
              shipment: Shipment|null }

OrderErrorReason = 'order_transition_not_allowed' | 'insufficient_stock' | 'shipment_closed'
                 | 'idempotency_key_conflict'
OrderError { kind: CatalogErrorKind, reason?: OrderErrorReason, retryAfterSeconds?: number }
```

Validação estrita no gateway: qualquer campo fora do contrato (enum desconhecido, dinheiro fora do
padrão, instante inválido) → `unexpected` (padrão do projeto).

## orders/domain/orderFilters.ts

```text
OrderFilters { status: OrderStatus|null, fulfillmentStatus: FulfillmentStatus|null,
               createdFrom: string|null (AAAA-MM-DD), createdTo: string|null,
               number: number|null (inteiro ≥ 1), customerId: string|null (UUID) }
ORDERS_PAGE_SIZE = 25
parseOrderListParams(searchParams) → { filters, page, normalized }   // inválidos ignorados
orderListQueryString(filters, page) → string   // chaves: estado, atendimento, de, ate, numero, cliente, pagina
validateFilterDraft(draft) → { createdTo?: 'before_from', number?: 'invalid', createdFrom?/createdTo?: 'invalid_date' }
toOrderQuery(filters, page) → { status?, fulfillment_status?, created_from?, created_to?, number?, customer_id?, limit, offset }
```

## orders/domain/orderActions.ts

`canOfferConfirm(order)`, `canOfferCancel(order)`, `canOfferShip(order)`, `canOfferEvent(order)`
(research R9); `MAX_SHIPMENT_EVENTS = 200`.

## orders/domain/orderLabels.ts

Mapas completos de rótulos em português para `OrderStatus`, `PaymentStatus`, `FulfillmentStatus`,
`ShipmentStatus`, `EventKind`, `CancelReason` (research R9 e spec FR-010/FR-012). Nenhum rótulo
contém "pago", "paga" ou "pagamento recebido/confirmado" (teste de domínio).

## orders/domain/cancelDraft.ts

```text
CancelDraft { reason: StoreCancelReason|'' , note: string }
validateCancelDraft(d) → { reason?: 'required', note?: 'required'|'too_long' }   // note obrigatório só com 'other'; 1..500 após aparar
toCancelRequest(d) → { reason, note: string|null }                               // note só enviada com texto
```

## orders/domain/shipmentDraft.ts

```text
ShipDraft  { carrier: string, trackingCode: string, shippedAt: string (datetime-local) }
EventDraft { kind: AppendableEventKind|'', occurredAt: string, description: string,
             carrier: string, trackingCode: string }
validateShipDraft(d, { now, confirmedAt })   → erros por campo: carrier/trackingCode 'too_long' (>100),
                                               shippedAt 'invalid'|'future'|'before_confirmation'
validateEventDraft(d, { now, lastOccurredAt }) → kind 'required'; occurredAt 'required'|'invalid'|'future'|'before_previous';
                                               description 'too_long' (>500); carrier/trackingCode 'too_long';
                                               com info_corrected: 'correction_required' se ambos vazios
toShipRequest(d, timeZone)  → { carrier: string|null, tracking_code: string|null, shipped_at: number|null }
toEventRequest(d, timeZone) → { kind, occurred_at, description: string|null,
                                carrier?/tracking_code? só com info_corrected }
```

## orders/domain/shipmentIntent.ts

```text
ShipmentIntent<R> { key: string, request: R }
nextIntent(previous, request, newKey) → reutiliza se sameRequest (igualdade campo a campo), senão chave nova
```

## shared/domain/storeTime.ts

`STORE_TIME_ZONE`, `formatStoreDateTime(iso)`, `storeLocalToUnixSeconds(text, timeZone) →
number|null`, `unixToStoreLocalInput(seconds, timeZone) → 'AAAA-MM-DDTHH:mm'`.

## notifications/domain/notification.ts

```text
OrderNoticeType = 'sales.order_placed' | 'sales.order_cancelled'
OrderNotice { id, type: OrderNoticeType, orderId (resource_id), orderNumber: number|null,
              createdAt, readAt: string|null }
toOrderNotices(dtos) → OrderNotice[]            // descarta outros tipos e resource_type ≠ 'order'
orderNumberFrom(body) → number|null             // /#(\d+)/
noticeTitle(type) → 'Pedido novo' | 'Pedido cancelado'
unreadBadge(count, pageFull) → '' | 'N' | '99+'
NOTICE_LIST_LIMIT = 20, UNREAD_LIMIT = 100
NotificationError { kind: CatalogErrorKind, retryAfterSeconds?: number }   // mesmo mapeamento de R7
```

## inventory/domain/stock.ts (alteração)

`StockMovement` ganha `orderId: string | null` (research R11).

## Estado (Redux)

### slice `orders`

```text
OrdersState {
  list:   { status: LoadStatus, key: string|null (query string), filters, page, items: OrderSummary[],
            hasNext: boolean, error: OrderError|null, requestId: string|null, firstPageRequired: boolean }
  detail: { orderId: string|null, status: LoadStatus, data: OrderDetail|null, error: OrderError|null,
            requestId: string|null }
  action: { kind: 'confirm'|'cancel'|'ship'|'event'|null, status: 'idle'|'pending'|'failed',
            error: OrderError|null }
}
```

- `tenantContextReset` → estado inicial com `list.firstPageRequired` se a lista estava aberta;
  `sessionEnded` → estado inicial.
- Respostas com `requestId` antigo ou `meta.discarded` são ignoradas.
- Confirmar/cancelar `fulfilled` substituem `detail.data` quando o `id` é o do detalhe aberto;
  expedir/evento `fulfilled` substituem `detail.data.shipment`.
- O item da lista correspondente ao pedido alterado é atualizado (estado, pagamento, atendimento)
  quando está carregado.

Selectors: `selectCanReadOrders`, `selectCanManageOrders` (permissões `sales.orders.read` e
`sales.orders.manage`), `selectOrderList`, `selectOrderDetail(state, orderId)`,
`selectOrderAction`.

### slice `notifications`

```text
NotificationsState {
  unread: { status: LoadStatus, count: number, pageFull: boolean, requestId }
  list:   { status: LoadStatus, items: OrderNotice[], error: NotificationError|null, requestId }
}
```

- `tenantContextReset` e `sessionEnded` → estado inicial.
- `markNoticeRead.fulfilled` atualiza `readAt` do item e decrementa o contador (mínimo 0).

Selectors: `selectCanReadNotifications` (`notifications.read`), `selectUnreadBadge`,
`selectNoticeList`.

## Transições (ADR-035; só orientam a interface)

| Pedido | Ação | Resultado esperado |
| --- | --- | --- |
| `awaiting_payment` | confirmar | `confirmed`, `expires_at = null`, pagamento `pending` |
| `awaiting_payment` / `confirmed` sem expedição | cancelar | `cancelled`, pagamento `cancelled` |
| `confirmed` sem expedição | expedir | atendimento `shipped`, expedição `shipped` com 1 evento |
| expedição não final | evento | situação da expedição conforme o tipo; `delivered`/`returned` finais |
| qualquer outra combinação | — | não oferecida; o servidor responde `409` |
