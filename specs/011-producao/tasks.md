---
description: "Lista de tarefas da Etapa 13 — Produção"
---

# Tasks: Produção — ordens, execução e entregas

**Input**: Design documents from `specs/011-producao/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/production-gateway.md](contracts/production-gateway.md),
[contracts/ui-production.md](contracts/ui-production.md), [quickstart.md](quickstart.md)

**Tests**: obrigatórios (constituição, Princípios VI e VIII — TDD). Em cada tarefa de teste,
escreva o teste, rode e confirme que **falha** antes da tarefa de implementação correspondente.
Comandos a partir de `frontend/`: `npx vitest run <arquivo>` para o teste focado.

**Organization**: tarefas agrupadas por história (US1–US6 de spec.md), na ordem de prioridade
(US1–US5 P1; US6 P2). Caminhos relativos à raiz do repositório. Antes de escrever código Next
(rotas), ler `frontend/node_modules/next/dist/docs/` (App Router, `params` assíncrono,
`useParams`, `useSearchParams` com `Suspense`) e seguir as páginas existentes em
`frontend/src/app/(painel)/`; antes de slices, os guias em
`frontend/node_modules/@reduxjs/toolkit/skills/` citados em `frontend/AGENTS.md`. Seguir os
padrões de `frontend/src/costing/`, `frontend/src/valuation/` e `frontend/src/engineering/`
(thunk com `settle`, gateway que nunca lança, `twoStores`, `useLeaveAfterTenantSwitch`).
Conferir os nomes exatos exportados pelos módulos reutilizados antes de importá-los.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: história de spec.md (US1…US6)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: tipos gerados do contrato de produção e verificação na CI (research R2, FR-029).

- [X] T001 Acrescentar `&& openapi-typescript ../docs/openapi-admin-production.yaml -o src/api/generated/production.ts` ao script `api:generate` em `frontend/package.json`, rodar `npm run api:generate` em `frontend/` e conferir que só `frontend/src/api/generated/production.ts` é criado (os sete tipos existentes sem diferença); marcar o arquivo com `git add -N` (sem commit)
- [X] T002 [P] Incluir `src/api/generated/production.ts` no passo `git ls-files --error-unmatch` de `.github/workflows/frontend.yml` e no bloco de comandos de validação de `frontend/AGENTS.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: tipos, regras puras, erros, gateway, thunks base, slices, store e utilitários de UI
usados por todas as histórias.

**⚠️ CRITICAL**: nenhuma história começa antes desta fase.

### Testes (escrever primeiro, confirmar falha)

- [X] T003 [P] Teste de `orderActions`, `operationActions` e `canQueryAvailability` como tabela (8 estados da ordem × ações; 4 estados de operação × estado da ordem; cancelada sem disponibilidade) conforme research R13 e data-model.md "Transições", em `frontend/src/production/domain/orderActions.test.ts`
- [X] T004 [P] Teste de `productionIntent` (mesma chave com pedido igual; chave nova com qualquer campo diferente, booleano trocado, opcional presente × ausente) conforme data-model.md "Intenção", em `frontend/src/production/domain/productionIntent.test.ts`
- [X] T005 [P] Teste de `productionFormat` (rótulos de data-model.md `OrderStatus`, `OperationStatus`, `MaterialKind`, `ReservationStatus`, `RecordKind`; quantidades/minutos com `formatDecimalText` sem arredondar; disponível negativo; "Sem prazo" para `OrderSummary.dueDate` nulo) em `frontend/src/production/domain/productionFormat.test.ts`
- [X] T006 [P] Teste de `productionPermissions` (`canReadProduction`, `canManageProduction` exige as duas permissões; `canReadEmployees` reutilizado) conforme research R12, em `frontend/src/production/domain/productionPermissions.test.ts`
- [X] T007 [P] Teste de `productionError`/`productionHttp`: mapa comum de status (`401`, `403`, `404`, `422`, `429` com `Retry-After`, `503`, rede, formato inválido → `unexpected`) e filtro de códigos `409` por operação (código não documentado → `conflict` sem código) conforme contracts/production-gateway.md, em `frontend/src/production/infrastructure/productionHttp.test.ts`
- [X] T008 [P] Teste de `productionDto`: mapeamento de `ProductionOrderSummary` e `ProductionOrder` para data-model.md `OrderSummary` e `Order` (incluindo `Order.hasStandardCost` derivado de `standard_cost_id`, `Order.pauses`, `Order.cancelled`, `Order.operations`, `Order.reservations`), descarte de todos os `*_user_id`, DTO incompleto → `unexpected`, em `frontend/src/production/infrastructure/productionDto.test.ts`

