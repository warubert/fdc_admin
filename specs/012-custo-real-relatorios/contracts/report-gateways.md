# Contratos: `ActualCostGateway` e `OutputReportGateway`

Portas novas; nunca lançam, devolvem `Result<T>` (`{ ok: true; value } | { ok: false; error }`).
Consultas recebem `signal` (do `requestScope`). Nenhuma escrita. Implementações HTTP sobre o
cliente tipado gerado (`src/api/generated/costing.ts` e `production.ts`); nenhum endpoint fora
destes. Mensagens da API nunca são guardadas.

Mapa comum: `401 → unauthorized`, `403 → forbidden`, falha de rede → `network`, corpo fora do
formato → `unexpected`, `503 → unavailable`. `429` (não documentado nessas rotas): custeio → `unexpected` (convenção de
`costingHttp`); produção → `{ kind: 'unavailable', rateLimited: true, retryAfter }` (convenção de
`productionHttp`, D8 da etapa 13). Demais status não documentados → `unexpected`.

## `ActualCostGateway` (costing/application/ports.ts → infrastructure/httpActualCostGateway.ts)

Base `/api/v1/admin/costing`.

| Método | HTTP | Parâmetros | Sucesso | Erros documentados |
| --- | --- | --- | --- | --- |
| `getActualCost(orderId, signal)` | `GET /production-orders/{order_id}/actual-cost` | — | `200` → `ActualCost` | `404 → not_found`; `409` com `not_started` → `{ conflict, code: 'not_started' }` (outro código → `conflict` sem código) |
| `getVariance(orderId, signal)` | `GET /production-orders/{order_id}/variance` | — | `200` → `Variance` | idem |
| `listOrderCostReport(query, signal)` | `GET /reports/production-orders` | `closed_from`, `closed_to`, `variant_id?` (omitido se nulo), `limit=50`, `offset` | `200` → `ReportPage<OrderCostReportRow>` | `422 → validation` |
| `listVariantCostReport(query, signal)` | `GET /reports/variants` | `closed_from`, `closed_to`, `limit=50`, `offset` (**sem** `variant_id`: o contrato não tem) | `200` → `ReportPage<VariantCostReportRow>` | `422 → validation` |

DTO (`infrastructure/actualCostDto.ts`): valida tipos obrigatórios, enums de componente, origem e
pendência; decimais pelo padrão do contrato; descarta `movement_id`, `rate_id` e qualquer campo
extra; formato inválido → `unexpected`.

## `OutputReportGateway` (production/application/ports.ts → infrastructure/httpOutputReportGateway.ts)

Base `/api/v1/admin/production`.

| Método | HTTP | Parâmetros | Sucesso | Erros documentados |
| --- | --- | --- | --- | --- |
| `listOutputReport(query, signal)` | `GET /reports/output` | `from`, `to`, `variant_id?`, `limit=50`, `offset` | `200` → `ReportPage<OutputReportRow>` | `422 → validation` |

## Dependências injetadas

- `CostingDeps` ganha `actualCostGateway: ActualCostGateway` (registrado em `store.ts` com o
  gateway HTTP padrão; fakes em `costing/application/testing/fakeActualCostGateway.ts`).
- `ProductionDeps` ganha `outputReportGateway: OutputReportGateway` (idem, fake em
  `production/application/testing/fakeOutputReportGateway.ts`).
- Os fakes existentes e as fábricas de store de teste ganham o novo gateway com padrão "não
  chamado" (falha o teste se for chamado sem configuração), para provar SC-003.
