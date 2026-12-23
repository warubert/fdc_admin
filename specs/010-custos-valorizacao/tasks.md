---
description: "Lista de tarefas da Etapa 12 — Custos e valorização"
---

# Tasks: Custos e valorização do estoque

**Input**: Design documents from `specs/010-custos-valorizacao/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/costing-gateway.md](contracts/costing-gateway.md),
[contracts/valuation-gateway.md](contracts/valuation-gateway.md),
[contracts/ui-costs.md](contracts/ui-costs.md), [quickstart.md](quickstart.md)

**Tests**: obrigatórios (constituição, Princípios VI e VIII — TDD). Em cada tarefa de teste,
escreva o teste, rode e confirme que **falha** antes da tarefa de implementação correspondente.
Comandos a partir de `frontend/`: `npx vitest run <arquivo>` para o teste focado.

**Organization**: tarefas agrupadas por história (US1–US7 de spec.md), na ordem de prioridade
(US1, US2 P1; US3, US4, US5, US7 P2; US6 P3). Caminhos relativos à raiz do repositório. Antes de
escrever código Next (rotas), ler `frontend/node_modules/next/dist/docs/` (App Router,
`useParams`, `useSearchParams`, `Suspense`); antes de slices, os guias em
`frontend/node_modules/@reduxjs/toolkit/skills/` citados em `frontend/AGENTS.md`. Seguir os
padrões de `frontend/src/engineering/` (thunk com `settle`, gateway que nunca lança, `twoStores`).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: história de spec.md (US1…US7)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: tipos gerados do contrato de custeio e verificação na CI (research R2, FR-022).

- [x] T001 Acrescentar `&& openapi-typescript ../docs/openapi-admin-costing.yaml -o src/api/generated/costing.ts` ao script `api:generate` em `frontend/package.json`, rodar `npm run api:generate` em `frontend/` e conferir que só `frontend/src/api/generated/costing.ts` é criado (os seis tipos existentes sem diferença); marcar o arquivo com `git add -N` (sem commit), como nas etapas anteriores
- [x] T002 [P] Incluir `src/api/generated/costing.ts` no passo `git ls-files --error-unmatch` de `.github/workflows/frontend.yml` e no bloco de comandos de validação de `frontend/AGENTS.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: formatação compartilhada, tipos, erros, permissões, HTTP, DTO, portas, thunks base,
slices vazios e registro no store dos dois domínios.

**⚠️ CRITICAL**: nenhuma história começa antes desta fase.

### Testes (escrever primeiro)

- [x] T003 [P] Teste de `formatFixedDecimal`/`formatCost`/`formatMoney`/`formatPercent` (data-model.md › Compartilhado; research R3: completa zeros, milhar, "−", mais casas preservadas, nunca arredonda) em `frontend/src/shared/domain/decimalDisplay.test.ts`
- [x] T004 [P] Teste de `formatDateText` (research R15) em `frontend/src/shared/domain/dateText.test.ts`
- [x] T005 [P] Teste das permissões de custeio (`canReadCosting`, `canManageCosting`, `canSeeVariantCost`) em `frontend/src/costing/domain/costingPermissions.test.ts`
- [x] T006 [P] Teste das permissões de valorização (`canReadValuation`, `canWriteValuation`) em `frontend/src/valuation/domain/valuationPermissions.test.ts`
- [x] T007 [P] Teste do HTTP de custeio (mapa comum de status e códigos refinados por operação de contracts/costing-gateway.md) em `frontend/src/costing/infrastructure/costingHttp.test.ts`
- [x] T008 [P] Teste do HTTP de valorização (mapa comum; `code` guardado em `409`, mensagem descartada; research R6) em `frontend/src/valuation/infrastructure/valuationHttp.test.ts`
- [x] T009 [P] Teste do DTO de custeio (custo da variante, padrão resumo e completo, resumo do produto, taxa e taxa vigente: snake → camel, nulos preservados, decimal inválido → `unexpected`, ids de autor não expostos) em `frontend/src/costing/infrastructure/costingDto.test.ts`
- [x] T010 [P] Teste do gateway de custo da variante — todas as linhas de `VariantCostGateway` em contracts/costing-gateway.md (`getVariantCost` com `variant_id` divergente → `unexpected`; `listStandardCosts` com `limit`/`offset`; `fixStandardCost` sem corpo, com `Idempotency-Key`, `201`, quatro `409` refinados; `getStandardCost`; `getProductCostSummary`) em `frontend/src/costing/infrastructure/httpVariantCostGateway.test.ts`
- [x] T011 [P] Teste do gateway de overhead — todas as linhas de `OverheadRateGateway` (corpo exato `{ hourly_rate, effective_from }`, chave, `409` refinados, cancelamento sem corpo nem chave) em `frontend/src/costing/infrastructure/httpOverheadRateGateway.test.ts`
- [x] T012 [P] Teste do DTO e do gateway de valorização — todas as linhas de contracts/valuation-gateway.md (parâmetros omitidos quando ausentes; `item_id` divergente → `unexpected`; `Money`/`UnitCost` validados; escritas com chave, corpo exato, `unit_code` só quando informado, `201` e `200` como sucesso, `409` com `code`) em `frontend/src/valuation/infrastructure/valuationDto.test.ts` e `frontend/src/valuation/infrastructure/httpValuationGateway.test.ts`
- [x] T013 [P] Teste dos slices vazios reagindo a `tenantContextReset` e `sessionEnded` em `frontend/src/costing/state/variantCostsSlice.test.ts`, `frontend/src/costing/state/overheadRatesSlice.test.ts` e `frontend/src/valuation/state/valuationsSlice.test.ts`
- [x] T014 Teste do store registrando os três slices e as deps `CostingDeps`/`ValuationDeps` com os gateways HTTP padrão em `frontend/src/store/store.test.tsx`