### Implementação

- [X] T009 [P] Tipos de domínio de data-model.md (`OrderSummary`, `Order`, `PlannedMaterial`, `OrderOperation`, `Reservation`, `OrderAvailability`, enumerações) em `frontend/src/production/domain/productionOrder.ts` e (`MaterialConsumption`, `MaterialLoss`, `LaborEntry`, `MachineEntry`, `ScrapEntry`, `ProductionOutput`, `MaterialUsageLine`, `RecordKind` e caminho por tipo) em `frontend/src/production/domain/productionRecord.ts`
- [X] T010 [P] Implementar `frontend/src/production/domain/orderActions.ts` (T003)
- [X] T011 [P] Implementar `frontend/src/production/domain/productionIntent.ts` (T004)
- [X] T012 [P] Implementar `frontend/src/production/domain/productionFormat.ts` (T005)
- [X] T013 [P] Implementar `frontend/src/production/domain/productionPermissions.ts` (T006)
- [X] T014 Implementar `frontend/src/production/domain/productionError.ts` e `frontend/src/production/infrastructure/productionHttp.ts` (T007), no padrão de `frontend/src/costing/infrastructure/costingHttp.ts`
- [X] T015 Implementar `frontend/src/production/infrastructure/productionDto.ts` (T008), mapeando data-model.md `OrderSummary.status`, `OrderSummary.dueDate` (anulável), `OrderSummary.quantity` (inteiro), `Order.note` (anulável), `Order.revision`, `Order.hasStandardCost`, `Order.pauses`, `Order.cancelled`, `Order.goodQuantity`, `Order.scrapQuantity`, `PlannedMaterial.kind`, `OrderOperation.status`, `OrderOperation.machineId` (anulável), `Reservation.status`, `OrderAvailability.releasable` e `OrderAvailability.materials` (com `availableForOrder` possivelmente negativo); e também os DTOs de apontamentos, entregas, uso e disponibilidade para data-model.md `MaterialConsumption`, `MaterialLoss`, `LaborEntry`, `MachineEntry`, `ScrapEntry`, `ProductionOutput.reversal`, `MaterialUsageLine` e `OrderAvailability.materials` (cada `reversal` de data-model.md "Records — base comum")
- [X] T016 Definir a porta `ProductionGateway` e `ProductionDeps` (`productionGateway`, `requestScope`, `newIdempotencyKey`, `clock`, `employeeGateway`) com todos os métodos de contracts/production-gateway.md em `frontend/src/production/application/ports.ts`, e o gateway falso configurável (respostas por método, registro de chamadas com cabeçalhos e corpos) em `frontend/src/production/application/testing/fakeProductionGateway.ts` com fixtures em `frontend/src/production/application/testing/productionFixtures.ts`
- [X] T017 Fábrica `productionThunks<Deps>()` sobre `catalogThunkCreator`/`settle` em `frontend/src/production/application/productionThunk.ts` e store de teste (`makeStore` com deps falsas) em `frontend/src/production/application/testing/productionStore.ts`
- [X] T018 Teste do esqueleto dos slices: estado inicial; reset em `tenantContextReset` e `sessionEnded`; `requestId` obsoleto e resposta descartada ignorados (com thunks de leitura stub) em `frontend/src/production/state/productionOrdersSlice.test.ts` e `frontend/src/production/state/productionRecordsSlice.test.ts`
- [X] T019 Implementar `productionOrdersSlice` e `productionRecordsSlice` com a forma de data-model.md "Estado (Redux)" e `Loadable`, e selectors base (permissões, ordem por id, lista geral, lista por variante, `writing`) em `frontend/src/production/state/productionOrdersSlice.ts`, `frontend/src/production/state/productionRecordsSlice.ts` e `frontend/src/production/state/productionSelectors.ts` (T018)
- [X] T020 Teste e registro no store: `productionOrders`, `productionRecords` e `ProductionDeps` com `createHttpProductionGateway` padrão em `frontend/src/store/store.ts` (teste em `frontend/src/store/store.test.ts` conferindo as chaves do estado)
- [X] T021 [P] Utilitários de UI: `frontend/src/production/ui/productionRoute.ts` (caminhos de data-model/R3: `/producao`, `/producao/{id}`, subpáginas, ordens da variante; preservação de `?produto&variante`; teste em `productionRoute.test.ts`), `frontend/src/production/ui/productionMessages.ts` (tabela de mensagens de contracts/ui-production.md por código; teste cobrindo todos os códigos — SC-003), `frontend/src/production/ui/productionStyles.ts`, e `frontend/src/production/ui/testing/renderProduction.tsx` e `frontend/src/production/ui/testing/twoStores.tsx`

