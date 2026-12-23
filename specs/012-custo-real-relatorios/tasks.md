---
description: "Lista de tarefas da Etapa 14 — Custo real e relatórios"
---

# Tasks: Custo real e relatórios

**Input**: Design documents from `specs/012-custo-real-relatorios/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/report-gateways.md](contracts/report-gateways.md),
[contracts/ui-actual-cost-reports.md](contracts/ui-actual-cost-reports.md),
[quickstart.md](quickstart.md)

**Tests**: obrigatórios (constituição, Princípios VI e VIII — TDD). Em cada tarefa de teste,
escreva o teste, rode e confirme que **falha** antes da tarefa de implementação correspondente.
Comandos a partir de `frontend/`: `npx vitest run <arquivo>` para o teste focado.

**Organization**: tarefas agrupadas por história (US1–US6 de spec.md), na ordem de prioridade
(US1–US2 P1; US3–US6 P2). Caminhos relativos à raiz do repositório. Antes de escrever código Next
(rotas), ler `frontend/node_modules/next/dist/docs/` (App Router, `params` assíncrono,
`useSearchParams` com `Suspense`) e seguir as páginas existentes em `frontend/src/app/(painel)/`;
antes de slices, os guias em `frontend/node_modules/@reduxjs/toolkit/skills/` citados em
`frontend/AGENTS.md`. Seguir os padrões de `frontend/src/costing/` e `frontend/src/production/`
(thunk com `settle`, gateway que nunca lança, `twoStores`, `OrderFrame`,
`useLeftAfterTenantSwitch`). Conferir os nomes exatos exportados pelos módulos reutilizados antes
de importá-los. Nenhuma tarefa altera contratos OpenAPI nem tipos gerados (research R1).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: história de spec.md (US1…US6)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: confirmar a linha de base (research R1).

- [X] T001 Em `frontend/`, rodar `npm ci`, `npm test` e `npm run api:generate` seguido de `git diff --exit-code -- src/api/generated`, registrando que a linha de base está verde e que `src/api/generated/costing.ts` e `src/api/generated/production.ts` já contêm `actual-cost`, `variance`, `reports/production-orders`, `reports/variants` e `reports/output` (sem alterar contratos nem tipos)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: período e paginação de relatório, permissões, erros, portas, gateways, slices e
registro no store, usados por todas as histórias.

**⚠️ CRITICAL**: nenhuma história começa antes desta fase.

### Tests (escrever primeiro, devem falhar)

- [X] T002 [P] Testes de `frontend/src/shared/domain/reportPeriod.test.ts` conforme data-model.md (`reportPeriod`: `MAX_REPORT_DAYS`, `parseReportDate`, `inclusiveDays`, `validateReportPeriod`, `defaultReportPeriod`, `addDays`) e research R4: datas inexistentes (2026-02-30, 2027-13-01, texto livre), 29/02 em ano bissexto e não bissexto, início > fim (`from_after_to`), ausentes (`from_required`/`to_required`), exatamente 366 dias inclusivos aceito e 367 recusado (`too_long`), virada de ano, padrão de 30 dias inclusivos a partir de uma data UTC fixa
- [X] T003 [P] Testes de `frontend/src/shared/domain/reportPagination.test.ts` conforme data-model.md (`REPORT_PAGE_SIZE` = 50, `reportOffset`, `lastReportPage`, `hasNextReportPage`, `reportQueryKey`) e research R5: total 0, 50, 51, 120; página além do total; deslocamento nunca acima de 10.000 (`MAX_LIST_OFFSET`); chave estável com e sem variante
- [X] T004 [P] Testes de permissões em `frontend/src/costing/domain/costingPermissions.test.ts` (`canSeeActualCost`, `canReadCostReports`: as quatro combinações de `costing.read`/`production.read`) e `frontend/src/production/domain/productionPermissions.test.ts` (`canReadOutputReport`) conforme research R12
- [X] T005 [P] Testes de domínio em `frontend/src/costing/domain/actualCost.test.ts` conforme data-model.md (`ActualCost`, `ActualCostLine`, `ActualCostIssue.code`, `Variance`, `CostComponents`): ordem fixa `COST_COMPONENTS` + total; `componentLabel`; `sourceKindLabel`; `costText` (nulo → "Indisponível"; preserva as casas recebidas: "87.087500" → "R$ 87,087500" e "10" → "R$ 10,00"; negativo com "−"); `percentText` (nulo + padrão zero → "Sem percentual"; nulo + padrão não zero ou nulo → "Indisponível"; valor → `formatPercent`); `isZeroDecimal` ("0", "0.00", "-0.0" verdadeiros; "0.000001" falso); `issueText` para os quatro códigos com e sem nome da referência e com data (research R11)
- [X] T006 [P] Testes de `frontend/src/costing/infrastructure/costingHttp.test.ts` estendidos: operações `getActualCost`, `getVariance` (404 → `not_found`; 409 com `not_started` → `{ kind: 'conflict', code: 'not_started' }`; 409 com outro código → `conflict` sem código) e `listOrderCostReport`, `listVariantCostReport` (422 → `validation`; 404 → `unexpected`), e `isNotStarted` em `frontend/src/costing/domain/costingError.test.ts` (data-model.md "Erros")
- [X] T007 [P] Testes de DTO em `frontend/src/costing/infrastructure/actualCostDto.test.ts` conforme contracts/report-gateways.md e data-model.md (`ActualCost`, `ActualCostLine`, `ActualCostIssue`, `Variance`, `OrderCostReportRow`, `VariantCostReportRow`, `ReportPage`): conversão `snake_case` → `camelCase`; nulos preservados; `movement_id`, `rate_id` e campos extras descartados; enum desconhecido de componente, origem ou pendência, decimal fora do padrão `^-?[0-9]+(\.[0-9]+)?$` ou campo obrigatório ausente → inválido
- [X] T008 [P] Testes de `frontend/src/costing/infrastructure/httpActualCostGateway.test.ts` conforme contracts/report-gateways.md: caminhos exatos; `closed_from`/`closed_to`/`limit=50`/`offset`; `variant_id` omitido quando nulo no relatório por ordem e **nunca** enviado no relatório por variante; `signal` repassado; status mapeados; `503` → `unavailable`; `429` → `unexpected` (convenção de `costingHttp`, contracts/report-gateways.md); falha de rede → `network`; corpo inválido → `unexpected`; nunca lança
- [X] T009 [P] Testes de `frontend/src/production/infrastructure/outputReportDto.test.ts` e `frontend/src/production/infrastructure/httpOutputReportGateway.test.ts` conforme contracts/report-gateways.md e data-model.md (`OutputReportRow`): `from`, `to`, `variant_id?`, `limit=50`, `offset`; 422 → `validation`; `503` → `unavailable`; `429` com `Retry-After` → `{ kind: 'unavailable', rateLimited: true, retryAfter }` (convenção de `productionHttp`); peças inteiras (não inteiro → inválido); nunca lança
- [X] T010 [P] Testes de slices e selectors: `frontend/src/costing/state/actualCostsSlice.test.ts` (por `orderId`, `actualCost` e `variance` independentes; `requestId` obsoleto ignorado; `not_started` guardado; reset em `tenantContextReset` e `sessionEnded`), `frontend/src/costing/state/costReportsSlice.test.ts` e `frontend/src/production/state/outputReportsSlice.test.ts` (resposta aplicada só com `requestId` e `queryKey` atuais; reset na troca de loja e no fim da sessão), conforme data-model.md "Estado"
- [X] T011 [P] Testes de thunks em `frontend/src/costing/application/actualCostThunks.test.ts`, `frontend/src/costing/application/costReportThunks.test.ts` e `frontend/src/production/application/outputReportThunks.test.ts` com os fakes novos: chamada com o `signal` do `requestScope`; resposta descartada após a troca de loja; nenhuma repetição automática após falha; `queryKey` derivada de `reportQueryKey`

### Implementation

- [X] T012 [P] Implementar `frontend/src/shared/domain/reportPeriod.ts` (data-model.md `reportPeriod.MAX_REPORT_DAYS`, `reportPeriod.validateReportPeriod`, `reportPeriod.defaultReportPeriod`; valida `CostReportQuery.from`, `CostReportQuery.to`, `OutputReportQuery.from` e `OutputReportQuery.to`; aritmética inteira de calendário, sem `Date` em fuso local, sem `Number(`/`parseInt`: converter dígitos por tabela ou multiplicação de caracteres) até T002 passar
- [X] T013 [P] Implementar `frontend/src/shared/domain/reportPagination.ts` (data-model.md `reportPagination.REPORT_PAGE_SIZE`, `reportPagination.lastReportPage`, `ReportPage.total`, `ReportPage.offset`, `CostReportQuery.page`, `OutputReportQuery.page`; reutilizar `MAX_LIST_OFFSET` de `frontend/src/catalog/domain/listPagination.ts`) até T003 passar
- [X] T014 [P] Implementar `canSeeActualCost`/`canReadCostReports` em `frontend/src/costing/domain/costingPermissions.ts` e `canReadOutputReport` em `frontend/src/production/domain/productionPermissions.ts` até T004 passar
- [X] T015 [P] Implementar `frontend/src/costing/domain/actualCost.ts` e `frontend/src/costing/domain/costReports.ts` (tipos de data-model.md: `ActualCostLine.component`, `ActualCostLine.sourceKind`, `ActualCostIssue.code`, `ActualCostIssue.referenceId`, `ActualCost.components`, `ActualCost.unitCost`, `ActualCost.isProvisional`, `ActualCost.frozenAt`, `Variance.variancePercent`, `Variance.standard`, `OrderCostReportRow.standardTotal` (não nulo), `VariantCostReportRow.incompleteOrders`, `CostReportQuery.variantId`; e funções puras; usar `formatMoney`/`formatPercent` de `frontend/src/shared/domain/decimalDisplay.ts`) até T005 passar
- [X] T016 Acrescentar `not_started` a `CostingConflictCode` e `isNotStarted` em `frontend/src/costing/domain/costingError.ts`; acrescentar as quatro operações e os códigos `409` em `frontend/src/costing/infrastructure/costingHttp.ts` até T006 passar
- [X] T017 Implementar `frontend/src/costing/infrastructure/actualCostDto.ts` validando os enums de data-model.md `ActualCostLine.component`, `ActualCostLine.sourceKind` e `ActualCostIssue.code`, os decimais (`ActualCostLine.value`, `ActualCostLine.baseQuantity`, `ActualCostLine.hours`, `ActualCostLine.rate`, `Variance.plannedSetupMinutes`, `OrderCostReportRow.standardTotal`), os inteiros (`ActualCost.goodQuantity`, `ActualCost.scrapQuantity`, `OrderCostReportRow.orderNumber`, `VariantCostReportRow.goodQuantity`) as datas (`ActualCostLine.workDate`, `ActualCostIssue.workDate` como AAAA-MM-DD ou nulo; `ActualCost.frozenAt` e `OrderCostReportRow.closedAt` como instante ISO), e descartando `movement_id`/`rate_id`, até T007 passar
- [X] T018 Declarar `ActualCostGateway` e `CostingDeps.actualCostGateway` em `frontend/src/costing/application/ports.ts`; implementar `frontend/src/costing/infrastructure/httpActualCostGateway.ts` sobre o cliente tipado gerado até T008 passar; criar `frontend/src/costing/application/testing/fakeActualCostGateway.ts` (padrão: falha o teste se chamado sem configuração) e fixtures em `frontend/src/costing/application/testing/costingFixtures.ts`
- [X] T019 Implementar `frontend/src/production/domain/outputReport.ts` e `frontend/src/production/infrastructure/outputReportDto.ts` (data-model.md `OutputReportRow.day` como data AAAA-MM-DD, `OutputReportRow.goodQuantity` e `OutputReportRow.scrapQuantity` inteiros, `OutputReportQuery.variantId` opcional), `frontend/src/production/infrastructure/httpOutputReportGateway.ts`; declarar `OutputReportGateway` e `ProductionDeps.outputReportGateway` em `frontend/src/production/application/ports.ts`; criar `frontend/src/production/application/testing/fakeOutputReportGateway.ts` até T009 passar
- [X] T020 Implementar `frontend/src/costing/state/actualCostsSlice.ts`, `frontend/src/costing/state/costReportsSlice.ts`, `frontend/src/production/state/outputReportsSlice.ts` e os selectors (`selectActualCostEntry`, `selectVarianceEntry`, `selectCanSeeActualCost`, `selectOrderCostReport`, `selectVariantCostReport`, `selectCanReadCostReports`, `selectOutputReport`, `selectCanReadOutputReport`) até T010 passar
- [X] T021 Implementar `frontend/src/costing/application/actualCostThunks.ts`, `frontend/src/costing/application/costReportThunks.ts` e `frontend/src/production/application/outputReportThunks.ts` até T011 passar
- [X] T022 Registrar `actualCosts`, `costReports` e `outputReports` em `combineSlices` e os gateways HTTP padrão em `frontend/src/store/store.ts` (+ teste em `frontend/src/store/store.test.ts`); estender `frontend/src/costing/application/testing/costingStore.ts`, `frontend/src/costing/ui/testing/renderCosting.tsx`, `frontend/src/costing/ui/testing/twoStores.tsx`, `frontend/src/production/ui/testing/renderProduction.tsx` e `frontend/src/production/ui/testing/twoStores.tsx` com os novos fakes; rodar `npm test` e confirmar que nenhum teste existente quebrou

**Checkpoint**: fundação pronta; histórias podem começar.

---

## Phase 3: User Story 1 - Custo real da ordem de produção (Priority: P1) 🎯 MVP

**Goal**: subpágina "Custo" com o custo real provisório ou congelado, linhas e pendências
(FR-001, FR-003–FR-008, FR-017b, FR-019–FR-021, FR-023).

**Independent Test**: com ordens em andamento, encerrada e em rascunho, abrir a aba "Custo" e
conferir componentes, total, custo por peça, linhas, pendências e o selo provisório/congelado;
rascunho mostra "ainda não foi iniciada".

### Tests (escrever primeiro, devem falhar)

- [X] T023 [P] [US1] Testes de rota em `frontend/src/production/ui/productionRoute.test.ts`: `orderHref(id, variant, 'custo')` → `/producao/{id}/custo` preservando `?produto&variante`
- [X] T024 [P] [US1] Testes de `frontend/src/production/ui/OrderHeader.test.tsx`: aba "Custo" depois de "Entregas" só com `costing.read` + `production.read`, marcada `aria-current="page"` na seção `'custo'`; ausente sem `costing.read`
- [X] T025 [US1] Testes de `frontend/src/costing/ui/OrderCostScreen.test.tsx` conforme contracts/ui-actual-cost-reports.md §1: selo "Provisório — recalculado a cada consulta" e "Congelado em {data e hora no fuso da loja}"; aviso "Custo incompleto"; resumo (peças boas, refugadas, custo total, custo por peça, retrabalho) com valores exatos da fixture (seis casas preservadas); componente e total nulos como "Indisponível" e nunca "R$ 0,00"; pendências com nomes de material, centro e máquina e data, e overhead com link "Taxa de overhead" para `/custos/overhead`; linhas com componente, origem, referência, quantidade + símbolo, "acima do planejado", horas, data, taxa, valor, retrabalho; colaborador pelo nome com `resources.employees.read` e "Colaborador oculto" sem a permissão (sem consulta de colaboradores); referência sem nome no índice com rótulo neutro e nenhum id na tela; pendências repetidas do mesmo código aparecem uma vez por origem (`sourceId`); ordem com zero peças boas mostra custo por peça "Indisponível" e o total quando existir; linhas vazias; `not_started` com o texto informativo e sem "Tentar de novo"; falha com "Tentar de novo" que só consulta ao clicar; `404` com "Ordem não encontrada."; carregamento
- [X] T026 [P] [US1] Teste de permissão em `frontend/src/costing/ui/OrderCostScreen.permissions.test.tsx`: sem `costing.read` (ou sem `production.read`) mostra acesso negado e o fake de `ActualCostGateway` não é chamado

### Implementation

- [X] T027 [US1] Acrescentar `'custo'` a `OrderSection` e o segmento `/custo` em `frontend/src/production/ui/productionRoute.ts` até T023 passar
- [X] T028 [US1] Acrescentar a aba "Custo" condicional (`selectCanSeeActualCost`) em `frontend/src/production/ui/OrderHeader.tsx` até T024 passar
- [X] T029 [P] [US1] Implementar `frontend/src/costing/ui/ActualCostIssues.tsx` e `frontend/src/costing/ui/ActualCostLinesTable.tsx` (tabela com a classe compartilhada e `data-label`; nomes por `useProductionReferences`/índices e `useEmployeeIndex` só com `resources.employees.read`; data-model.md `ActualCostLine.*` e `ActualCostIssue.*`)
- [X] T030 [US1] Implementar `frontend/src/costing/ui/ActualCostSection.tsx` e `frontend/src/costing/ui/OrderCostScreen.tsx` (dentro de `OrderFrame` com section `'custo'`; dispara `loadActualCost` e `loadVariance` em paralelo; mensagens em `frontend/src/costing/ui/costingMessages.ts`) até T025 e T026 passarem
- [X] T031 [US1] Criar a rota `frontend/src/app/(painel)/producao/[ordemId]/custo/page.tsx` seguindo as páginas irmãs (`apontamentos`, `entregas`) e a documentação do Next instalada

**Checkpoint**: US1 funcional e testável sozinha.

---

## Phase 4: User Story 2 - Variação padrão × real da ordem (Priority: P1)

**Goal**: tabela de variação por componente e total, preparação e retrabalho, link do padrão
(FR-009–FR-011).

**Independent Test**: com uma ordem encerrada com peças boas, conferir a tabela de variação,
"Sem percentual", "Indisponível" e o link do padrão com e sem contexto da variante.

### Tests (escrever primeiro, devem falhar)

- [X] T032 [US2] Testes de `frontend/src/costing/ui/VarianceSection.test.tsx` conforme contracts/ui-actual-cost-reports.md §1 e data-model.md (`Variance.standardUnit`, `.standard`, `.actual`, `.variance`, `.variancePercent`, `.plannedSetupMinutes`, `.reworkCost`): colunas "Padrão unitário", "Padrão ({n} peças)", "Real", "Variação", "Variação %" com valores exatos; variação negativa com "−R$"; percentual nulo com padrão zero → "Sem percentual"; variação nula → "Indisponível"; selo provisório/congelado; preparação planejada em minutos e retrabalho; link "Ver custo padrão usado" para `standardCostHref(produto, variante, standardCostId)` só com contexto coerente e `canSeeVariantCost`, senão o texto "Custo padrão congelado na liberação"; `not_started` informativo; falha com "Tentar de novo"

### Implementation

- [X] T033 [US2] Implementar `frontend/src/costing/ui/VarianceSection.tsx` e incluí-la em `frontend/src/costing/ui/OrderCostScreen.tsx` até T032 passar (sem quebrar T025)

**Checkpoint**: US1 + US2 completas (MVP da etapa).

---

## Phase 5: User Story 3 - Relatório de custo por ordem encerrada (Priority: P2)

**Goal**: `/custos/relatorios/ordens` com período, filtro de variante, paginação e link para a
ordem (FR-002, FR-012–FR-014, FR-017, FR-018).

**Independent Test**: com ordens encerradas em datas diferentes, filtrar um período, paginar,
conferir valores e abrir uma ordem.

### Tests (escrever primeiro, devem falhar)

- [X] T034 [P] [US3] Testes de `frontend/src/shared/ui/ReportPeriodForm.test.tsx` e `frontend/src/shared/ui/ReportPagination.test.tsx`: mensagens de erro no campo (`aria-invalid`, `aria-describedby`) para cada `PeriodError`, nenhum envio com período inválido, envio com período válido chama o callback com as datas; legenda configurável; "Página X de Y · Z {rótulo}", "Anterior"/"Próxima" desabilitados nos limites
- [X] T035 [P] [US3] Testes de `frontend/src/shared/ui/useReportQuery.test.tsx`: lê `de`, `ate`, `variante`, `produto`, `pagina`; sem datas aplica `defaultReportPeriod` com relógio UTC injetado; datas ou página inválidas → valores normalizados com indicação de correção do endereço; constrói o endereço omitindo vazios e `pagina=1`
- [X] T036 [P] [US3] Testes de `frontend/src/costing/ui/costingRoute.test.ts`: `orderCostReportHref` e `variantCostReportHref` com período, variante, produto e página (vazios omitidos)
- [X] T037 [US3] Testes de `frontend/src/costing/ui/OrderCostReportScreen.test.tsx` conforme contracts/ui-actual-cost-reports.md §2 e data-model.md (`OrderCostReportRow.*`): período padrão consulta `closed_from`/`closed_to` corretos; colunas com valores exatos e "Indisponível" para nulos; "Completo"/"Incompleto"; link "Ordem {n}" para `/producao/{id}` (com `?produto&variante` só na linha da variante do contexto); envio do formulário atualiza a URL e volta à página 1; período de 367 dias e invertido recusados sem requisição; paginação com total e nenhuma página além do total (página da URL acima do total substituída uma vez pela última, sem laço); filtro "Filtrado pela variante {SKU}" com contexto e "Filtrado por uma variante sem identificação" sem `produto`, com "Remover filtro"; vazio; `422` com "Período inválido para a API." mantendo os valores; `403` com acesso negado; `503` com mensagem de indisponibilidade e `429` com mensagem genérica, ambos com "Tentar de novo" e sem nova requisição automática; falha de rede com "Tentar de novo"
- [X] T038 [P] [US3] Teste de permissão em `frontend/src/costing/ui/OrderCostReportScreen.permissions.test.tsx`: sem `costing.read` ou sem `production.read` → acesso negado e nenhuma chamada ao gateway

### Implementation

- [X] T039 [P] [US3] Implementar `frontend/src/shared/ui/ReportPeriodForm.tsx` e `frontend/src/shared/ui/ReportPagination.tsx` (estilos de `frontend/src/shared/ui/styles.ts`) até T034 passar
- [X] T040 [P] [US3] Implementar `frontend/src/shared/ui/useReportQuery.ts` até T035 passar
- [X] T041 [P] [US3] Acrescentar `orderCostReportHref`/`variantCostReportHref` e as constantes `COSTS_ORDER_REPORT_PATH`/`COSTS_VARIANT_REPORT_PATH` em `frontend/src/costing/ui/costingRoute.ts` até T036 passar
- [X] T042 [US3] Implementar o hook de identificação da variante do contexto `frontend/src/catalog/ui/useContextVariantSku.ts` (com `produto`+`variante` e `catalog.products.read`, carrega o produto pelas rotas existentes como `useVariantContext`/`loadProduct` + `locateVariant`; variante fora do produto ou falha → sem SKU; research R7) com teste `frontend/src/catalog/ui/useContextVariantSku.test.tsx` escrito antes
- [X] T043 [US3] Implementar `frontend/src/costing/ui/OrderCostReportScreen.tsx` (volta a `/custos` após troca de loja) até T037 e T038 passarem
- [X] T044 [US3] Criar a rota `frontend/src/app/(painel)/custos/relatorios/ordens/page.tsx` (com `Suspense` para `useSearchParams`, conforme a documentação do Next instalada)

**Checkpoint**: US3 funcional.

---

## Phase 6: User Story 4 - Relatório de custo por variante (Priority: P2)

**Goal**: `/custos/relatorios/variantes` com linhas sem identificação, destaque da variante do
contexto e "Ver ordens" (FR-015, FR-017, FR-017a).

**Independent Test**: com ordens encerradas de duas variantes, conferir contagens, médias, padrão
vigente e variação acumulada, incompletas, destaque com SKU e "Ver ordens".

### Tests (escrever primeiro, devem falhar)

- [X] T045 [US4] Testes de `frontend/src/costing/ui/VariantCostReportScreen.test.tsx` conforme contracts/ui-actual-cost-reports.md §3 e data-model.md (`VariantCostReportRow.*`): requisição sem `variant_id` mesmo com `variante` na URL; linhas "Variante sem identificação"; linha cujo `variantId` é o da URL com contexto mostra o SKU e "Variante desta página"; "Incompletas" com nota "fora das médias" quando > 0; valores exatos e "Indisponível"; "Ver ordens" aponta para `orderCostReportHref` com o mesmo período e `variante={id}` (e `produto` só na variante do contexto); vazio; validações e paginação como em T037; sem permissão → acesso negado e nenhuma chamada

### Implementation

- [X] T046 [US4] Implementar `frontend/src/costing/ui/VariantCostReportScreen.tsx` (reutiliza `ReportPeriodForm`, `ReportPagination`, `useReportQuery`, `useContextVariantSku`) até T045 passar
- [X] T047 [US4] Criar a rota `frontend/src/app/(painel)/custos/relatorios/variantes/page.tsx`

**Checkpoint**: US4 funcional.

---

## Phase 7: User Story 5 - Relatório de produção por dia e variante (Priority: P2)

**Goal**: `/producao/relatorio` só com `production.read`, sem custo (FR-002, FR-012, FR-013,
FR-016, FR-021).

**Independent Test**: com entregas e refugos em dias diferentes, consultar o período e conferir
as quantidades; perfil só com `production.read` consulta sem nenhuma requisição de custo.

### Tests (escrever primeiro, devem falhar)

- [X] T048 [P] [US5] Testes de `frontend/src/production/ui/productionRoute.test.ts`: `outputReportHref` com período, variante, produto e página
- [X] T049 [US5] Testes de `frontend/src/production/ui/OutputReportScreen.test.tsx` conforme contracts/ui-actual-cost-reports.md §4 e data-model.md (`OutputReportRow.*`): legenda "Dias em UTC; período de até 366 dias"; colunas "Dia" (data UTC), "Variante", "Peças boas", "Peças refugadas" com inteiros; filtro `variant_id` quando há `variante` na URL; SKU só na variante do contexto; nenhum texto "R$" nem chamada ao `ActualCostGateway`; membership sintética só com `production.read` consulta normalmente; sem `production.read` → acesso negado e nenhuma chamada; validações, vazio, `422`, paginação e falha como em T037; `429` com "Muitas requisições. Aguarde N segundos…" e sem nova requisição automática

### Implementation

- [X] T050 [US5] Acrescentar `outputReportHref` e `PRODUCTION_REPORT_PATH` em `frontend/src/production/ui/productionRoute.ts` até T048 passar
- [X] T051 [US5] Implementar `frontend/src/production/ui/OutputReportScreen.tsx` (volta a `/producao` após troca de loja; identificação da variante por `useContextVariantSku` de T042) até T049 passar
- [X] T052 [US5] Criar a rota `frontend/src/app/(painel)/producao/relatorio/page.tsx` e confirmar que ela não colide com `producao/[ordemId]` (segmento estático tem precedência; teste de build em T061)

**Checkpoint**: US5 funcional.

---

## Phase 8: User Story 6 - Perfis, sessão, troca de loja, acessos e documentação (Priority: P2)

**Goal**: pontos de acesso, perfis, troca de loja, sessão e evidências (FR-001, FR-002, FR-022,
FR-024–FR-027).

**Independent Test**: repetir com os papéis; trocar de loja com consulta lenta; sessão
encerrada; gates verdes.

### Tests (escrever primeiro, devem falhar)

- [X] T053 [P] [US6] Testes de `frontend/src/costing/ui/CostsHomeScreen.test.tsx`: cartões "Custo por ordem encerrada" e "Custo por variante" com links corretos só com `canReadCostReports`; ausentes só com `inventory.costs.read` + `inventory.stock.read`
- [X] T054 [P] [US6] Testes de `frontend/src/production/ui/OrdersScreen.test.tsx` (link "Relatório de produção") e `frontend/src/production/ui/VariantOrdersScreen.test.tsx` (seção "Relatórios desta variante": "Produção desta variante" com `production.read`; "Custo das ordens encerradas" e "Custo por variante" só com `canReadCostReports`; todos com `?variante&produto`)
- [X] T055 [P] [US6] Testes de papéis em `frontend/src/costing/ui/actualCostRolePermissions.test.tsx`: owner, administrator, production_manager, auditor, catalog_manager, inventory_manager, materials_manager, procurement_manager e membership sintética só com `production.read`; para cada um, aba "Custo", cartões, links e rotas visíveis conforme as permissões e nenhuma chamada aos gateways sem a permissão (SC-003)
- [X] T056 [P] [US6] Testes de troca de loja e sessão em `frontend/src/costing/ui/actualCostReports.tenantSwitch.test.tsx` e `frontend/src/production/ui/outputReport.tenantSwitch.test.tsx` com `twoStores`: consulta lenta da loja A respondida depois da troca não aparece na loja B; subpágina de custo volta a `/producao`, relatórios de custo a `/custos`, relatório de produção a `/producao`; `sessionEnded` limpa os três slices; `401` sem renovação leva ao login sem repetir consultas em laço

### Implementation

- [X] T057 [US6] Acrescentar os cartões em `frontend/src/costing/ui/CostsHomeScreen.tsx` até T053 passar
- [X] T058 [US6] Acrescentar o link em `frontend/src/production/ui/OrdersScreen.tsx` e a seção em `frontend/src/production/ui/VariantOrdersScreen.tsx` até T054 passar
- [X] T059 [US6] Ajustar o que T055 e T056 apontarem (sem enfraquecer testes) até passarem
- [X] T060 [US6] Registrar "Evidências da etapa 14" em `docs/frontend_admin_plano.md` (rotas, permissões, decisões do clarify, gates e roteiro manual), sem marcar a etapa como concluída antes do aceite do lojista; acrescentar ao item 8 de "Pontos a resolver" que os relatórios da etapa 14 têm a mesma lacuna de identificação de variante

**Checkpoint**: todas as histórias completas.

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T061 Rodar em `frontend/` todos os gates de `.github/workflows/frontend.yml`: `npm ci`, `npm run lint`, `npm run format:check`, `npm test`, `npm run api:generate`, `git ls-files --error-unmatch` dos oito tipos gerados, `git diff --exit-code -- src/api/generated` e `npm run build` (o build deve listar `/producao/[ordemId]/custo`, `/producao/relatorio`, `/custos/relatorios/ordens` e `/custos/relatorios/variantes`); corrigir falhas
- [X] T062 [P] Varredura de proibidos nos módulos novos e alterados (fora de testes): nenhum `console.`, `Number(`, `parseFloat`, `parseInt`, `toFixed` ou `Intl.NumberFormat` em `frontend/src/shared/domain/report*`, `frontend/src/shared/ui/Report*`, `frontend/src/shared/ui/useReportQuery.ts`, nos arquivos novos de `frontend/src/costing` e `frontend/src/production`; nenhum id exibido como rótulo
- [X] T063 [P] Revisão de 320 px por inspeção: todas as tabelas novas usam a classe compartilhada de tabela e `data-label` em todas as células; formulário de período sem largura fixa
- [X] T064 Executar o roteiro manual de [quickstart.md](quickstart.md) com o backend local (`../fdc_backend`, base dedicada, sem bootstrap em base compartilhada) e registrar o resultado em `docs/frontend_admin_plano.md`; backend indisponível é bloqueio externo e deve ser relatado, e a etapa não é considerada aceita sem esse roteiro

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 (bloqueia tudo) → histórias.
- US1 (Phase 3) → US2 (Phase 4): a variação entra na tela de US1.
- US3 (Phase 5) cria `ReportPeriodForm`, `ReportPagination`, `useReportQuery` e
  `useContextVariantSku`, usados por US4 e US5 → US4 e US5 depois de US3 (podem rodar em
  paralelo entre si).
- US6 depende de US1–US5 (aponta para todas as rotas).
- Polish por último.

### Parallel Opportunities

- Phase 2: T002–T011 em paralelo; T012–T015 em paralelo; T016→T017→T018 em sequência; T019 em
  paralelo com T016–T018.
- US3: T034, T035, T036 em paralelo; T039, T040, T041 em paralelo.
- US4 e US5 em paralelo após US3.
- US6: T053–T056 em paralelo.

## Implementation Strategy

1. MVP: Phases 1–4 (custo real + variação na ordem) — atende a jornada "encerrar → conferir o
   custo real e a variação" do gate de entrega.
2. Incremento: US3 → US4/US5 (relatórios).
3. US6 e Polish fecham permissões, isolamento, documentação, gates e roteiro manual.

## Phase 10: Convergence

- [X] T065 Voltar à última página válida também quando os dados encolhem uma segunda vez no mesmo período e filtro, sem laço, em `frontend/src/shared/ui/useReportQuery.ts` com teste antes em `useReportQuery.test.tsx` per spec Edge Cases: deslocamento além do total (partial)