### Implementação

- [x] T015 [P] Implementar `frontend/src/shared/domain/decimalDisplay.ts` (T003) e `frontend/src/shared/domain/dateText.ts` (T004), sem `Number(`, `parseFloat`, `toFixed` ou `Intl.NumberFormat`
- [x] T016 [P] Implementar os tipos do domínio de custeio em `frontend/src/costing/domain/variantCost.ts` e `frontend/src/costing/domain/overheadRate.ts` conforme data-model.md: `CostEstimate.status`, `CostEstimate.referenceDate`, `CostEstimate.specificationVersionId`, `CostEstimate.specificationVersionNumber`, `CostEstimate.items`, `CostEstimate.operations`, `CostEstimate.overhead`, `CostEstimate.totals`, `CostEstimate.pendencies`, `ItemCostLine.kind`, `ItemCostLine.baseUnit`, `ItemCostLine.averageUnitCost`, `ItemCostLine.cost`, `OperationCostLine.machineId`, `OperationCostLine.laborRate`, `OperationCostLine.laborCost`, `OperationCostLine.machineRate`, `OperationCostLine.machineCost`, `AppliedRate.hourlyRate`, `AppliedRate.effectiveFrom`, `AppliedMachineRate.depreciationPerHour`, `AppliedMachineRate.energyPerHour`, `AppliedMachineRate.maintenancePerHour`, `OverheadLine.rate`, `OverheadLine.cost`, `ComponentTotals.total`, `Pendency.kind`, `Margin.amount`, `Margin.percent`, `Price.currency`, `VariantCost.variantStatus`, `VariantCost.currentStandardCost`, `VariantCost.price`, `StandardCostSummary.specificationVersionIsCurrent`, `StandardCostSummary.isCurrent`, `ProductCostSummary.variants`, `ProductCostSummary.truncated`, `VariantCostRow.estimateStatus`, `VariantCostRow.estimatedCost`, `VariantCostRow.standardCost`, `OverheadRate.status`, `OverheadRate.cancelledAt`, `EffectiveOverheadRate.rate`, `EffectiveOverheadRate.date`; e `frontend/src/costing/domain/costingError.ts` (`CostingError.kind`, `CostingError.code`) e `frontend/src/costing/domain/costingPermissions.ts` (T005)
- [x] T017 [P] Implementar os tipos do domínio de valorização em `frontend/src/valuation/domain/valuation.ts` conforme data-model.md: `ItemValuation.itemKind`, `ItemValuation.quantity`, `ItemValuation.unit`, `ItemValuation.hasCost`, `ItemValuation.stockValue`, `ItemValuation.averageUnitCost`, `ValuationEntry.entryType`, `ValuationEntry.source`, `ValuationEntry.movementReason`, `ValuationEntry.reason`, `ValuationEntry.valueDelta`, `ValuationEntry.unitCost`, `ValuationEntry.stockValueAfter`, `ValuationEntry.averageUnitCostAfter`, `ValuationList.totals`; e `frontend/src/valuation/domain/valuationError.ts` (`ValuationError.code`) e `frontend/src/valuation/domain/valuationPermissions.ts` (T006)
- [x] T018 [P] Implementar `frontend/src/costing/infrastructure/costingHttp.ts` (T007) e `frontend/src/valuation/infrastructure/valuationHttp.ts` (T008), reutilizando `COMMON_ERRORS`/`StatusMap`/`isRecord` do catálogo
- [x] T019 Implementar portas e fábricas de thunk: `frontend/src/costing/application/ports.ts` (`VariantCostGateway`, `OverheadRateGateway` com todos os métodos de contracts/costing-gateway.md; `CostingDeps` com `requestScope` e `newIdempotencyKey`), `frontend/src/costing/application/costingThunk.ts`, `frontend/src/valuation/application/ports.ts` (`ValuationGateway` com todos os métodos de contracts/valuation-gateway.md; `ValuationDeps`), `frontend/src/valuation/application/valuationThunk.ts` (padrão de `engineeringThunk`), e gateways falsos em `frontend/src/costing/application/testing/` e `frontend/src/valuation/application/testing/`
- [x] T020 Implementar `frontend/src/costing/infrastructure/costingDto.ts` (T009), `frontend/src/costing/infrastructure/httpVariantCostGateway.ts` (T010), `frontend/src/costing/infrastructure/httpOverheadRateGateway.ts` (T011), `frontend/src/valuation/infrastructure/valuationDto.ts` e `frontend/src/valuation/infrastructure/httpValuationGateway.ts` (T012), completos, usando os tipos gerados (`costing.ts`, `inventory.ts`)
- [x] T021 Implementar os slices vazios `frontend/src/costing/state/variantCostsSlice.ts`, `frontend/src/costing/state/overheadRatesSlice.ts` e `frontend/src/valuation/state/valuationsSlice.ts` (T013) e registrar slices, deps e gateways HTTP em `frontend/src/store/store.ts` (T014)
- [x] T022 Criar utilitários de render `frontend/src/costing/ui/testing/renderCosting.tsx` e `frontend/src/valuation/ui/testing/renderValuation.tsx` (store com gateways falsos, membership configurável, `twoStores`, padrão de `engineering/ui/testing/renderEngineering.tsx`)