**Checkpoint**: fundação pronta; `npx vitest run src/production` verde.

---

## Phase 3: User Story 1 - Criar, editar e planejar uma ordem (Priority: P1) 🎯 MVP

**Goal**: lista geral, lista por variante, criação pela variante, edição, atualização da ficha e
planejamento com snapshot (FR-001, FR-001a, FR-002 a FR-005).

**Independent Test**: criar uma ordem pela variante, editar a quantidade, planejar e conferir
materiais e operações; planejar com ficha desatualizada e ver `specification_not_current`.

### Testes (escrever primeiro, confirmar falha)

- [X] T022 [P] [US1] Teste de `orderDraft`: data-model.md `CreateOrderRequest.quantity` (texto vazio, `0`, `1000001`, decimal, letras), `CreateOrderRequest.dueDate` (data inválida; vazio → `null`), `CreateOrderRequest.note` (`trim`, 1.001 caracteres, vazia → `null`), as mesmas regras para data-model.md `UpdateOrderRequest.quantity`, `UpdateOrderRequest.dueDate` e `UpdateOrderRequest.note`, `UpdateOrderRequest.revision` e data-model.md `RevisionRequest.revision` vindos da ordem lida, e filtro de prazo invertido, em `frontend/src/production/domain/orderDraft.test.ts`
- [X] T023 [P] [US1] Teste do gateway (linhas `listOrders`, `getOrder`, `createOrder`, `updateOrder`, `refreshSpecification`, `planOrder` de contracts/production-gateway.md): caminhos, parâmetros ausentes omitidos, `limit`/`offset`, corpo exato (opcionais omitidos na criação; nulos explícitos no `PUT`), `Idempotency-Key` só na criação, `409`s documentados, em `frontend/src/production/infrastructure/httpProductionGateway.test.ts`
- [X] T024 [P] [US1] Teste de thunks e slice para US1: `loadOrders` (geral e por variante, `hasNext` com página de 25), `loadOrder`, `createOrder` (sem repetição; devolve id), `updateOrder`/`refreshSpecification`/`planOrder` com `writing` por ordem e recarga da ordem após sucesso, `stale_revision` recarregando a ordem, em `frontend/src/production/application/orderThunks.test.ts`
- [X] T025 [P] [US1] Teste de UI da lista geral `/producao` (contracts/ui-production.md): carregando, erro com "Tentar de novo", vazio, filtros por estado e prazo na URL, prazo invertido sem consulta, paginação, sem SKU, link "Ordem {n}", ajuda para criar pela variante, em `frontend/src/production/ui/OrdersScreen.test.tsx`
- [X] T026 [P] [US1] Teste de UI das ordens da variante: título "Produção de {SKU}", consulta com `variant_id`, links com `?produto&variante`, "Nova ordem" só com `production.manage`, oculto com variante arquivada; diálogo com validação, cada `409` (`archived_variant`, `no_current_specification`, `idempotency_key_reused`) mantendo dados, duplo clique gerando um único POST, falha de rede → "Tentar de novo" com a mesma chave, sucesso navegando à ordem, em `frontend/src/production/ui/VariantOrdersScreen.test.tsx`
- [X] T027 [P] [US1] Teste de UI do resumo em rascunho/planejada: cabeçalho, navegação de subpáginas com `aria-current`, SKU com `?produto&variante` coerentes e "Variante sem identificação" sem eles ou com variante divergente (sem consulta ao catálogo), dados e instantes sem ids de usuário; "Editar" com `stale_revision`; "Atualizar ficha"; "Planejar" com `specification_not_current` e orientação; materiais (data-model.md `PlannedMaterial`) e operações (`OrderOperation`) com nomes pelos índices ou rótulos neutros; `404` → "Ordem não encontrada", em `frontend/src/production/ui/OrderScreen.test.tsx`

