# Contrato: gateway de valorização (`frontend/src/valuation/infrastructure`)

Base: `docs/openapi-admin-inventory.yaml` v1.3.0 (tipos já em `src/api/generated/inventory.ts`).
Prefixo `/api/v1/admin/inventory`. `{kind}` = `variants` ou `materials`. Mesmo mapa comum de status
do [gateway de custeio](costing-gateway.md); em `409` o `code` recebido é guardado em
`ValuationError.code` (o contrato não enumera códigos) e a mensagem da API é descartada.

## `ValuationGateway`

| Método                                                                      | Requisição                                                                                                                       | Sucesso                                                     |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `listValuation({ itemKind?, hasCost?, limit, offset }, signal)`             | `GET /valuation?item_kind&has_cost&limit&offset` (omitir parâmetros ausentes)                                                    | `200` → `ValuationList`                                     |
| `getItemValuation(kind, itemId, signal)`                                    | `GET /{kind}/{itemId}/valuation`                                                                                                 | `200` → `ItemValuation`; `item_id` diferente → `unexpected` |
| `listValuationEntries(kind, itemId, { limit: 25, offset }, signal)`         | `GET /{kind}/{itemId}/valuation/entries?limit&offset`                                                                            | `200` → `ValuationEntry[]`                                  |
| `openingValuation(kind, itemId, idempotencyKey, { unit_cost, unit_code? })` | `POST /{kind}/{itemId}/opening-valuation`, `Idempotency-Key`; `unit_code` só para material e só quando diferente da unidade-base | `201` ou `200` (repetição) → `ValuationEntry`               |
| `revalue(kind, itemId, idempotencyKey, { stock_value, reason })`            | `POST /{kind}/{itemId}/revaluations`, `Idempotency-Key`                                                                          | `201` ou `200` → `ValuationEntry`                           |

## DTO

- `Money` (`^-?\d+(\.\d{1,2})?$`) e `UnitCost` (`^\d+(\.\d{1,6})?$`) validados; fora do formato →
  `unexpected`. `quantity`/`quantity_delta` validados com `isDecimalText(v, 'free')`.
- `actor_user_id` não é exposto ao domínio.