**Checkpoint**: base pronta; testes da fase verdes.

---

## Phase 3: User Story 1 - Consultar o custo estimado de uma variante (Priority: P1) 🎯 MVP

**Goal**: coluna "Custo" na página do produto e página de custo da variante com composição,
pendências, totais, preço e margens (FR-001 a FR-006, FR-017, FR-021).

**Independent Test**: variante com estimativa completa, incompleta e sem ficha; conferir valores
exatos, pendências, "Indisponível" e margens; sem `costing.read`, sem link nem consulta.

### Tests for User Story 1 (MANDATORY - TDD) ⚠️

- [x] T023 [P] [US1] Teste de `pendencyLabel` (quatro tipos; nome do índice ou id abreviado) em `frontend/src/costing/domain/pendencyLabel.test.ts`
- [x] T024 [P] [US1] Teste de `marginUnavailableReason` (sem preço, incompleto, sem ficha, sem padrão, preço zero só no percentual) em `frontend/src/costing/domain/marginText.test.ts`
- [x] T025 [P] [US1] Teste do thunk `loadVariantCost` e do slice/selectors (`costs` por variante, descarte após troca, `requestId` obsoleto) em `frontend/src/costing/application/variantCostThunks.test.ts` e `frontend/src/costing/state/costingSelectors.test.ts`
- [x] T026 [P] [US1] Teste de `VariantTable` com `renderCost` (coluna "Custo" só quando passada; sem ela nada muda) em `frontend/src/catalog/ui/VariantTable.test.tsx` e de `VariantCostCell` em `frontend/src/costing/ui/VariantCostCell.test.tsx`
- [x] T027 [P] [US1] Teste da página do produto com e sem `costing.read` (link "Custo de {SKU}" na coluna "Custo", nenhuma consulta de custeio sem permissão; usar portas falsas de preço, estoque e categorias) em `frontend/src/catalog/ui/ProductDetailScreen.cost.test.tsx`
- [x] T028 [P] [US1] Teste de `VariantCostScreen` — estimativa completa (cabeçalho, "Ficha versão N · taxas de", tabelas, totais em 6 casas), incompleta (lista de pendências, "Indisponível" em linha, componente e total; demais componentes visíveis), sem ficha, operação sem máquina × máquina sem taxa, preparação informativa, preço e margens (negativa, indisponível com motivo), carregando, falha com "Tentar de novo", id inválido sem consulta, `404` (contracts/ui-costs.md › Custo da variante) em `frontend/src/costing/ui/VariantCostScreen.test.tsx`
- [x] T029 [P] [US1] Teste dos nomes na composição via índices de materiais/centros/máquinas e fallback para id abreviado sem `materials.read`/`resources.read` em `frontend/src/costing/ui/VariantCostScreen.references.test.tsx`