### Implementação

- [X] T028 [US1] Implementar `frontend/src/production/domain/orderDraft.ts` (T022) validando e normalizando data-model.md `CreateOrderRequest.variantId`, `CreateOrderRequest.quantity`, `CreateOrderRequest.dueDate`, `CreateOrderRequest.note`, `UpdateOrderRequest.revision`, `UpdateOrderRequest.quantity`, `UpdateOrderRequest.dueDate`, `UpdateOrderRequest.note` e `RevisionRequest.revision`, e o filtro de prazo da lista
- [X] T029 [US1] Implementar em `frontend/src/production/infrastructure/httpProductionGateway.ts` os métodos de T023 (com `createHttpProductionGateway(http)` no padrão de `httpVariantCostGateway`)
- [X] T030 [US1] Implementar thunks de US1 em `frontend/src/production/application/orderThunks.ts` e os casos correspondentes nos slices/selectors (T024)
- [X] T031 [US1] Implementar `frontend/src/production/ui/OrderTable.tsx` e `frontend/src/production/ui/OrdersScreen.tsx` (T025)
- [X] T032 [US1] Implementar `frontend/src/production/ui/OrderDialog.tsx` (criar/editar com intenção por `nextProductionIntent`) e `frontend/src/production/ui/useProductionWrite.ts` (envio único, `writing`, resultado incerto com "Recarregar ordem"/"Tentar de novo", R5)
- [X] T033 [US1] Implementar `frontend/src/production/ui/VariantOrdersScreen.tsx` com `useVariantContext` e `useLeaveAfterTenantSwitch` (T026)
- [X] T034 [US1] Implementar `frontend/src/production/ui/useOrderContext.ts` (ordem, variante por parâmetros — R4 — e índices de nomes conforme permissões — R11), `frontend/src/production/ui/OrderHeader.tsx`, `frontend/src/production/ui/OrderActions.tsx` (ações de rascunho), `frontend/src/production/ui/PlannedMaterialsTable.tsx`, `frontend/src/production/ui/OperationsTable.tsx` (só leitura nesta fase) e `frontend/src/production/ui/OrderScreen.tsx` (T027)
- [X] T035 [US1] Rotas `frontend/src/app/(painel)/producao/page.tsx`, `frontend/src/app/(painel)/producao/[ordemId]/page.tsx` e `frontend/src/app/(painel)/produtos/[produtoId]/variantes/[varianteId]/producao/page.tsx` (seguir páginas existentes e a doc do Next instalada)
- [X] T036 [US1] Teste e implementação da coluna "Produção" (`renderProduction` opcional) em `frontend/src/catalog/ui/VariantTable.tsx` e `frontend/src/catalog/ui/ProductVariantsSection.tsx` com `frontend/src/production/ui/VariantProductionCell.tsx` (link "Produção de {SKU}", só com `production.read`; testes em `VariantTable.test.tsx` e `ProductVariantsSection.test.tsx`, sem keys duplicadas)
- [X] T037 [US1] Teste e implementação da área "Produção" (`/producao`, `production.read`) em `frontend/src/identity/domain/navigation.ts` (teste em `navigation.test.ts`) e ícone `Factory` em `frontend/src/identity/ui/AdminShell.tsx` (teste em `AdminShell.test.tsx`)

**Checkpoint**: US1 funcional e testável sozinha.

---

## Phase 4: User Story 2 - Disponibilidade, liberação e cancelamento (Priority: P1)

**Goal**: FR-006 a FR-008.

**Independent Test**: planejar com material insuficiente, ver a falta, tentar liberar; liberar
após entrada; cancelar e ver as reservas liberadas.

### Testes

