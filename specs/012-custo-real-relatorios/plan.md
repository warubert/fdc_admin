# Implementation Plan: Custo real e relatórios

**Branch**: `main` (sem branch dedicada; nenhuma foi solicitada) | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/012-custo-real-relatorios/spec.md`

## Summary

Etapa 14, somente leitura. A ordem de produção ganha a subpágina "Custo"
(`/producao/{ordem}/custo`, só com `costing.read` + `production.read`) com o custo real
(provisório ou congelado: componentes, custo por peça, retrabalho, linhas com nomes e pendências)
e a variação padrão × real por componente. A área Custos ganha os relatórios de custo por ordem
encerrada e por variante (`/custos/relatorios/ordens` e `/variantes`); a área Produção ganha o
relatório de produção por dia e variante (`/producao/relatorio`, só `production.read`, sem custo).
Período obrigatório de até 366 dias inclusivos (UTC), paginação de 50 com o `total` da API, URL
como fonte da consulta. Variantes nos relatórios ficam "sem identificação", exceto a variante do
contexto (`?produto&variante`, vinda das ordens da variante), que mostra o SKU; o relatório por
variante detalha pelas ordens ("Ver ordens"). Nenhum contrato muda; os tipos gerados já cobrem
as rotas.

## Technical Context

**Language/Version**: TypeScript 5.9, Node conforme `.nvmrc`

**Primary Dependencies**: Next.js 16, React 19, Redux Toolkit 2 + react-redux 9, openapi-fetch
com os tipos gerados existentes (`src/api/generated/costing.ts` v1.1.0 e `production.ts`; nenhum
contrato muda, R1), Tailwind CSS v4, lucide-react. Nenhuma dependência nova.

**Storage**: N/A (estado só em memória; ADR-013)

**Testing**: Vitest + Testing Library (jsdom), testes ao lado dos módulos; fakes novos em
`costing/application/testing/` e `production/application/testing/`; utilitários de render
existentes (`renderCosting`, `renderProduction`, `twoStores`) estendidos com os novos gateways

**Target Platform**: navegador (Admin same-site com a API em `localhost`)

**Project Type**: aplicação web (frontend em `frontend/`)

**Performance Goals**: subpágina de custo carrega custo real, variação e índices em paralelo; uma
requisição por página de relatório; nenhuma varredura de catálogo

**Constraints**: decimais só como texto (nenhum `Number(`, `parseFloat`, `parseInt`, `toFixed`,
`Intl.NumberFormat` nos módulos novos de `costing` e `production` fora de testes; R8 — em `shared/domain/reportPeriod` e `reportPagination`, `Number` só para partes inteiras de datas e contagens de página); nulos nunca como zero; limite 50 ≤ 100
e deslocamento ≤ 10.000 (R5); período ≤ 366 dias inclusivos (R4); nenhuma consulta sem a
permissão (R12); ids nunca exibidos (R11); colaborador só com `resources.employees.read`;
nenhuma repetição automática (R10); 320 px sem rolagem horizontal

**Scale/Scope**: ~25 módulos novos com testes (costing, production e shared), 4 rotas novas,
alterações pontuais em ~10 módulos existentes

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

| Princípio | Como o plano cumpre | Status |
| --- | --- | --- |
| I. Backend como autoridade | Custos, variação, médias, totais e páginas vêm da API; o cliente não soma nem recalcula; `403`/`404`/`409`/`422` definitivos; permissões só orientam a UI (R12) | ✅ |
| II. Contratos OpenAPI | Só as cinco rotas documentadas via cliente tipado gerado; relatório por variante sem `variant_id` (o contrato não tem); lacuna de variante por id tratada sem presumir endpoint (R7); tipos gerados inalterados (R1) | ✅ |
| III. Tenant e troca de contexto | Slices `actualCosts`, `costReports`, `outputReports` limpos em `tenantContextReset`/`sessionEnded`; `requestScope` aborta; `requestId`/`queryKey` descartam respostas antigas; páginas voltam a `/producao` ou `/custos` (R13) | ✅ |
| IV. Credenciais e dados | Colaborador só com `resources.employees.read` (índice local existente); ids de usuário, `movement_id`, `rate_id` e mensagens da API descartados; nada logado | ✅ |
| V. Integridade de dados | Decimais exatos preservados (`formatMoney` mantém as seis casas), sem arredondamento; nulos "Indisponível"/"Sem percentual"; sem mutações (não há `Idempotency-Key`); `429`/`503` tratados sem laço | ✅ |
| VI. Testes primeiro | Cada tarefa começa por teste que falha (domínio → gateway → thunks/slices → UI → rotas); roteiro manual com o backend local faz parte do aceite | ✅ |
| VII. Escopo incremental | Só a etapa 14; sem exportação, gráficos ou totais no cliente; nenhuma dependência; extensões mínimas (aba, cartões, links) | ✅ |
| VIII. TDD/DDD/Clean/SOLID | Custo real e relatórios de custo no domínio `costing`, relatório de produção no `production` (donos do backend, R2); regras puras (período, paginação, textos de nulo, permissões); portas novas sem alterar as existentes (ISP) | ✅ |
| Restrições técnicas / UX mínima | Carregando, falha, vazio, sem permissão, `404`, `not_started`; 320 px; instantes no fuso da loja e datas de relatório em UTC (R9) | ✅ |

Re-check pós-design (Phase 1): sem violações; Complexity Tracking vazio.

## Fronteiras e camadas (Princípio VIII)

Detalhes em [data-model.md](data-model.md), [report-gateways.md](contracts/report-gateways.md) e
[ui-actual-cost-reports.md](contracts/ui-actual-cost-reports.md).

- **shared/domain** (novo): `reportPeriod.ts` (R4), `reportPagination.ts` (R5).
- **shared/ui** (novo): `ReportPeriodForm.tsx` (formulário de período, erros no campo),
  `ReportPagination.tsx` ("Página X de Y", anterior/próxima), `useReportQuery.ts` (lê e normaliza
  `de`, `ate`, `variante`, `produto`, `pagina` da URL; relógio UTC injetável).
- **Domínio `costing`**:
  - domain: `actualCost.ts` (tipos, ordem dos componentes, rótulos, `costText`, `percentText`,
    `isZeroDecimal`, textos das pendências), `costReports.ts` (linhas e consulta),
    `costingError.ts` (+ `not_started`, `isNotStarted`), `costingPermissions.ts`
    (+ `canSeeActualCost`, `canReadCostReports`).
  - application: `ports.ts` (+ `ActualCostGateway`, `CostingDeps.actualCostGateway`),
    `actualCostThunks.ts` (`loadActualCost`, `loadVariance`), `costReportThunks.ts`
    (`loadOrderCostReport`, `loadVariantCostReport`), `testing/fakeActualCostGateway.ts` e
    fixtures.
  - infrastructure: `actualCostDto.ts`, `httpActualCostGateway.ts`, `costingHttp.ts`
    (+ operações e códigos `409` das novas rotas).
  - state: `actualCostsSlice.ts`, `costReportsSlice.ts`, selectors.
  - ui: `OrderCostScreen.tsx`, `ActualCostSection.tsx`, `ActualCostLinesTable.tsx`,
    `ActualCostIssues.tsx`, `VarianceSection.tsx`, `OrderCostReportScreen.tsx`,
    `VariantCostReportScreen.tsx`, `CostsHomeScreen.tsx` (cartões), `costingRoute.ts`
    (+ `orderCostReportHref`, `variantCostReportHref`), mensagens.
- **Domínio `production`**:
  - domain: `outputReport.ts`, `productionPermissions.ts` (+ `canReadOutputReport`).
  - application: `ports.ts` (+ `OutputReportGateway`, `ProductionDeps.outputReportGateway`),
    `outputReportThunks.ts`, `testing/fakeOutputReportGateway.ts`.
  - infrastructure: `outputReportDto.ts`, `httpOutputReportGateway.ts`.
  - state: `outputReportsSlice.ts`, selectors.
  - ui: `OutputReportScreen.tsx`; `productionRoute.ts` (+ `'custo'` em `OrderSection`,
    `outputReportHref`); `OrderHeader.tsx` (aba "Custo" condicional); `OrdersScreen.tsx` (link
    do relatório); `VariantOrdersScreen.tsx` (seção "Relatórios desta variante").
- **Identificação da variante**: hook `catalog/ui/useContextVariantSku.ts` (o catálogo é dono da
  variante; usado por `costing` e `production`) que, com
  `produto`+`variante` e `catalog.products.read`, carrega o produto pelas rotas existentes
  (`loadProduct`/`locateVariant`, como `useVariantContext` da etapa 11) e devolve o SKU; sem
  contexto, `null`.
- **Dependências entre domínios** (o implementador confere os nomes exatos exportados): de
  `catalog` `catalogThunkCreator`/`settle`, `COMMON_ERRORS`/`isRecord`/`StatusMap`,
  `MAX_LIST_OFFSET`, `loadProduct`/`locateVariant`, estilos de tabela; de `production`
  `OrderFrame`, `useOrderContext`, `useProductionReferences`, `useEmployeeIndex`,
  `orderStatusLabel`, `useLeftAfterTenantSwitch`; de `engineering` `formatMinutes`; de `inventory`
  `formatOccurredAt`/`STORE_TIME_ZONE`; de `materials` `formatDecimalText`, `UNIT_SYMBOLS`; de
  `shared` `formatMoney`/`formatPercent`, `formatDateText`, estilos; de `identity` permissões,
  `AccessDenied`, `tenantContextReset`/`sessionEnded`.

## Alterações em módulos existentes

| Arquivo | Mudança |
| --- | --- |
| `frontend/src/costing/domain/costingError.ts` | `not_started` em `CostingConflictCode`; `isNotStarted` |
| `frontend/src/costing/domain/costingPermissions.ts` (+ teste) | `canSeeActualCost`, `canReadCostReports` |
| `frontend/src/costing/infrastructure/costingHttp.ts` (+ teste) | operações `getActualCost`, `getVariance`, `listOrderCostReport`, `listVariantCostReport` no mapa de status e `409` |
| `frontend/src/costing/application/ports.ts` | `ActualCostGateway`; `CostingDeps.actualCostGateway` |
| `frontend/src/costing/ui/costingRoute.ts` (+ teste) | endereços dos relatórios de custo |
| `frontend/src/costing/ui/CostsHomeScreen.tsx` (+ teste) | cartões dos relatórios de custo (só com `canReadCostReports`) |
| `frontend/src/costing/application/testing/*`, `costing/ui/testing/*` | novo fake e store de teste com `actualCostGateway` |
| `frontend/src/production/domain/productionPermissions.ts` (+ teste) | `canReadOutputReport` |
| `frontend/src/production/application/ports.ts` | `OutputReportGateway`; `ProductionDeps.outputReportGateway` |
| `frontend/src/production/ui/productionRoute.ts` (+ teste) | seção `'custo'`; `outputReportHref` |
| `frontend/src/production/ui/OrderHeader.tsx` (+ teste) | aba "Custo" só com `canSeeActualCost` |
| `frontend/src/production/ui/OrdersScreen.tsx` (+ teste) | link "Relatório de produção" |
| `frontend/src/production/ui/VariantOrdersScreen.tsx` (+ teste) | seção "Relatórios desta variante" |
| `frontend/src/production/application/testing/*`, `production/ui/testing/*` | novo fake e store de teste com `outputReportGateway` |
| `frontend/src/catalog/ui/useContextVariantSku.ts` (novo, + teste) | SKU da variante do contexto `?produto&variante` (research R7) |
| `frontend/src/store/store.ts` (+ teste) | registrar `actualCosts`, `costReports`, `outputReports` e os gateways HTTP padrão |
| `frontend/src/app/(painel)/producao/[ordemId]/custo/page.tsx`, `producao/relatorio/page.tsx`, `custos/relatorios/ordens/page.tsx`, `custos/relatorios/variantes/page.tsx` (novos) | quatro rotas |
| `docs/frontend_admin_plano.md` | "Evidências da etapa 14"; etapa não marcada concluída antes do aceite do lojista |

## Project Structure

### Documentation (this feature)

```text
specs/012-custo-real-relatorios/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── report-gateways.md
│   └── ui-actual-cost-reports.md
├── checklists/requirements.md
├── decisoes-autonomas.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
frontend/src/
├── shared/domain/       reportPeriod, reportPagination (+ testes)
├── shared/ui/           ReportPeriodForm, ReportPagination, useReportQuery (+ testes)
├── costing/
│   ├── domain/          actualCost, costReports (novos); costingError, costingPermissions (alterados)
│   ├── application/     actualCostThunks, costReportThunks (novos); ports (alterado); testing/
│   ├── infrastructure/  actualCostDto, httpActualCostGateway (novos); costingHttp (alterado)
│   ├── state/           actualCostsSlice, costReportsSlice (+ selectors)
│   └── ui/              OrderCostScreen, ActualCostSection, ActualCostLinesTable, ActualCostIssues,
│                        VarianceSection, OrderCostReportScreen, VariantCostReportScreen (novos);
│                        CostsHomeScreen, costingRoute (alterados)
├── production/
│   ├── domain/          outputReport (novo); productionPermissions (alterado)
│   ├── application/     outputReportThunks (novo); ports (alterado); testing/
│   ├── infrastructure/  outputReportDto, httpOutputReportGateway (novos)
│   ├── state/           outputReportsSlice (+ selectors)
│   └── ui/              OutputReportScreen (novo); OrderHeader, OrdersScreen, VariantOrdersScreen,
│                        productionRoute (alterados)
├── app/(painel)/producao/[ordemId]/custo/page.tsx, producao/relatorio/page.tsx
├── app/(painel)/custos/relatorios/ordens/page.tsx, custos/relatorios/variantes/page.tsx
└── store/store.ts                                                            (alterado)
```

**Structure Decision**: aplicação web única em `frontend/`; custo real e relatórios de custo
estendem o domínio `costing` e o relatório de produção estende o `production`, espelhando os
donos no backend (ADR-022, ADR-023); período e paginação de relatório, usados pelos dois, ficam
em `shared`.

## Estratégia de testes (TDD)

1. Domínio: `reportPeriod` (datas inválidas como 2026-02-30 e 2027-13-01, 29/02 em bissexto e
   não bissexto, início > fim, exatamente 366 dias inclusivos aceito e 367 recusado, padrão de 30
   dias a partir de uma data UTC fixa, virada de ano); `reportPagination` (offset, última página
   com total 0, 50, 51, página além do total, limite de 10.000); `actualCost` (ordem dos
   componentes, `costText` com nulo e com seis casas preservadas, `percentText` nos três casos,
   `isZeroDecimal` com "0", "0.00", "-0.0", "0.000001", textos das quatro pendências com e sem
   nome); permissões (as quatro combinações de `costing.read`/`production.read`).
2. Gateway: cada linha de [report-gateways.md](contracts/report-gateways.md): caminho, parâmetros
   (`variant_id` omitido quando nulo; nunca no relatório por variante), `limit=50`, `offset`,
   status documentados, `409 not_started` e `409` com outro código, `422`, DTO fora do formato
   (enum desconhecido, decimal inválido, campo obrigatório ausente) → `unexpected`, campos
   descartados.
3. Thunks, slices e selectors: carregamento/falha por ordem e por relatório; `requestId` e
   `queryKey` obsoletos ignorados; descarte após `tenantContextReset`; reset em `sessionEnded`;
   `not_started` guardado como estado informativo.
4. UI por história: US1 (provisório × congelado, componentes, "Indisponível", pendências com nomes,
   linhas com e sem `resources.employees.read`, `not_started`, `404`, falha com "Tentar de novo",
   aba "Custo" ausente sem permissão e nenhuma chamada); US2 (tabela de variação, "Sem
   percentual", link do padrão com e sem contexto); US3 (formulário: validações sem requisição,
   URL atualizada, paginação com total, vazio, `422` mantendo valores, link para a ordem, filtro
   da variante com e sem SKU); US4 (linhas sem identificação, destaque com SKU do contexto,
   "Ver ordens" com período preservado, incompletas); US5 (relatório de produção sem nenhum
   custo, perfil só com `production.read`, validações); US6 (`rolePermissions` com owner,
   administrator, production_manager, auditor, catalog_manager, inventory_manager,
   materials_manager, procurement_manager e uma membership sintética só com `production.read` —
   nenhuma requisição sem permissão; troca de loja com consulta lenta via `twoStores`; sessão
   encerrada).
5. Varredura: nenhum `console`, `Number(`, `parseFloat`, `parseInt`, `toFixed` ou
   `Intl.NumberFormat` nos módulos novos (fora de testes).

## Complexity Tracking

Sem violações.