### Implementation for User Story 1

- [x] T030 [P] [US1] Implementar `frontend/src/costing/domain/pendencyLabel.ts` (T023; data-model.md `Pendency.kind`, `Pendency.materialId`, `Pendency.workCenterId`, `Pendency.machineId`) e `frontend/src/costing/domain/marginText.ts` (T024; data-model.md `Margin.amount`, `Margin.percent`, `VariantCost.price`)
- [x] T031 [US1] Implementar `loadVariantCost` em `frontend/src/costing/application/variantCostThunks.ts`, reducers em `frontend/src/costing/state/variantCostsSlice.ts` e selectors em `frontend/src/costing/state/costingSelectors.ts` (T025)
- [x] T032 [P] [US1] Implementar `frontend/src/costing/ui/costingMessages.ts`, `frontend/src/costing/ui/costingRoute.ts` (caminhos `.../custo`, `.../custo/padroes/{id}`, `/custos/*`) e `frontend/src/costing/ui/costingStyles.ts`
- [x] T033 [US1] Implementar `frontend/src/costing/ui/CostComposition.tsx` (data-model.md `ItemCostLine.kind` rotulado "Material direto"/"Embalagem"; `OperationCostLine.machineId` nulo → "Sem máquina" e `OperationCostLine.machineCost` nulo → "Indisponível"; `ComponentTotals.total` nulo → "Indisponível"), `frontend/src/costing/ui/PendencyList.tsx` e `frontend/src/costing/ui/MarginSummary.tsx`, usando `formatCost`/`formatMoney`/`formatPercent` e `data-label` em todas as células
- [x] T034 [US1] Implementar `frontend/src/costing/ui/VariantCostScreen.tsx` (T028, T029; data-model.md `CostEstimate.status`, `VariantCost.variantStatus`) com `useVariantContext`, `useLeaveAfterTenantSwitch` e `loadMaterialReferences`/`loadWorkCenterReferences`/`loadMachineReferences` (research R7)
- [x] T035 [US1] Implementar `renderCost` em `frontend/src/catalog/ui/VariantTable.tsx`, `frontend/src/costing/ui/VariantCostCell.tsx` e passá-lo em `frontend/src/catalog/ui/ProductVariantsSection.tsx` só com `canSeeVariantCost` (T026, T027)
- [x] T036 [US1] Criar a rota `frontend/src/app/(painel)/produtos/[produtoId]/variantes/[varianteId]/custo/page.tsx` (Client Component com `Suspense` se usar `useSearchParams`)

**Checkpoint**: US1 funcional e testável sozinha.

---

## Phase 4: User Story 2 - Fixar o custo padrão e consultar o histórico (Priority: P1)

**Goal**: padrão vigente, fixação com `Idempotency-Key`, histórico paginado e snapshot (FR-006 a
FR-009).

**Independent Test**: fixar com estimativa completa (um `POST` sem corpo), conferir histórico e
snapshot; incompleta → ação indisponível; cada `409` explicado.

### Tests for User Story 2 (MANDATORY - TDD) ⚠️

- [x] T037 [P] [US2] Teste de `costingIntent` (mesma chave com mesmo corpo, nova após mudança; corpo `""` na fixação) em `frontend/src/costing/domain/costingIntent.test.ts`
- [x] T038 [P] [US2] Teste dos thunks `loadStandardCostHistory`, `loadStandardCost` e `fixStandardCost` (sem repetição; recarrega custo e histórico após sucesso) e do slice (`standardHistory`, `standardCosts`) em `frontend/src/costing/application/variantCostThunks.test.ts`
- [x] T039 [P] [US2] Teste da fixação em `VariantCostScreen`: botão só com `costing.manage`; desabilitado com motivo em incompleta/sem ficha/arquivada; diálogo com total; um `POST` com duplo clique; "Custo padrão fixado."; cada `409` com mensagem e "Recarregar custo"; resultado incerto com "Tentar de novo" e a mesma chave, em `frontend/src/costing/ui/VariantCostScreen.standard.test.tsx`
- [x] T040 [P] [US2] Teste do padrão vigente (aviso de ficha não vigente; "Sem custo padrão.") e do histórico (paginação `?pagina=N`, "Vigente", vazio, link para snapshot) em `frontend/src/costing/ui/StandardCostHistory.test.tsx`
- [x] T041 [P] [US2] Teste de `StandardCostScreen` (composição congelada com taxas aplicadas e composição da máquina; "Vigente"/"Substituído"; outra variante ou `404` → "Este custo padrão não está disponível."; id inválido sem consulta; research R9) em `frontend/src/costing/ui/StandardCostScreen.test.tsx`