- [X] T038 [P] [US2] Teste de `reasonDraft` para data-model.md `ReasonRequest.reason` (vazio, só espaços, 501 caracteres, `trim`) em `frontend/src/production/domain/reasonDraft.test.ts`
- [X] T039 [P] [US2] Teste do gateway: `getAvailability` (`not_planned`), `releaseOrder` (cinco `409`s), `cancelOrder` (corpo `reason`, `invalid_transition`), sem `Idempotency-Key`, em `frontend/src/production/infrastructure/httpProductionGateway.test.ts`
- [X] T040 [P] [US2] Teste de thunks/slice: `loadAvailability` (só quando `canQueryAvailability`), `releaseOrder` e `cancelOrder` com `writing`, recarga de ordem e disponibilidade, `insufficient_availability` recarregando a disponibilidade, em `frontend/src/production/application/orderThunks.test.ts`
- [X] T041 [P] [US2] Teste de UI: seção "Disponibilidade de materiais" (data-model.md `OrderAvailability.releasable` e `OrderAvailability.materials`; falta destacada; negativo sem erro; ausente em rascunho e cancelada); "Liberar" com confirmação e cada `409`; reservas (data-model.md `Reservation`); "Cancelar ordem" com motivo em rascunho/planejada/liberada e ausente nos demais estados, em `frontend/src/production/ui/OrderScreen.release.test.tsx`

### Implementação

- [X] T042 [US2] Implementar `frontend/src/production/domain/reasonDraft.ts` (T038) com a validação de data-model.md `ReasonRequest.reason` (cancelar, pausar, estornar)
- [X] T043 [US2] Implementar os métodos de T039 em `frontend/src/production/infrastructure/httpProductionGateway.ts`
- [X] T044 [US2] Implementar thunks e casos de slice de T040 em `frontend/src/production/application/orderThunks.ts` e `frontend/src/production/state/productionOrdersSlice.ts`
- [X] T045 [US2] Implementar `frontend/src/production/ui/AvailabilitySection.tsx`, `frontend/src/production/ui/ReservationsTable.tsx`, `frontend/src/production/ui/ReasonDialog.tsx` e as ações "Liberar"/"Cancelar ordem" em `frontend/src/production/ui/OrderActions.tsx` (T041)

**Checkpoint**: US1 + US2 funcionais.

---

## Phase 5: User Story 3 - Executar a ordem e as operações (Priority: P1)

**Goal**: FR-009, FR-010.

**Independent Test**: iniciar, pausar e retomar a ordem; iniciar e concluir operações; ação de
operação com a ordem pausada mostra `order_not_in_progress`.

### Testes

- [X] T046 [P] [US3] Teste do gateway: `startOrder`, `pauseOrder` (corpo `reason`), `resumeOrder`, `operationTransition` (4 ações; `order_not_in_progress`, `invalid_transition`) em `frontend/src/production/infrastructure/httpProductionGateway.test.ts`
- [X] T047 [P] [US3] Teste de thunks: transições de ordem e operação com `writing`, sem repetição, recarga da ordem após sucesso e após `409`, em `frontend/src/production/application/orderThunks.test.ts`
- [X] T048 [P] [US3] Teste de UI: "Iniciar produção", "Pausar" (motivo obrigatório), "Retomar", pausas listadas (data-model.md `Order.pauses`), ações por operação conforme `operationActions`, `order_not_in_progress` e `invalid_transition` com recarga, botões desabilitados durante o envio, em `frontend/src/production/ui/OrderScreen.execution.test.tsx`

### Implementação

- [X] T049 [US3] Implementar os métodos de T046 em `frontend/src/production/infrastructure/httpProductionGateway.ts`
- [X] T050 [US3] Implementar thunks de T047 em `frontend/src/production/application/orderThunks.ts`
- [X] T051 [US3] Ações de execução em `frontend/src/production/ui/OrderActions.tsx`, pausas em `frontend/src/production/ui/OrderScreen.tsx` e ações de operação em `frontend/src/production/ui/OperationsTable.tsx` (T048)

---

## Phase 6: User Story 4 - Apontamentos e estornos (Priority: P1)

**Goal**: FR-011 a FR-017, FR-016a.

**Independent Test**: registrar cada tipo de apontamento, consumo acima do planejado sem e com
motivo, estornar e tentar estornar de novo, conferir o uso de materiais.

### Testes

