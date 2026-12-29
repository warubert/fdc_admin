# Data Model: Indicadores de vendas (etapa 23)

Tipos do domínio em `frontend/src/salesMetrics/domain/`, sem React, Redux nem HTTP. Dinheiro é
sempre texto decimal exato (`Money`, de `orders/domain/order.ts`).

## MetricsQuery (`domain/metricsQuery.ts`)

| Campo | Tipo | Regra |
| --- | --- | --- |
| `from` | `string` (`AAAA-MM-DD`) | data válida do calendário |
| `to` | `string` (`AAAA-MM-DD`) | data válida; `from ≤ to`; no máximo 366 dias inclusivos |
| `top` | `number` (inteiro) | 1 a 50; padrão `DEFAULT_TOP = 10` |

`parseMetricsParams(search: URLSearchParams, today: string)` →
`{ from, to, top, periodError: PeriodError | null, normalized: boolean }`:

- `de`/`ate` ausentes ou mal formados (qualquer um) → `defaultReportPeriod(today)` (30 dias
  inclusivos até `today`); `normalized = true` se algum dos dois foi informado.
- `produtos` ausente → 10; presente e fora de `^[1-9][0-9]?$` ou de 1–50 → 10 com
  `normalized = true`.
- `periodError = validateReportPeriod(from, to)` (só `from_after_to` ou `too_long` aqui).

`metricsSearch({ from, to, top })` → `?de=…&ate=…[&produtos=N]` (omite `produtos` quando 10).
`metricsKey(query)` → `"from|to|top"`, chave da consulta no slice.
`TOP_OPTIONS = [5, 10, 20, 50]`; `topOptions(current)` devolve a lista com `current` incluído e
ordenado quando ele não está nela.

## SalesMetrics (`domain/salesMetrics.ts`)

| Campo | Tipo | Origem (`SalesMetrics`) |
| --- | --- | --- |
| `from`, `to` | `string` | período confirmado pelo servidor |
| `timeZone` | `string` | `timezone` |
| `currency` | `'BRL'` | `currency` |
| `orders` | `number` | `orders` (vendas = pedidos confirmados) |
| `total` | `Money` | `total` (com frete) |
| `subtotal` | `Money` | `subtotal` |
| `discount` | `Money` | `discount` |
| `shippingFee` | `Money` | `shipping_fee` |
| `averageOrderValue` | `Money \| null` | `average_order_value` (nulo sem vendas) |
| `byStatus` | `StatusMetrics[]` | `by_status` (os quatro estados, na ordem do servidor) |
| `daily` | `DailyMetrics[]` | `daily` (todos os dias, na ordem do servidor) |
| `topProducts` | `TopProduct[]` | `top_products` (na ordem do servidor) |

- **StatusMetrics**: `{ status: OrderStatus; orders: number; total: Money }`.
- **DailyMetrics**: `{ date: string; orders: number; total: Money }`.
- **TopProduct**: `{ productId: string | null; productName: string; units: number; revenue: Money }`
  (`revenue` é exibido como "Valor dos itens").

`hasSales(metrics)` → `metrics.orders > 0` (decide a mensagem de período sem vendas; não calcula
valores).

## DailyBars (`domain/dailyBars.ts`)

`dailyBarWidths(daily: readonly DailyMetrics[])` → `number[]` (mesma ordem), cada um inteiro de 0 a
100: `centavos(total) * 100n / maior` com `BigInt`; maior = 0 → todos 0. `centavos("123.45")` =
`12345n` (texto já validado como `Money`). Nunca usa `number` sobre o valor monetário.

## Erros (`domain/salesMetrics.ts`)

`SalesMetricsError = { kind: CatalogErrorKind; retryAfterSeconds?: number; retryUntil?: number }`
(compatível com `GatewayError`). Mapeamento HTTP em [contracts](contracts/sales-metrics-gateway.md).

## Estado (`state/salesMetricsSlice.ts`)

```text
salesMetrics: { key: string | null; data: SalesMetrics | null }
```

- `loadSalesMetrics.fulfilled` → `{ key: metricsKey(arg), data: payload }`.
- `tenantContextReset`, `sessionEnded` → estado inicial (`{ key: null, data: null }`).
- `selectSalesMetrics(state, key)` → `data` somente se `state.salesMetrics.key === key`; senão
  `null` (a tela nunca mostra números de outra consulta).
- Rejeições não alteram o slice (o erro fica no `useLoad` da tela).

## Transições da tela

```text
sem permissão ──────────────► AccessDenied (sem consulta)
endereço inválido ──────────► router.replace(normalizado) ─► carregando
período recusado no domínio ► formulário com erro (sem consulta)
carregando ─► pronto (com vendas | sem vendas)
           ├► erro 422 ─► mensagem no formulário, datas mantidas
           ├► erro 403 ─► AccessDenied
           └► erro 429/503/rede/inesperado ─► mensagem + "Tentar de novo"
troca de loja ─► slice zerado, tela remontada (key = contextVersion) ─► carregando
```
