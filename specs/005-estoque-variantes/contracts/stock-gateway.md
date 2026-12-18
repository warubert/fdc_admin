# Contrato: `StockGateway` sobre a API de estoque

Fonte: `docs/openapi-admin-inventory.yaml` v1.3.0, tipos gerados em
`frontend/src/api/generated/inventory.ts` (não editar). Implementação:
`frontend/src/inventory/infrastructure/httpStockGateway.ts`, com `createAuthorizedClient` e os
auxiliares de `catalog/infrastructure/catalogHttp.ts`. Nada é registrado em log (nem a chave de
idempotência, nem corpos).

```ts
interface StockGateway {
  getBalance(variantId: string, signal?: AbortSignal): Promise<Result<StockBalance>>
  listMovements(variantId: string, page: PageRequest, signal?: AbortSignal):
    Promise<Result<StockMovement[]>>
  record(variantId: string, request: MovementRequest, idempotencyKey: string):
    Promise<Result<StockMovement>>
}
```

## `getBalance(variantId, signal)`

`GET /api/v1/admin/inventory/variants/{variant_id}/stock`

| Resposta | Resultado |
| -------- | --------- |
| `200` com `variant_id` igual ao pedido e `quantity` inteiro seguro ≥ 0 | `{ ok: true, value: { variantId, quantity } }` |
| `200` fora do formato | `unexpected` |
| `401` | `unauthorized` (consulta repetida uma vez após renovar, pelo cliente) |
| `403` | `forbidden` |
| `404` | `not_found` |
| `503` | `unavailable` |
| outro status | `unexpected` |
| `TypeError` do fetch | `network` |

## `listMovements(variantId, { limit, offset }, signal)`

`GET /api/v1/admin/inventory/variants/{variant_id}/movements?limit={limit}&offset={offset}`

| Resposta | Resultado |
| -------- | --------- |
| `200` com array de `StockMovement` válidos | `{ ok: true, value: StockMovement[] }` na ordem recebida |
| `200` que não é array, ou item com `variant_id` diferente, `movement_type` fora do enum, `quantity_delta` não inteiro ou 0, `balance_after` negativo/não inteiro, `occurred_at` inválido, `note` não texto/nulo, `id` ausente | `unexpected` |
| `200` com `reason` desconhecido (texto) | item preservado (rótulo "Outro motivo") |
| `401` / `403` / `404` / `422` / `503` | `unauthorized` / `forbidden` / `not_found` / `validation` / `unavailable` |
| outro status | `unexpected` |
| `TypeError` | `network` |

## `record(variantId, request, idempotencyKey)`

`POST /api/v1/admin/inventory/variants/{variant_id}/movements` com cabeçalho
`Idempotency-Key: {idempotencyKey}` e corpo:

```json
{ "movement_type": "inbound", "quantity": 10, "reason": "opening_stock" }
```

- `quantity`: positivo em `inbound`/`outbound`; diferença com sinal em `adjustment`.
- `note`: incluído só quando não nulo.
- `unit_cost`: incluído só quando não nulo (texto exato, até seis casas).
- Nunca repetido após `401` (o cliente só repete `GET`/`HEAD`).

| Resposta | Resultado |
| -------- | --------- |
| `201` ou `200` com `StockMovement` válido da variante | `{ ok: true, value: StockMovement }` |
| `201`/`200` fora do formato | `unexpected` |
| `401` | `unauthorized` |
| `403` | `forbidden` |
| `404` | `not_found` |
| `409` | `conflict` (saldo insuficiente, estouro ou chave reutilizada com outros dados; não distinguíveis, D1) |
| `422` | `validation` |
| `503` | `unavailable` |
| outro (`429`…) | `unexpected` |
| `TypeError` | `network` |

Testes do gateway (`httpStockGateway.test.ts`) usam `fetch` falso e conferem: URL, método,
parâmetros de paginação, cabeçalho `Idempotency-Key`, corpo exato (com e sem `note`/`unit_cost`,
`unit_cost` como texto), cada linha das tabelas acima e que o `401` do `POST` não gera segunda
requisição.