- [X] T052 [P] [US4] Teste de `recordDrafts`: data-model.md `ConsumptionRequest.quantity` e `LossRequest.quantity` (vazio, zero, negativo, 7 casas, vírgula → ponto, ponto ambíguo), `ConsumptionRequest.unitCode` (fora da lista), `ConsumptionRequest.reason` (vazio → omitido; 501), `LossRequest.reason` (obrigatório), `LaborRequest.hours`/`MachineRequest.hours` (decimal), `LaborRequest.workDate` (futura em UTC recusada), `LaborRequest.operationId` (operação pendente recusada), `MachineRequest.machineId` (fora do centro da operação), `ScrapRequest.quantity` (inteiro 1..1.000.000), `ScrapRequest.reason`, `ScrapRequest.operationId` opcional, em `frontend/src/production/domain/recordDrafts.test.ts`
- [X] T053 [P] [US4] Teste de `workDate` (padrão = hoje em `STORE_TIME_ZONE`; máximo = hoje UTC; virada do dia entre fusos) em `frontend/src/production/domain/workDate.test.ts`
- [X] T054 [P] [US4] Teste do gateway: `listRecords` (5 caminhos, `limit=50`), `createRecord` (corpo exato por tipo, opcionais omitidos, `Idempotency-Key`, `409`s por tipo), `reverseRecord` (corpo `reason`, chave, `409`s), `getMaterialUsage`, em `frontend/src/production/infrastructure/httpProductionGateway.test.ts`
- [X] T055 [P] [US4] Teste de `loadEmployeeReferences` (só com `resources.employees.read`; páginas via `loadIndexPages`; resultado devolvido sem gravar no store) em `frontend/src/production/application/employeeReferences.test.ts`
- [X] T056 [P] [US4] Teste de thunks/slice: `loadRecords` por `${orderId}:${kind}` com `hasNext`, `recordEntry`/`reverseEntry` sem repetição e recarga de lista + ordem (+ uso para consumo/perda), `loadMaterialUsage`, em `frontend/src/production/application/recordThunks.test.ts` e `frontend/src/production/state/productionRecordsSlice.test.ts`
- [X] T057 [P] [US4] Teste de UI de `/producao/{id}/apontamentos`: cinco seções com listas (colunas de contracts/ui-production.md; data-model.md `MaterialConsumption.overPlannedQuantity`, `LaborEntry.hasRate` como "Sem taxa vigente", reversal "Estornado em …"); "Registrar …" só com ordem em produção e `production.manage`; opções (materiais da ficha primeiro, unidades base + conversões, operações iniciadas para tempo, máquinas do centro); `reason_required` no campo "Motivo"; `insufficient_availability`, `operation_not_started`, `machine_not_in_work_center`; estorno com confirmação e `already_reversed`; falha de rede → "Tentar de novo" com a mesma chave e um único registro; sem `resources.employees.read` sem formulário de mão de obra, "Colaborador oculto" e nenhuma consulta de colaboradores, em `frontend/src/production/ui/RecordsScreen.test.tsx`
- [X] T058 [P] [US4] Teste de UI de `/producao/{id}/materiais` (data-model.md `MaterialUsageLine`, linha fora da ficha, vazio, erro) em `frontend/src/production/ui/MaterialUsageScreen.test.tsx`

### Implementação

- [X] T059 [P] [US4] Implementar `frontend/src/production/domain/recordDrafts.ts` (T052) validando e normalizando data-model.md `ConsumptionRequest.materialId`, `ConsumptionRequest.quantity`, `ConsumptionRequest.unitCode`, `ConsumptionRequest.reason`, `ConsumptionRequest.isRework`, `LossRequest.materialId`, `LossRequest.quantity`, `LossRequest.unitCode`, `LossRequest.reason`, `LaborRequest.operationId`, `LaborRequest.employeeId`, `LaborRequest.hours`, `LaborRequest.workDate`, `LaborRequest.isRework`, `MachineRequest.operationId`, `MachineRequest.machineId`, `MachineRequest.hours`, `MachineRequest.workDate`, `MachineRequest.isRework`, `ScrapRequest.quantity`, `ScrapRequest.reason` e `ScrapRequest.operationId` (opcionais vazios omitidos); e `frontend/src/production/domain/workDate.ts` (T053) para o padrão e o máximo de data-model.md `LaborRequest.workDate`/`MachineRequest.workDate`
- [X] T060 [US4] Implementar os métodos de T054 em `frontend/src/production/infrastructure/httpProductionGateway.ts`
- [X] T061 [US4] Implementar `frontend/src/production/application/employeeReferences.ts` (T055)
- [X] T062 [US4] Implementar `frontend/src/production/application/recordThunks.ts` e os casos de slice/selectors (T056)
- [X] T063 [US4] Implementar `frontend/src/production/ui/RecordSection.tsx`, `frontend/src/production/ui/ConsumptionDialog.tsx`, `frontend/src/production/ui/LossDialog.tsx`, `frontend/src/production/ui/LaborDialog.tsx`, `frontend/src/production/ui/MachineDialog.tsx`, `frontend/src/production/ui/ScrapDialog.tsx` e `frontend/src/production/ui/RecordsScreen.tsx` (T057), exibindo data-model.md `LaborEntry.hasRate`/`MachineEntry.hasRate` só como "Sem taxa vigente" (nunca custo), `ScrapEntry.operationId` nulo como "Sem operação" e `MaterialConsumption.overPlannedQuantity`/`MaterialConsumption.fromReservationQuantity` como vieram da API
- [X] T064 [US4] Implementar `frontend/src/production/ui/MaterialUsageScreen.tsx` (T058)
- [X] T065 [US4] Rotas `frontend/src/app/(painel)/producao/[ordemId]/apontamentos/page.tsx` e `frontend/src/app/(painel)/producao/[ordemId]/materiais/page.tsx`

