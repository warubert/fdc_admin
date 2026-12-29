# Contrato: SalesMetricsGateway

Porta em `frontend/src/salesMetrics/application/ports.ts`; implementação HTTP em
`frontend/src/salesMetrics/infrastructure/httpSalesMetricsGateway.ts`, sobre
`GET /api/v1/admin/sales/metrics` ([openapi-admin-orders.yaml](../../../docs/openapi-admin-orders.yaml),
v1.0.0, schema `SalesMetrics`; tipos em `src/api/generated/orders.ts`, sem edição).

```ts
interface SalesMetricsGateway {
  /** Nunca lança para respostas HTTP ou rede. */
  getSalesMetrics(
    query: { from: string; to: string; top: number },
    signal?: AbortSignal,
  ): Promise<Result<SalesMetrics, SalesMetricsError>>
}

interface SalesMetricsDeps {
  salesMetricsGateway: SalesMetricsGateway
  requestScope: RequestScope
  clock: Clock
}
```

## Requisição

`GET /api/v1/admin/sales/metrics?from=AAAA-MM-DD&to=AAAA-MM-DD&top=N`, com o bearer da sessão
(cliente autorizado), sem corpo, sem `tenant_id`. O sinal vem de `requestScope.signal()`.

## Respostas

| Status | Resultado |
| --- | --- |
| `200` válido | `{ ok: true, value: SalesMetrics }` (camelCase, ver [data-model](../data-model.md)) |
| `200` fora do contrato | `{ ok: false, error: { kind: 'unexpected' } }` |
| `401` | fluxo de sessão existente (`onUnauthorized`: renova uma vez; recusa → login) |
| `403` | `{ kind: 'forbidden' }` (o thunk relê as permissões via `settle`) |
| `422` | `{ kind: 'validation' }` |
| `429` | `{ kind: 'unavailable', retryAfterSeconds }` (`Retry-After`; não listado no contrato, tratado como nas etapas 21–22) |
| `503` | `{ kind: 'unavailable' }` |
| rede / abortado | `{ kind: 'network' }` |
| outros | `{ kind: 'unexpected' }` |

## Validação do `200`

Recusa a resposta inteira se: faltar campo obrigatório; `currency !== 'BRL'`; `orders` ou `units`
não forem inteiros ≥ 0; qualquer `Money` fugir de `^[0-9]+\.[0-9]{2}$`; `average_order_value` não
for `Money` nem `null`; `by_status` não tiver exatamente os quatro estados de `ORDER_STATUSES`,
cada um uma vez; `daily[].date`, `from` ou `to` não forem datas `AAAA-MM-DD` válidas;
`product_id` não for UUID nem `null`; `product_name` ou `timezone` não forem texto.

## Thunk

`loadSalesMetrics(query)` (`application/salesMetricsThunks.ts`), criado com
`gatewayThunks<SalesMetricsDeps, SalesMetricsError>()`, tipo `'salesMetrics/load'`:
descarta a resposta se a versão de contexto mudou; `403` → `handleForbidden`; `429` →
`retryUntil = clock.now() + espera`. Nunca repetido automaticamente.
