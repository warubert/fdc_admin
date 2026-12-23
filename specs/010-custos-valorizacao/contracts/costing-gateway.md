# Contrato: gateways de custeio (`frontend/src/costing/infrastructure`)

Base: `docs/openapi-admin-costing.yaml` v1.1.0, tipos em `src/api/generated/costing.ts`. Prefixo
`/api/v1/admin/costing`. Os gateways nunca lançam: devolvem `Result<T, CostingError>`. Consultas
recebem `signal`; escritas não recebem sinal e nunca são repetidas.

## Mapa comum de status

| Status                                                          | `CostingError.kind`                                                            |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 401                                                             | `unauthenticated`                                                              |
| 403                                                             | `forbidden`                                                                    |
| 404                                                             | `not_found`                                                                    |
| 409                                                             | `conflict` + `code` só se documentado na operação; senão `conflict` sem código |
| 422                                                             | `validation`                                                                   |
| 503                                                             | `unavailable`                                                                  |
| falha de rede                                                   | `network`                                                                      |
| outro (inclui 429, 5xx não documentado) e corpo fora do formato | `unexpected`                                                                   |

## `VariantCostGateway`

| Método                                                        | Requisição                                                                              | Sucesso                                                                | `409` aceitos                                                                                   |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `getVariantCost(variantId, signal)`                           | `GET /variants/{variantId}/cost`                                                        | `200` → `VariantCost`; `variant_id` diferente do pedido → `unexpected` | —                                                                                               |
| `listStandardCosts(variantId, { limit: 25, offset }, signal)` | `GET /variants/{variantId}/standard-costs?limit&offset`                                 | `200` → `StandardCostSummary[]`                                        | —                                                                                               |
| `fixStandardCost(variantId, idempotencyKey)`                  | `POST /variants/{variantId}/standard-costs`, cabeçalho `Idempotency-Key`, **sem corpo** | `201` → `StandardCost`                                                 | `incomplete_estimate`, `no_current_specification`, `archived_variant`, `idempotency_key_reused` |
| `getStandardCost(standardCostId, signal)`                     | `GET /standard-costs/{id}`                                                              | `200` → `StandardCost`                                                 | —                                                                                               |
| `getProductCostSummary(productId, signal)`                    | `GET /products/{productId}/cost-summary`                                                | `200` → `ProductCostSummary`                                           | —                                                                                               |

## `OverheadRateGateway`

| Método                                                                | Requisição                                                                    | Sucesso                                              | `409` aceitos                                                          |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------- |
| `listOverheadRates({ limit: 25, offset }, signal)`                    | `GET /overhead-rates?limit&offset`                                            | `200` → `OverheadRate[]` (ordem crescente de início) | —                                                                      |
| `getEffectiveOverheadRate(signal)`                                    | `GET /overhead-rates/effective` (sem `date`)                                  | `200` → `{ date, rate \| null }`                     | —                                                                      |
| `createOverheadRate(idempotencyKey, { hourly_rate, effective_from })` | `POST /overhead-rates`, `Idempotency-Key`, corpo exatamente esses dois campos | `201` → `OverheadRate`                               | `rate_not_after_latest`, `rate_before_today`, `idempotency_key_reused` |
| `cancelOverheadRate(rateId)`                                          | `POST /overhead-rates/{rateId}/cancel`, sem corpo e sem chave                 | `200` → `OverheadRate`                               | `rate_already_effective`                                               |

## DTO

- Snake case → camel case; decimais validados com `isDecimalText(v, 'free')` (aceita sinal, para
  margens); valor inválido → `unexpected`. Campos nulos preservados como `null`.
- `created_by_user_id`/`cancelled_by_user_id` não são expostos ao domínio.
- Rotas de custo real (`/production-orders/...`) e relatórios (`/reports/...`) não têm método.