---

## Phase 7: User Story 5 - Entregas, conclusão e encerramento (Priority: P1)

**Goal**: FR-018 a FR-021.

**Independent Test**: entregar parte das peças, estornar, concluir com motivo, encerrar e conferir
o estoque da variante.

### Testes

- [X] T066 [P] [US5] Teste de drafts: data-model.md `OutputRequest.quantity` (inteiro 1..1.000.000), `CompleteRequest.reason` (obrigatório só se `Order.goodQuantity` < `Order.quantity`), `CloseRequest.note` (opcional, ≤ 500, vazia → omitida), em `frontend/src/production/domain/recordDrafts.test.ts` e `frontend/src/production/domain/reasonDraft.test.ts`
- [X] T067 [P] [US5] Teste do gateway: `listOutputs` (`total`), `createOutput` (chave, `409`s), `reverseOutput` (chave, `insufficient_stock`), `completeOrder` (`{reason}` ou `{}`), `closeOrder` (`{note}` ou `{}`) em `frontend/src/production/infrastructure/httpProductionGateway.test.ts`
- [X] T068 [P] [US5] Teste de thunks/slice: `loadOutputs`, `recordOutput`, `reverseOutput`, `completeOrder`, `closeOrder` com recarga de entregas + ordem e sem repetição, em `frontend/src/production/application/recordThunks.test.ts`
- [X] T069 [P] [US5] Teste de UI de `/producao/{id}/entregas`: "Peças boas {g} de {q}", registrar entrega com `output_exceeds_planned` e `operations_not_completed`, estorno com `insufficient_stock`, "Concluir ordem" com motivo quando faltam peças, "Encerrar ordem" com nota e confirmação, reservas liberadas após encerrar, nenhuma ação em encerrada, link "Ver estoque da variante" só com produto e variante conhecidos, em `frontend/src/production/ui/OutputsScreen.test.tsx`

### Implementação

- [X] T070 [US5] Estender `frontend/src/production/domain/recordDrafts.ts` com data-model.md `OutputRequest.quantity` e `frontend/src/production/domain/reasonDraft.ts` com data-model.md `CompleteRequest.reason` (exigido só se `Order.goodQuantity` < `Order.quantity`) e `CloseRequest.note` (T066)
- [X] T071 [US5] Implementar os métodos de T067 em `frontend/src/production/infrastructure/httpProductionGateway.ts`
- [X] T072 [US5] Implementar thunks de T068 em `frontend/src/production/application/recordThunks.ts` e casos de slice
- [X] T073 [US5] Implementar `frontend/src/production/ui/OutputDialog.tsx`, `frontend/src/production/ui/OutputsScreen.tsx` e a ação "Encerrar" no resumo (`frontend/src/production/ui/OrderActions.tsx`) (T069)
- [X] T074 [US5] Rota `frontend/src/app/(painel)/producao/[ordemId]/entregas/page.tsx`

---

## Phase 8: User Story 6 - Perfis, sessão, troca de loja, contrato e documentação (Priority: P2)

**Goal**: FR-024 a FR-027, FR-030; SC-004, SC-005.

**Independent Test**: com cada papel, navegar e conferir ações e requisições; trocar de loja com
consulta pendente.

### Testes

