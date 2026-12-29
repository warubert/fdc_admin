# Contrato: OrdersGateway (porta `orders/application/ports.ts`)

Implementação: `orders/infrastructure/httpOrdersGateway.ts`, sobre `createAuthorizedClient<OrdersPaths>`
(tipos de `src/api/generated/orders.ts`). Nunca lança para respostas HTTP ou falha de rede; nada é
registrado em log (nem chave, contato ou endereço). Só as consultas são repetidas após renovar a
sessão (`401` → `onUnauthorized`); mutações nunca são repetidas.

| Método | Rota | Sucesso | Erros mapeados (research R7) |
| --- | --- | --- | --- |
| `listOrders(query, signal)` | `GET /api/v1/admin/orders` | `200` → `{ items: OrderSummary[] }` | 401, 403, 422, 429, 503 |
| `getOrder(orderId, signal)` | `GET /api/v1/admin/orders/{order_id}` | `200` → `OrderDetail` | 401, 403, 404, 429, 503 |
| `confirmOrder(orderId)` | `POST …/{order_id}/confirm` (sem corpo) | `200` → `OrderDetail` | 401, 403, 404, 409 (`order_transition_not_allowed`), 429, 503 |
| `cancelOrder(orderId, { reason, note })` | `POST …/{order_id}/cancel` | `200` → `OrderDetail` | 401, 403, 404, 409 (`order_transition_not_allowed`), 413, 422, 429, 503 |
| `shipOrder(orderId, body, key)` | `POST …/{order_id}/shipment` + `Idempotency-Key` | `201` ou `200` (reenvio) → `Shipment` | 401, 403, 404, 409 (`order_transition_not_allowed`, `insufficient_stock`, `idempotency_key_conflict`), 413, 422, 429, 503 |
| `appendShipmentEvent(orderId, body, key)` | `POST …/{order_id}/shipment/events` + `Idempotency-Key` | `201` ou `200` (reenvio) → `Shipment` | 401, 403, 404, 409 (`shipment_closed`, `order_transition_not_allowed`, `idempotency_key_conflict`), 413, 422, 429, 503 |

Regras:

- `409` sem código conhecido para a operação → `{ kind: 'conflict' }` sem `reason`.
- `429` → `{ kind: 'unavailable', retryAfterSeconds: parseRetryAfter(Retry-After) }`.
- `413` → `{ kind: 'validation' }`.
- Qualquer status não listado → `unexpected`; corpo fora do contrato → `unexpected`.
- Falha de transporte (`TypeError`) → `network`.
- `shipOrder` sempre envia um corpo JSON (`{}` quando tudo é nulo é aceito; o painel envia os três
  campos, com `null` quando vazios).
- `appendShipmentEvent` só envia `carrier`/`tracking_code` com `kind = 'info_corrected'`.

Fake para testes: `orders/application/testing/fakeOrdersGateway.ts` (respostas programáveis,
registro das chamadas com chave e corpo).
