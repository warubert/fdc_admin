# Contrato: `ProductionGateway`

Porta em `frontend/src/production/application/ports.ts`; implementação HTTP em
`infrastructure/httpProductionGateway.ts` sobre o cliente tipado gerado
(`src/api/generated/production.ts`). Nunca lança: devolve `Result<T> = { ok: true; value } | { ok:
false; error: ProductionError }`. Consultas recebem `signal`. Escritas nunca são repetidas pelo
gateway. Base: `/api/v1/admin/production`.

Mapa comum de status: `401 → unauthorized`, `403 → forbidden`, `404 → not_found`, `422 →
validation`, `429 → rate_limited` (com `Retry-After`), `503 → unavailable`, falha de rede →
`network`, corpo fora do formato → `unexpected`. `409 → conflict` com `code` somente se o código
estiver na lista da operação; senão `conflict` sem código.

| Método | HTTP | Parâmetros / corpo | Sucesso | `409` documentados |
| --- | --- | --- | --- | --- |
| `listOrders(query, signal)` | `GET /orders` | `status?`, `variant_id?`, `due_from?`, `due_to?`, `limit`, `offset` (ausentes omitidos) | `200` → `OrderSummary[]` | — |
| `getOrder(id, signal)` | `GET /orders/{id}` | — | `200` → `Order` | — |
| `createOrder(key, req)` | `POST /orders` + `Idempotency-Key` | `variant_id`, `quantity`, `due_date?`, `note?` | `201` → `Order` | `archived_variant`, `no_current_specification`, `idempotency_key_reused` |
| `updateOrder(id, req)` | `PUT /orders/{id}` | `revision`, `quantity`, `due_date`, `note` (nulos explícitos) | `200` | `invalid_transition`, `stale_revision` |
| `refreshSpecification(id, revision)` | `POST .../refresh-specification` | `revision` | `200` | `invalid_transition`, `stale_revision`, `archived_variant`, `no_current_specification` |
| `planOrder(id, revision)` | `POST .../plan` | `revision` | `200` | `invalid_transition`, `stale_revision`, `archived_variant`, `specification_not_current` |
| `getAvailability(id, signal)` | `GET .../availability` | — | `200` → `OrderAvailability` | `not_planned` |
| `releaseOrder(id)` | `POST .../release` | — | `200` | `invalid_transition`, `archived_variant`, `inactive_reference`, `no_standard_cost`, `insufficient_availability` |
| `cancelOrder(id, reason)` | `POST .../cancel` | `reason` | `200` | `invalid_transition` |
| `startOrder` / `resumeOrder(id)` | `POST .../start`, `.../resume` | — | `200` | `invalid_transition` |
| `pauseOrder(id, reason)` | `POST .../pause` | `reason` | `200` | `invalid_transition` |
| `operationTransition(id, opId, action)` | `POST .../operations/{opId}/{start\|pause\|resume\|complete}` | — | `200` → `Order` ou operação (o gateway devolve `void`; a ordem é recarregada) | `order_not_in_progress`, `invalid_transition` |
| `listRecords(id, kind, page, signal)` | `GET .../{kind-path}` | `limit=50`, `offset` | `200` → `{ items }` | — |
| `createRecord(id, kind, key, req)` | `POST .../{kind-path}` + `Idempotency-Key` | ver data-model | `201`/`200` | consumo: `idempotency_key_reused`, `order_not_in_progress`, `inactive_reference`, `reason_required`, `insufficient_availability`; perda: `idempotency_key_reused`, `order_not_in_progress`, `inactive_reference`, `insufficient_availability`; mão de obra: `idempotency_key_reused`, `order_not_in_progress`, `operation_not_started`, `inactive_reference`; máquina: idem + `machine_not_in_work_center`; refugo: `idempotency_key_reused`, `order_not_in_progress` |
| `reverseRecord(id, kind, entryId, key, reason)` | `POST .../{kind-path}/{entryId}/reverse` + `Idempotency-Key` | `reason` | `200`/`201` | `idempotency_key_reused`, `order_not_in_progress`, `already_reversed` (+ `inactive_reference` em consumo e perda) |
| `getMaterialUsage(id, signal)` | `GET .../material-usage` | — | `200` → `MaterialUsageLine[]` | — |
| `listOutputs(id, page, signal)` | `GET .../outputs` | `limit=50`, `offset` | `200` → `{ items, total }` | — |
| `createOutput(id, key, quantity)` | `POST .../outputs` + `Idempotency-Key` | `quantity` | `201`/`200` | `order_not_in_progress`, `output_exceeds_planned`, `operations_not_completed`, `idempotency_key_reused` |
| `reverseOutput(id, entryId, key, reason)` | `POST .../outputs/{entryId}/reverse` + `Idempotency-Key` | `reason` | `200`/`201` | `order_not_in_progress`, `already_reversed`, `insufficient_stock`, `idempotency_key_reused` |
| `completeOrder(id, reason?)` | `POST .../complete` | `{ reason }` ou `{}` | `200` | `order_not_in_progress`, `operations_not_completed` |
| `closeOrder(id, note?)` | `POST .../close` | `{ note }` ou `{}` | `200` | `invalid_transition` |

O implementador confere no arquivo gerado os status exatos de sucesso de cada rota (`200` ou
`201`) e trata como sucesso apenas os documentados. `GET /reports/output` não faz parte da porta
(etapa 14).