### Implementation for User Story 2

- [x] T042 [P] [US2] Implementar `frontend/src/costing/domain/costingIntent.ts` (T037; data-model.md `CostingIntent.key`, `CostingIntent.body`)
- [x] T043 [US2] Implementar thunks e reducers em `frontend/src/costing/application/variantCostThunks.ts` e `frontend/src/costing/state/variantCostsSlice.ts` (T038)
- [x] T044 [US2] Implementar `frontend/src/costing/ui/FixStandardCostDialog.tsx`, `frontend/src/costing/ui/StandardCostHistory.tsx` (data-model.md `StandardCostSummary.isCurrent`, `StandardCostSummary.specificationVersionIsCurrent`) e integrar em `frontend/src/costing/ui/VariantCostScreen.tsx` (T039, T040)
- [x] T045 [US2] Implementar `frontend/src/costing/ui/StandardCostScreen.tsx` (T041) e a rota `frontend/src/app/(painel)/produtos/[produtoId]/variantes/[varianteId]/custo/padroes/[padraoId]/page.tsx`

**Checkpoint**: US1 e US2 funcionam (jornada "conferir o custo estimado e fixar o custo padrão").

---

## Phase 5: User Story 3 - Resumo de custo do produto (Priority: P2)

**Goal**: seção "Custo do produto" na página do produto (FR-010).

**Independent Test**: produto com variantes completa, incompleta e sem ficha; faixas, contagens,
truncamento; sem `costing.read`, nada.

### Tests for User Story 3 (MANDATORY - TDD) ⚠️

- [x] T046 [P] [US3] Teste do thunk `loadProductCostSummary` e do slice (`productSummaries`) em `frontend/src/costing/application/variantCostThunks.test.ts`
- [x] T047 [P] [US3] Teste de `ProductCostSummarySection` (faixas ou "Indisponível", contagens, aviso de truncamento, linhas com situação, "Sem padrão", "Sem preço", margens "R$ X · Y %", link para custo, "(arquivada)", carregando e falha) em `frontend/src/costing/ui/ProductCostSummarySection.test.tsx`
- [x] T048 [P] [US3] Teste da página do produto montando a seção só com `costing.read` e sem consulta sem a permissão em `frontend/src/catalog/ui/ProductDetailScreen.cost.test.tsx`

### Implementation for User Story 3

- [x] T049 [US3] Implementar `loadProductCostSummary` e reducers em `frontend/src/costing/application/variantCostThunks.ts` e `frontend/src/costing/state/variantCostsSlice.ts` (T046)
- [x] T050 [US3] Implementar `frontend/src/costing/ui/ProductCostSummarySection.tsx` (T047; data-model.md `ProductCostSummary.variants`, `ProductCostSummary.truncated`, `VariantCostRow.estimateStatus`, `VariantCostRow.estimatedCost`, `VariantCostRow.standardCost`) e montá-la em `frontend/src/catalog/ui/ProductDetailScreen.tsx` só com `canSeeVariantCost` (T048)

---

## Phase 6: User Story 4 - Taxa de overhead por vigência (Priority: P2)

**Goal**: área "Custos" e página `/custos/overhead` (FR-011, FR-012, FR-018).

**Independent Test**: sem taxa → "Nenhuma taxa…"; incluir passada e futura; cancelar futura;
recusas de vigência.

### Tests for User Story 4 (MANDATORY - TDD) ⚠️