- [X] T075 [P] [US6] Teste de perfis (owner, administrator, production_manager, auditor, catalog_manager, inventory_manager, materials_manager, procurement_manager): área no menu, coluna "Produção", ações de escrita só com `production.manage`, nenhuma requisição de produção sem `production.read`, `AccessDenied` por rota direta, em `frontend/src/production/ui/rolePermissions.test.tsx`
- [X] T076 [P] [US6] Teste de troca de loja com consulta lenta da ordem e de apontamentos (`twoStores`): respostas descartadas, slices limpos, páginas da ordem voltam a `/producao` e a lista da variante a `/produtos`; sessão encerrada limpa tudo; `401` repete só `GET` e nunca mutações, em `frontend/src/production/ui/tenantSwitch.test.tsx`

### Implementação

- [X] T077 [US6] Ajustar o que os testes T075/T076 apontarem em `frontend/src/production/ui/` e `frontend/src/production/state/` (sem enfraquecer testes)
- [X] T078 [US6] Registrar em `docs/frontend_admin_plano.md` a seção "Evidências da etapa 13" (rotas, permissões, idempotência conforme o clarify — chave só onde o contrato define —, identificação da variante, gates e roteiro) sem marcar a etapa como concluída antes do aceite do lojista

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T079 [P] Varredura: nenhum `console.`, `Number(`, `parseFloat`, `parseInt`, `toFixed` ou `Intl.NumberFormat` e nenhuma referência a `reports/output` em `frontend/src/production` fora de testes; corrigir ocorrências
- [X] T080 [P] Revisão de 320 px: todas as tabelas de `frontend/src/production/ui/` usam a classe compartilhada de tabela e `data-label`; cabeçalhos sem quebra no meio da palavra (`TABLE_HEADER_NOWRAP_CLASS` onde couber)
- [X] T081 Rodar os gates de [quickstart.md](quickstart.md) em `frontend/` (`npm ci`, `lint`, `format:check`, `test`, `api:generate`, `git ls-files --error-unmatch` com `production.ts`, `git diff --exit-code -- src/api/generated`, `build`) e corrigir falhas
- [X] T082 Executar o roteiro manual de [quickstart.md](quickstart.md) contra o backend local (obrigatório para o aceite — Princípio VI: a entrada de acabado no estoque é integração); registrar o resultado nas evidências de `docs/frontend_admin_plano.md`. Se o backend local estiver indisponível, registrar como bloqueio externo e não declarar a etapa aceita

---

## Dependencies & Execution Order

- Setup (T001–T002) → Foundational (T003–T021) → histórias.
- US1 (T022–T037) é pré-requisito das demais (página da ordem, rotas e lista).
- US2 depende de US1; US3 depende de US1 (e usa a ordem liberada de US2 nos dados de teste, não no
  código); US4 depende de US3 (`operationActions` e operações iniciadas); US5 depende só de US3 (ordem em produção; a navegação de subpáginas já vem de
  US1 em T034); US6 depende de todas.
- Em cada fase: testes (falhando) → domínio → gateway → thunks/slices → UI → rotas.
- Tarefas no mesmo arquivo (`httpProductionGateway.ts`, `orderThunks.ts`, `OrderActions.tsx`) são
  sequenciais.

## Parallel Example: User Story 1

```text
T022 orderDraft.test.ts  |  T023 httpProductionGateway.test.ts  |  T024 orderThunks.test.ts
T025 OrdersScreen.test.tsx  |  T026 VariantOrdersScreen.test.tsx  |  T027 OrderScreen.test.tsx
```

## Parallel Example: User Story 4

```text
T052 recordDrafts.test.ts | T053 workDate.test.ts | T055 employeeReferences.test.ts | T058 MaterialUsageScreen.test.tsx
```

## Implementation Strategy

- **MVP**: Setup + Foundational + US1 (ordens criadas e planejadas, navegáveis).
- Incremento: US2 (liberar) → US3 (executar) → US4 (apontar) → US5 (entregar/encerrar) — cada um
  verificável com o roteiro do quickstart até o passo correspondente.
- US6 e Polish fecham permissões, troca de loja, gates e evidências.

---

## Phase 10: Convergence

- [X] T083 [US2] Alinhar os textos da seção "Disponibilidade de materiais" ao contrato de UI (`contracts/ui-production.md`): "Pode ser liberada" quando `releasable` e "Falta material para liberar" quando não, em `frontend/src/production/ui/AvailabilitySection.tsx` (teste primeiro em `frontend/src/production/ui/OrderScreen.release.test.tsx`)
