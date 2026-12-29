# Implementation Plan: Indicadores de vendas

**Branch**: `main` (sem branch dedicada; nenhuma foi solicitada) | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/018-indicadores-vendas/spec.md`

## Summary

Etapa 23 do plano do Admin, sobre o contrato de pedidos já gerado na etapa 19
(`src/api/generated/orders.ts`, `GET /api/v1/admin/sales/metrics`). Nenhum contrato muda.

1. **Área "Indicadores"** (`/indicadores`, menu após "Pedidos", `sales.orders.read`): período no
   endereço (`de`, `ate`; padrão últimos 30 dias no fuso da loja; até 366 dias) e quantidade de
   produtos (`produtos`, 1–50, padrão 10).
2. **Resumo** (vendas, total, subtotal, descontos, frete, ticket médio ou "Sem vendas no período"),
   **pedidos por estado** (quatro estados), **evolução diária** (tabela + barras proporcionais ao
   total, calculadas em centavos `BigInt` só para o desenho) e **produtos mais vendidos** (link ao
   produto com `catalog.products.read`).
3. Valores exatamente como o servidor devolve (só formatação BRL), aviso fixo de que os números não
   indicam dinheiro recebido, validação estrita da resposta, erros `403/422/429/503`, descarte na
   troca de loja.
4. Evidências da etapa 23 no plano do Admin, com o roteiro manual curto do quickstart.

## Technical Context

**Language/Version**: TypeScript (strict) com Node conforme `.nvmrc`

**Primary Dependencies**: Next.js (App Router; versão do lockfile, consultar
`node_modules/next/dist/docs/` antes de criar a rota), React, Redux Toolkit + react-redux,
openapi-fetch + openapi-typescript, Tailwind CSS v4, lucide-react. Nenhuma dependência nova.

**Storage**: somente memória (slice `salesMetrics`); nada persistido no navegador.

**Testing**: Vitest + Testing Library (jsdom), fake de gateway em `salesMetrics/application/testing/`,
`renderWithStore`; roteiro manual com o backend local (SC-007).

**Target Platform**: navegador (painel em `http://localhost:5173`, API em `http://localhost:3000`).

**Project Type**: aplicação web (frontend; backend em repositório irmão).

**Performance Goals**: uma requisição por consulta (período + quantidade); nenhuma consulta durante
a troca de loja nem com período inválido; nenhuma repetição automática.

**Constraints**: backend como autoridade; dinheiro só como texto (formatação sem `number`; barras
com `BigInt`); nenhum texto sugere dinheiro recebido; troca de loja descarta dados e respostas
pendentes; tela de 360 px sem rolagem horizontal; Tailwind só com tokens e módulos de estilos
(largura da barra por `style`, por ser dado).

**Scale/Scope**: 1 rota de API; 1 página nova; até 366 linhas diárias e 50 produtos; 1 item de menu.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princípio | Avaliação |
| --- | --- |
| I. Backend como autoridade | ✅ Nenhum valor calculado para exibição (só formatação); ticket médio nulo exibido como tal; estados como vêm (vencido não reclassificado); permissões só orientam menu e link, e `403` decide. A proporção das barras é desenho, não número exibido. |
| II. Contratos OpenAPI | ✅ Rota e tipos de `openapi-admin-orders.yaml` já gerados; validação estrita do `200` (R5). Lacuna conhecida: o contrato não lista `429` (tratado como nas etapas 21–22). |
| III. Isolamento de tenant | ✅ Slice zera em `tenantContextReset`/`sessionEnded`; thunk descarta resposta de outra versão de contexto; tela remontada por `contextVersion`; nada consultado durante a troca. |
| IV. Credenciais e dados | ✅ Sem dados pessoais (só nomes de produto e números); nada em log ou storage. |
| V. Integridade | ✅ Dinheiro como texto; barras em centavos `BigInt`; nenhuma mutação; `429` respeita `Retry-After`; `422/503` sem perder as datas. |
| VI. Testes primeiro | ✅ Testes antes de cada implementação (domínio, gateway, slice/selector, thunk, navegação, tela); cobre permissões, troca de loja, erros, carregamento e período vazio; roteiro manual com backend. |
| VII. Escopo incremental | ✅ Só a etapa 23; sem exportação, comparação, cupons ou avisos; validação completa da Parte 2 fica na 24. |
| VIII. Práticas de design | ✅ Domínio puro (`salesMetrics/domain`, `shared/domain/storeTime.storeDate`), porta + gateway HTTP, thunk fora do reducer, reducer/selector testados primeiro, componentes de apresentação; período no endereço, não no store. |

Resultado: sem violações. Reavaliado após a Fase 1: sem mudanças.

## Project Structure

### Documentation (this feature)

```text
specs/018-indicadores-vendas/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── sales-metrics-gateway.md
│   └── ui-routes.md
├── decisoes-autonomas.md
├── checklists/requirements.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
docs/frontend_admin_plano.md                    # etapa 23 concluída + evidências
frontend/src/
├── app/(painel)/indicadores/page.tsx           # Suspense + SalesMetricsScreen
├── identity/domain/navigation.ts               # + área "Indicadores" (sales.orders.read)
├── identity/ui/AdminShell.tsx                  # + ícone ChartColumn
├── shared/domain/storeTime.ts                  # + storeDate(instantMs, timeZone) (R4)
├── store/store.ts                              # + salesMetricsSlice, gateway, SalesMetricsDeps
└── salesMetrics/
    ├── domain/salesMetrics.ts                  # tipos, SalesMetricsError, hasSales
    ├── domain/metricsQuery.ts                  # endereço ↔ consulta, TOP_OPTIONS, metricsKey
    ├── domain/dailyBars.ts                     # larguras em centavos BigInt
    ├── application/ports.ts                    # SalesMetricsGateway, SalesMetricsDeps
    ├── application/salesMetricsThunks.ts       # loadSalesMetrics
    ├── application/testing/fakeSalesMetricsGateway.ts
    ├── infrastructure/httpSalesMetricsGateway.ts
    ├── state/salesMetricsSlice.ts              # { key, data }, reset por loja/sessão
    ├── state/salesMetricsSelectors.ts          # selectSalesMetrics(key)
    └── ui/
        ├── salesMetricsRoute.ts                # SALES_METRICS_PATH
        ├── metricsText.ts                      # rótulos, aviso, metricsErrorMessage
        ├── SalesMetricsScreen.tsx              # permissão, endereço, carga, estados
        ├── MetricsSummary.tsx
        ├── StatusMetricsTable.tsx
        ├── DailyMetricsTable.tsx               # tabela + barras
        └── TopProductsTable.tsx
```

Cada arquivo de domínio, gateway, slice, thunk e componente tem seu `*.test.ts(x)` ao lado.

**Structure Decision**: módulo de domínio próprio `salesMetrics/` (research R1), no padrão
`domain/application/infrastructure/state/ui` dos domínios existentes; reaproveita `ORDER_STATUSES`
e `ORDER_STATUS_LABELS` de `orders/domain`, `reportPeriod`, `ReportPeriodForm`, `decimalDisplay`,
`storeTime`, `useLoad`, `gatewayThunks` e `catalogHttp`.

## Complexity Tracking

Sem violações a justificar. Observação: a largura das barras usa `style` (dado dinâmico), como
`SortableList`, e não classe arbitrária (R7).