- [x] T051 [P] [US4] Teste de `overheadRateState`, `derivedEnd` e `canCancel` (research R10; "hoje" = `date` da taxa vigente) em `frontend/src/costing/domain/overheadRate.test.ts`
- [x] T052 [P] [US4] Teste de `validateOverheadRate` (research R4: 6 casas, máximo 999.999.999,999999, recusa sem arredondar, data entre 2000-01-01 e 9999-12-31) em `frontend/src/costing/domain/overheadRateDraft.test.ts`
- [x] T053 [P] [US4] Teste dos thunks e do slice `overheadRates` (vigente, histórico paginado, recarga após incluir/cancelar, sem repetição) em `frontend/src/costing/application/overheadRateThunks.test.ts`
- [x] T054 [P] [US4] Teste de `navigationAreas` com `anyOfPermissionSets` (área "Custos" com `costing.read`; com `inventory.costs.read` + `inventory.stock.read`; ausente só com `inventory.costs.read`; áreas existentes iguais; research R8) em `frontend/src/identity/domain/navigation.test.ts` e do ícone em `frontend/src/identity/ui/AdminShell.test.tsx`
- [x] T055 [P] [US4] Teste de `CostsHomeScreen` (cartões conforme permissões) em `frontend/src/costing/ui/CostsHomeScreen.test.tsx`
- [x] T056 [P] [US4] Teste de `OverheadScreen` (vigente ou nenhuma; nota sobre máquinas; histórico com estados, fim derivado, vazio, paginação; incluir com validação sem envio, um `POST` com chave, `409` mantendo dados, resultado incerto com mesma chave; cancelar com confirmação e `rate_already_effective`; leitura sem `costing.manage`; sem `costing.read` → acesso negado sem consulta) em `frontend/src/costing/ui/OverheadScreen.test.tsx`

### Implementation for User Story 4

- [x] T057 [P] [US4] Implementar funções de `frontend/src/costing/domain/overheadRate.ts` (T051; data-model.md `OverheadRate.status`, `OverheadRate.effectiveFrom`, `EffectiveOverheadRate.date`) e `frontend/src/costing/domain/overheadRateDraft.ts` (T052; data-model.md `OverheadRateDraft.hourlyRate`, `OverheadRateDraft.effectiveFrom`)
- [x] T058 [US4] Implementar `frontend/src/costing/application/overheadRateThunks.ts` e reducers de `frontend/src/costing/state/overheadRatesSlice.ts` (T053)
- [x] T059 [US4] Implementar `anyOfPermissionSets` e a área "Custos" em `frontend/src/identity/domain/navigation.ts` e o ícone em `frontend/src/identity/ui/AdminShell.tsx` (T054)
- [x] T060 [US4] Implementar `frontend/src/costing/ui/CostsHomeScreen.tsx` (T055), `frontend/src/costing/ui/OverheadScreen.tsx`, `frontend/src/costing/ui/OverheadRateDialog.tsx` e `frontend/src/costing/ui/CancelOverheadRateDialog.tsx` (T056)
- [x] T061 [US4] Criar as rotas `frontend/src/app/(painel)/custos/page.tsx` e `frontend/src/app/(painel)/custos/overhead/page.tsx`

---

## Phase 7: User Story 5 - Valorização de estoque por item e da loja (Priority: P2)

**Goal**: seção "Valorização" nas páginas de estoque e `/custos/estoque` (FR-013, FR-014).

**Independent Test**: material valorizado e variante sem custo; totais da loja; filtro; sem
`inventory.costs.read`, nada.

### Tests for User Story 5 (MANDATORY - TDD) ⚠️

- [x] T062 [P] [US5] Teste de `entryTypeLabel`, `canOpeningValue` e `canRevalue` em `frontend/src/valuation/domain/valuation.test.ts`
- [x] T063 [P] [US5] Teste dos thunks de leitura e do slice (`items`, `entries`, `tenant`, `materialList`; descarte após troca) em `frontend/src/valuation/application/valuationThunks.test.ts` e `frontend/src/valuation/state/valuationSelectors.test.ts`
- [x] T064 [P] [US5] Teste de `ItemValuationSection` (resumo com "Sem custo"; histórico com tipos, sinais, "—", vazio, paginação; carregando, falha) em `frontend/src/valuation/ui/ItemValuationSection.test.tsx`
- [x] T065 [P] [US5] Teste das páginas de estoque montando a seção abaixo do histórico só com `inventory.stock.read` + `inventory.costs.read`, sem consulta de valorização sem permissão, e recarga da valorização após "Movimento registrado." em `frontend/src/inventory/ui/VariantStockScreen.valuation.test.tsx` e `frontend/src/materialStock/ui/MaterialStockScreen.valuation.test.tsx`
- [x] T066 [P] [US5] Teste de `StockValuationScreen` (totais gerais de `GET /valuation?limit=1`; lista só de materiais com nome do índice; filtro `?custo=`; vazio; paginação; nota sobre variantes; sem permissão → acesso negado sem consulta; research R13) em `frontend/src/valuation/ui/StockValuationScreen.test.tsx`

### Implementation for User Story 5

- [x] T067 [P] [US5] Implementar funções de `frontend/src/valuation/domain/valuation.ts` (T062; data-model.md `ValuationEntry.entryType`, `ValuationEntry.source`, `ValuationEntry.movementReason`, `ItemValuation.hasCost`, `ItemValuation.quantity`)
- [x] T068 [US5] Implementar thunks de leitura em `frontend/src/valuation/application/valuationThunks.ts`, reducers e `frontend/src/valuation/state/valuationSelectors.ts` (T063)
- [x] T069 [US5] Implementar `frontend/src/valuation/ui/valuationMessages.ts`, `frontend/src/valuation/ui/ValuationEntriesTable.tsx` (data-model.md `ValuationEntry.valueDelta`, `ValuationEntry.unitCost`, `ValuationEntry.stockValueAfter`, `ValuationEntry.averageUnitCostAfter` nulos → "—") e `frontend/src/valuation/ui/ItemValuationSection.tsx` (T064; data-model.md `ItemValuation.stockValue`, `ItemValuation.averageUnitCost` nulos → "Sem custo"/"—")
- [x] T070 [US5] Montar a seção em `frontend/src/inventory/ui/VariantStockScreen.tsx` e `frontend/src/materialStock/ui/MaterialStockScreen.tsx` (T065)
- [x] T071 [US5] Implementar `frontend/src/valuation/ui/StockValuationScreen.tsx` (T066; data-model.md `ValuationList.totals`) e a rota `frontend/src/app/(painel)/custos/estoque/page.tsx`

---

## Phase 8: User Story 7 - Perfis, sessão, troca de loja, contrato e documentação (Priority: P2)

**Goal**: matriz de papéis, troca de loja e sessão (FR-019, FR-020, FR-023).

**Independent Test**: cada papel nas telas da etapa; troca de loja com consultas lentas.

### Tests for User Story 7 (MANDATORY - TDD) ⚠️

- [x] T072 [P] [US7] Teste de papéis (owner, production_manager, auditor, inventory_manager, catalog_manager, materials_manager, procurement_manager): o que aparece e quais requisições são feitas em produto, custo da variante, área "Custos", overhead, estoque valorizado e seções de valorização, em `frontend/src/costing/ui/rolePermissions.test.tsx` e `frontend/src/valuation/ui/rolePermissions.test.tsx`
- [x] T073 [P] [US7] Teste de troca de loja com consulta lenta (`twoStores`): páginas de custo e snapshot voltam a `/produtos`; páginas da área "Custos" e seção de valorização sem dados da loja anterior, em `frontend/src/costing/ui/VariantCostScreen.tenantSwitch.test.tsx`, `frontend/src/costing/ui/OverheadScreen.tenantSwitch.test.tsx` e `frontend/src/valuation/ui/ItemValuationSection.tenantSwitch.test.tsx`
- [x] T074 [P] [US7] Teste de sessão encerrada (slices limpos; `401` em `GET` repetido só após renovação; mutação não repetida) em `frontend/src/costing/ui/VariantCostScreen.session.test.tsx`

### Implementation for User Story 7

- [x] T075 [US7] Ajustar o que os testes T072–T074 apontarem nos módulos de `frontend/src/costing/` e `frontend/src/valuation/` (sem enfraquecer testes); se nada falhar, registrar que os testes já passaram por construção das fases anteriores

---

## Phase 9: User Story 6 - Valorização inicial e reavaliação (Priority: P3)

**Goal**: ações "Valorizar saldo" e "Reavaliar" (FR-015, FR-016, FR-018).

**Independent Test**: valorizar item sem custo (material em outra unidade), reavaliar item
valorizado, recusas e nova tentativa após resultado incerto.

### Tests for User Story 6 (MANDATORY - TDD) ⚠️

- [x] T076 [P] [US6] Teste de `validateOpeningValuation` e `validateRevaluation` (`unit_code` omitido na unidade-base; valor igual ao atual recusado; motivo com `trim` e limite 500) em `frontend/src/valuation/domain/valuationDraft.test.ts`
- [x] T077 [P] [US6] Teste de `valuationIntent` (mesma chave com mesmos dados; nova após mudança) em `frontend/src/valuation/domain/valuationIntent.test.ts`
- [x] T078 [P] [US6] Teste dos thunks de escrita (sem repetição; recarga de valorização e histórico) em `frontend/src/valuation/application/valuationThunks.test.ts`
- [x] T079 [P] [US6] Teste de `OpeningValuationDialog` (unidades habilitadas do material, validação sem envio, um `POST`, "Saldo valorizado.", `409`/`422` mantendo dados, resultado incerto com mesma chave, duplo clique) em `frontend/src/valuation/ui/OpeningValuationDialog.test.tsx`
- [x] T080 [P] [US6] Teste de `RevaluationDialog` (valor atual, valor igual recusado, motivo obrigatório e 500, um `POST`, mensagem de diferença com `value_delta`, `409`, incerto) em `frontend/src/valuation/ui/RevaluationDialog.test.tsx`
- [x] T081 [P] [US6] Teste das ações na seção (oferecidas só com `canWriteValuation` e conforme `canOpeningValue`/`canRevalue`; material inativo aceito; auditor sem ações) em `frontend/src/valuation/ui/ItemValuationSection.actions.test.tsx`

### Implementation for User Story 6

- [x] T082 [P] [US6] Implementar `frontend/src/valuation/domain/valuationDraft.ts` (T076; data-model.md `OpeningValuationDraft.unitCost`, `OpeningValuationDraft.unitCode`, `RevaluationDraft.stockValue`, `RevaluationDraft.reason`) e `frontend/src/valuation/domain/valuationIntent.ts` (T077)
- [x] T083 [US6] Implementar thunks de escrita em `frontend/src/valuation/application/valuationThunks.ts` (T078)
- [x] T084 [US6] Implementar `frontend/src/valuation/ui/OpeningValuationDialog.tsx`, `frontend/src/valuation/ui/RevaluationDialog.tsx` e integrar em `frontend/src/valuation/ui/ItemValuationSection.tsx` (T079–T081), usando `loadMaterialUnits` para as unidades do material

---

## Phase 10: Polish & Cross-Cutting Concerns

- [x] T085 Varredura em `frontend/src/costing`, `frontend/src/valuation` e `frontend/src/shared/domain/decimalDisplay.ts` (fora de testes): nenhuma ocorrência de `console.`, `Number(`, `parseFloat`, `parseInt`, `toFixed` ou `Intl.NumberFormat`; nenhuma referência a `/production-orders` ou `/reports` (FR-023)
- [x] T086 Revisão de 320 px por inspeção: tabelas com `data-label` e classes de tabela compartilhadas; diálogos no tamanho dos de materiais (FR-020)
- [x] T087 [P] Atualizar `docs/frontend_admin_plano.md`: "Evidências da etapa 12" (spec, rotas, permissões, decisões, gates) e lacuna da lista de valorização (variantes sem identificação) em "Pontos a resolver"; etapa 12 **não** marcada como concluída antes do aceite do lojista (FR-022)
- [x] T088 Rodar os gates de `frontend/AGENTS.md` (incluindo `costing.ts` no `git ls-files`) e registrar os resultados reais; `npm run build` lista as cinco rotas novas (SC-007)
- [x] T089 Executar o roteiro de [quickstart.md](quickstart.md) se o backend local estiver disponível; senão registrar o bloqueio no relatório

---

## Dependencies & Execution Order

### Phase Dependencies

- Setup (Fase 1) → Foundational (Fase 2: inclui DTOs e gateways HTTP completos, para que o store
  receba gateways inteiros desde o início) → histórias → Polish.
- US1 → US2 (a fixação fica na página de custo) → US3 (usa `VariantCostCell`/rotas de US1).
- US4 independente de US1–US3 após a Fase 2 (cria a área "Custos").
- US5 depende de US4 só para a rota `/custos` (a página inicial da área); a seção de valorização é
  independente.
- US7 depende de US1–US5; US6 depende de US5.

### Within Each User Story

- Testes primeiro e falhando; domínio → infraestrutura → thunks/slices → UI → rota.

### Parallel Opportunities

- Tarefas [P] de teste de cada fase em paralelo; US4 em paralelo com US1–US3 após a Fase 2.

## Parallel Example: User Story 1

```bash
Task: "T023 pendencyLabel.test.ts"
Task: "T024 marginText.test.ts"
Task: "T026 VariantTable.test.tsx / VariantCostCell.test.tsx"
Task: "T028 VariantCostScreen.test.tsx"
```

## Implementation Strategy

1. Fases 1 e 2.
2. US1 → validar (MVP: conferir custo estimado).
3. US2 → validar (fixar padrão; jornada do gate).
4. US3, US4, US5, US7, US6 em sequência, validando cada uma.
5. Polish e gates.

## Notes

- Sem commit nem push sem pedido do usuário; não remover nem enfraquecer testes.
- Registrar decisões autônomas em `decisoes-autonomas.md`.
