---
description: "Lista de tarefas da Etapa 10 — Recursos produtivos"
---

# Tasks: Recursos produtivos — funções, colaboradores, centros de trabalho, máquinas e taxas com vigência

**Input**: Design documents from `specs/008-recursos-produtivos/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/resources-gateway.md](contracts/resources-gateway.md),
[contracts/ui-resources.md](contracts/ui-resources.md), [quickstart.md](quickstart.md)

**Tests**: obrigatórios (constituição, Princípios VI e VIII — TDD). Em cada tarefa de teste,
escreva o teste, rode e confirme que **falha** antes da tarefa de implementação correspondente.
Comandos a partir de `frontend/`: `npx vitest run <arquivo>` para o teste focado.

**Organization**: tarefas agrupadas por história (US1–US7 de spec.md). Caminhos relativos à raiz do
repositório. Antes de escrever código Next (rotas), ler `frontend/node_modules/next/dist/docs/`
(App Router, `useSearchParams`, `Suspense`); antes de slices, os guias em
`frontend/node_modules/@reduxjs/toolkit/skills/` citados em `frontend/AGENTS.md`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: história de spec.md (US1…US7)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: tipos gerados do contrato de recursos e verificação na CI (research R14, FR-030).

- [X] T001 Acrescentar `&& openapi-typescript ../docs/openapi-admin-resources.yaml -o src/api/generated/resources.ts` ao script `api:generate` em `frontend/package.json`, rodar `npm run api:generate` em `frontend/` e conferir que só `frontend/src/api/generated/resources.ts` é criado (sem diferença nos quatro tipos existentes, `git diff --exit-code -- frontend/src/api/generated` exceto o arquivo novo)
- [X] T002 [P] Incluir `src/api/generated/resources.ts` no passo `git ls-files --error-unmatch` de `.github/workflows/frontend.yml` e no bloco de comandos de validação de `frontend/AGENTS.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: erro refinado, tipos, permissões, paginação, infraestrutura HTTP comum, portas,
navegação da área e montagem no store, usados por todas as histórias.

**⚠️ CRITICAL**: nenhuma história começa antes desta fase.

### Testes (escrever primeiro; devem falhar)

- [X] T003 [P] Teste em `frontend/src/catalog/application/catalogThunk.test.ts` (criar ou ampliar): `catalogThunkCreator<Deps, E>()` aceita um tipo de erro com `kind` de `CatalogErrorKind` e campo extra (`reason`), e `settle` mantém descarte por versão de contexto e `handleForbidden` em `403` para esse tipo; os testes existentes do catálogo continuam verdes (research R2)
- [X] T004 [P] Teste em `frontend/src/identity/domain/navigation.test.ts`: área com `anyOfPermissions: ['resources.read','resources.employees.read']` aparece com qualquer das duas e some sem nenhuma; "Recursos" (`/recursos`) existe em `ADMIN_AREAS`; `isAreaActive` cobre `/recursos/centros/x`; áreas existentes inalteradas (research R10, FR-001)
- [X] T005 [P] Teste em `frontend/src/resources/domain/resourcePermissions.test.ts`: `canReadResources`, `canManageResources`, `canReadEmployees`, `canManageEmployees`, `canReadRates` (exige `resources.read` e `inventory.costs.read`), `canManageRates` (exige `resources.manage` e `inventory.costs.read`) para owner, production_manager, auditor (com `resources.read` + `inventory.costs.read`), catalog_manager e membership sem permissões (FR-001, FR-010)
- [X] T006 [P] Teste em `frontend/src/resources/domain/resourceAreas.test.ts`: `visibleSections` e `firstVisibleSection` conforme `data-model.md` › Áreas internas (só `resources.read` → três entradas; só `resources.employees.read` → colaboradores; nenhuma → `null`)
- [X] T007 [P] Teste em `frontend/src/resources/domain/resourcesPagination.test.ts`: constantes, `parseResourceStatusParam` (`ativo`/`inativo`/outro → Todos), `isResourceId` (UUID), hrefs com `?pagina=N&estado=…` e `&centro=<id>` nas máquinas, página 1 sem parâmetro (`data-model.md` › Paginação e endereços, `ResourceStatusFilter`)
- [X] T008 [P] Teste em `frontend/src/resources/infrastructure/resourcesHttp.test.ts`: leitura do código refinado de `409` só quando presente no conjunto da operação (desconhecido → `{ kind: 'conflict' }` sem `reason`), mapa de status por operação, `503` → `unavailable`, status não documentado → `unexpected`, falha de transporte → `network` (contracts/resources-gateway.md, `data-model.md` › Tipos comuns `ResourceError`)
- [X] T009 [P] Teste em `frontend/src/resources/infrastructure/resourceDto.test.ts`: conversores e validadores de `WorkCenter`, `Machine`, `JobFunction`, `Employee` (`data-model.md` › `WorkCenter.status`, `Machine.workCenterCode`, `Employee.registrationCode` nulo, `Employee.jobFunctionName`); estado desconhecido, campo ausente ou tipo errado → falha (FR-027)

### Implementação

- [X] T010 Tornar `catalogThunkCreator` e `settle` genéricos no tipo de erro (`E extends { kind: CatalogErrorKind } = CatalogError`) em `frontend/src/catalog/application/catalogThunk.ts`, sem mudar assinaturas nem comportamento dos usos atuais (passa T003)
- [X] T011 Adicionar `anyOfPermissions?: readonly string[]` a `AdminArea`, atualizar `navigationAreas` e incluir a área `{ id: 'resources', label: 'Recursos', href: '/recursos', anyOfPermissions: ['resources.read','resources.employees.read'] }` em `frontend/src/identity/domain/navigation.ts` (passa T004)
- [X] T012 [P] Criar `frontend/src/resources/domain/resource.ts` (tipos `ResourceStatus`, `ResourceStatusFilter`, `WorkCenter`, `Machine`, `JobFunction`, `Employee` e inputs conforme `data-model.md` › WorkCenter, Machine, JobFunction, Employee) e `frontend/src/resources/domain/resourceError.ts` (`ResourceError`, `ResourceConflictReason`, `isUncertain`) (research R2)
- [X] T013 [P] Implementar `frontend/src/resources/domain/resourcePermissions.ts` (passa T005)
- [X] T014 [P] Implementar `frontend/src/resources/domain/resourceAreas.ts` (passa T006)
- [X] T015 [P] Implementar `frontend/src/resources/domain/resourcesPagination.ts` reaproveitando `parsePageParam`/`pageOffset`/`hasNextPage` de `frontend/src/catalog/domain/listPagination.ts` (passa T007)
- [X] T016 Implementar `frontend/src/resources/infrastructure/resourcesHttp.ts` (reaproveita `attempt`, `isRecord`, `COMMON_ERRORS` de `frontend/src/catalog/infrastructure/catalogHttp.ts`; `conflictFrom(body, allowed)`; tipo `ResourceResult<T>`) e `frontend/src/resources/infrastructure/resourceDto.ts` para os quatro recursos (passa T008, T009) — DTOs validam `data-model.md` › `WorkCenter.status`, `Machine.workCenterCode`, `JobFunction.name`, `Employee.jobFunctionName`, `Employee.registrationCode` (nulo aceito)
- [X] T017 Criar `frontend/src/resources/application/ports.ts` com `WorkCenterGateway`, `MachineGateway`, `JobFunctionGateway`, `EmployeeGateway` (operações de contracts/resources-gateway.md, inclusive as de taxas) e deps separadas por agregado — `WorkCenterDeps`, `MachineDeps`, `JobFunctionDeps`, `EmployeeDeps` (cada uma com seu gateway + `requestScope`, `clock`, `newIdempotencyKey`) e `ResourcesDeps` como interseção — no padrão de `frontend/src/materials/application/ports.ts`; criadores de thunk por deps (`catalogThunkCreator<WorkCenterDeps, ResourceError>()` etc.) em `frontend/src/resources/application/resourcesThunk.ts`; o thunk de taxas começa (US2) só com `WorkCenterDeps` e passa a exigir também `MachineDeps` quando a US3 acrescentar as taxas de máquina (T065)
- [X] T018 Criar gateways falsos configuráveis (respostas por operação, registro de chamadas com corpo e cabeçalhos, atraso controlável) em `frontend/src/resources/application/testing/fakeResourceGateways.ts` e `frontend/src/resources/application/testing/resourcesStore.ts` (store com gateways falsos, relógio fixo e `newIdempotencyKey` determinístico), no padrão de `frontend/src/materials/application/testing/`
- [X] T019 Preparar `frontend/src/store/store.ts` para receber os deps de recursos de forma incremental: cada história registra no `StoreDeps`/`makeStore` o gateway HTTP padrão e o slice que implementa (T031/T032 centros, T052 taxas, T063/T065 máquinas, T072/T073 funções, T079/T080 colaboradores), sempre com teste em `frontend/src/store/store.test.tsx` cobrindo o dep padrão e o slice registrados; nesta fase, só conferir que o padrão existente comporta isso, sem registrar nada ainda
- [X] T020 [P] Teste e implementação de `frontend/src/resources/ui/ResourcesNav.tsx` (links internos filtrados por permissão, `aria-current="page"`) e `frontend/src/resources/ui/ResourcesIndexScreen.tsx` (`/recursos` → primeira entrada permitida; sem nenhuma, "Você não tem permissão para acessar esta área.") com testes em `frontend/src/resources/ui/ResourcesNav.test.tsx` escritos antes (contracts/ui-resources.md › Navegação)
- [X] T021 [P] Criar `frontend/src/resources/ui/resourcesStyles.ts`, `frontend/src/resources/ui/ResourceStatusFilter.tsx` (Todos/Ativos/Inativos, no padrão de `MaterialStatusFilter`) e `frontend/src/resources/ui/resourceMessages.ts` com teste prévio `frontend/src/resources/ui/resourceMessages.test.ts` cobrindo as mensagens comuns (422, 403, 404, 503, rede/inesperado em consulta e em escrita, 409 sem código) de contracts/ui-resources.md › Mensagens (FR-022)
- [X] T022 Criar `frontend/src/resources/ui/testing/renderResources.tsx` e `frontend/src/resources/ui/testing/twoStores.tsx` (render com store, membership e permissões configuráveis; troca de loja), no padrão de `frontend/src/materials/ui/testing/`
- [X] T023 Criar a rota `frontend/src/app/(painel)/recursos/page.tsx` (Client Component com `Suspense` + `ResourcesIndexScreen`), no padrão de `frontend/src/app/(painel)/materiais/page.tsx`

**Checkpoint**: base pronta; o item "Recursos" aparece e as histórias podem começar.

---

## Phase 3: User Story 1 - Manter os centros de trabalho (Priority: P1) 🎯 MVP

**Goal**: listar, criar, editar, inativar e reativar centros de trabalho, com página própria.

**Independent Test**: criar "Costura"/"COST", recusa de "cost", editar a descrição, inativar e
reativar (spec US1).

### Testes (escrever primeiro; devem falhar)

- [X] T024 [P] [US1] Teste em `frontend/src/resources/domain/resourceDraft.test.ts` (parte centro): `validateWorkCenterDraft` e `toWorkCenterInput` — `trim`, obrigatórios, limites e caracteres de controle de `data-model.md` › `WorkCenter.name`, `WorkCenter.code`, `WorkCenter.description` (vazio → `null`)
- [X] T025 [P] [US1] Teste em `frontend/src/resources/infrastructure/httpWorkCenterGateway.test.ts` (cadastro): `list` (filtro omitido em Todos), `get`, `create`, `update` (corpo `{name, code, description}` exato), `setStatus`, mapas de status e `duplicate_code` conforme contracts/resources-gateway.md › Centros de trabalho; `id` diferente do pedido → `unexpected`
- [X] T026 [P] [US1] Teste em `frontend/src/resources/state/workCentersSlice.test.ts` e `frontend/src/resources/state/resourceSelectors.test.ts` (centros): página com `hasNext`, `requestId` obsoleto ignorado, `current`, `workCenterSaved` atualizando lista e atual, `listRequired` ligado na troca e desligado por `listApplied`, reset em `tenantContextReset`/`sessionEnded` (`data-model.md` › Estado `workCenters`)
- [X] T027 [P] [US1] Teste em `frontend/src/resources/application/workCenterThunks.test.ts`: `loadWorkCenterPage`, `loadWorkCenter`, `createWorkCenter`, `updateWorkCenter`, `setWorkCenterStatus` — resposta descartada após `tenantContextReset`, escrita nunca repetida, erro refinado propagado
- [X] T028 [P] [US1] Teste em `frontend/src/resources/ui/WorkCentersScreen.test.tsx`: carregando, vazio ("Nenhum centro de trabalho cadastrado."), falha com "Tentar novamente", colunas, filtro e página no endereço, "Novo centro de trabalho" só com `resources.manage`, criação leva à página do centro, código repetido junto ao campo com dados mantidos, validação bloqueia envio, envio único com formulário ocupado, proteção de alterações não salvas
- [X] T029 [P] [US1] Teste em `frontend/src/resources/ui/WorkCenterDetailScreen.test.tsx`: dados, "Sem descrição", editar (substituição completa), inativar/reativar com texto de consequências (FR-007), resultado incerto sem repetição, id inválido sem consulta e `404` com "Este recurso não está disponível.", sem `resources.manage` sem ações; `404` ao salvar a edição reconsulta o centro e mostra "Este recurso não está disponível." se ele não existir mais (FR-009)

### Implementação

- [X] T030 [US1] Implementar a parte de centros em `frontend/src/resources/domain/resourceDraft.ts` (passa T024) — normaliza e valida `data-model.md` › `WorkCenter.name`, `WorkCenter.code`, `WorkCenter.description`
- [X] T031 [US1] Implementar as operações de cadastro de `frontend/src/resources/infrastructure/httpWorkCenterGateway.ts` e registrar `WorkCenterDeps` com o gateway HTTP padrão em `frontend/src/store/store.ts` (passa T025)
- [X] T032 [US1] Implementar `frontend/src/resources/state/workCentersSlice.ts`, selectors de centros em `frontend/src/resources/state/resourceSelectors.ts` e registrar o slice em `frontend/src/store/store.ts` (passa T026)
- [X] T033 [US1] Implementar `frontend/src/resources/application/workCenterThunks.ts` (passa T027)
- [X] T034 [P] [US1] Implementar `frontend/src/resources/ui/WorkCenterFormDialog.tsx` e `frontend/src/resources/ui/ResourceStatusDialog.tsx` (confirmação genérica com texto de consequências por recurso) e as mensagens de centro em `frontend/src/resources/ui/resourceMessages.ts`
- [X] T035 [US1] Implementar `frontend/src/resources/ui/WorkCentersScreen.tsx` (descarta `listRequired` ao montar) e `frontend/src/resources/ui/WorkCenterDetailScreen.tsx` (volta à lista quando `listRequired`) (passa T028, T029)
- [X] T036 [US1] Criar as rotas `frontend/src/app/(painel)/recursos/centros/page.tsx` e `frontend/src/app/(painel)/recursos/centros/[centroId]/page.tsx` (Suspense + tela; `ResourcesNav` no topo)

**Checkpoint**: US1 funcional e testável sozinha.

---

## Phase 4: User Story 2 - Registrar e cancelar a taxa de mão de obra do centro (Priority: P1)

**Goal**: seção "Taxa de mão de obra" na página do centro: taxa vigente, histórico com fim e
situação, inclusão com idempotência e cancelamento de taxa futura.

**Independent Test**: "Sem taxa vigente"; incluir 25,50 desde data passada e 27,00 futura;
conferir fins; cancelar a futura (spec US2).

### Testes (escrever primeiro; devem falhar)

- [X] T037 [P] [US2] Teste em `frontend/src/resources/domain/rateValue.test.ts`: `parseRateInput` — "0", "25,5" → "25.5", "1.234,567891", seis casas, sete casas (`too_many_decimals`), 9 vs 10 dígitos inteiros (`too_large`), "-1" (`negative`), "abc" (`invalid`), "1.234" (`ambiguous_dot`), vazio (`required`); saída casa com `data-model.md` › Tipos comuns `RateValue` (research R4)
- [X] T038 [P] [US2] Teste em `frontend/src/resources/domain/civilDate.test.ts`: `utcToday` com relógio às 23:30 de Brasília (já é o dia seguinte em UTC), `isCivilDate` (2026-02-30 inválida, 2024-02-29 válida, limites de `data-model.md` › Tipos comuns `CivilDate`), `formatCivilDate`, `previousDay`/`nextDay` em virada de mês, ano e bissexto (research R6)
- [X] T039 [P] [US2] Teste em `frontend/src/resources/domain/rateTimeline.test.ts`: `rateTimeline` (fim = véspera da próxima não cancelada, canceladas ignoradas no cálculo e sem fim, situações `current`/`future`/`ended`/`cancelled`, `cancellable` só em futura, ordem por início) e `minimumStart` (sem taxas → 2000-01-01; com taxa → máximo entre dia seguinte ao início da última não cancelada e hoje) conforme `data-model.md` › Linha do tempo `RateRow.endsOn`, `RateRow.situation`
- [X] T040 [P] [US2] Teste em `frontend/src/resources/domain/rateDraft.test.ts` (mão de obra) e `frontend/src/resources/domain/rateIntent.test.ts`: `validateLaborRateDraft` (erros por campo de valor e data, `data-model.md` › `LaborRateRequest.hourlyRate`, `LaborRateRequest.effectiveFrom`); `nextRateIntent` reutiliza a chave com mesmo dono e mesmo pedido normalizado (comparação do texto devolvido pelo analisador: "25,5" e "25,50" geram "25.5" e "25.50", que são pedidos diferentes) e gera nova ao mudar valor, data ou dono
- [X] T041 [P] [US2] Teste em `frontend/src/resources/domain/resourceFormat.test.ts`: `formatRateBrl` ("25.5" → "R$ 25,50", "1.234567" → "R$ 1,234567", "0" → "R$ 0,00", "1234567.5" → "R$ 1.234.567,50"), `rateSituationLabel`, `formatRateEnd`, `statusLabel` (research R5)
- [X] T042 [P] [US2] Teste em `frontend/src/resources/infrastructure/httpWorkCenterGateway.test.ts` (taxas): `listLaborRates` (`limit=100`, offset), `getEffectiveLaborRate` (`rate: null` aceito; `date` diferente → `unexpected`), `addLaborRate` (cabeçalho `Idempotency-Key`, corpo `{hourly_rate, effective_from}` exato, códigos `rate_not_after_latest`, `rate_before_today`, `inactive_resource`, `idempotency_key_reused`), `cancelLaborRate` (`rate_already_effective`); `currency`/`time_unit`/valor inválidos → `unexpected` (`data-model.md` › Taxas `LaborRate.hourlyRate`, `LaborRate.status`, `LaborRate.cancelledAt`)
- [X] T043 [P] [US2] Teste em `frontend/src/resources/state/resourceRatesSlice.test.ts` e `frontend/src/resources/state/rateSelectors.test.ts`: troca de dono limpa histórico e vigente, histórico acumulado de várias páginas, `truncated`, `requestId` obsoleto ignorado, reset na troca de loja; `selectRateRows(today)`, `selectRatePage`, `selectMinimumStart`, `selectEffectiveRate` (`data-model.md` › Estado `resourceRates`)
- [X] T044 [P] [US2] Teste em `frontend/src/resources/application/rateThunks.test.ts`: `loadRateHistory` carrega páginas de 100 até página incompleta e para no teto de 10 com `truncated`; `loadEffectiveRate` com a data UTC; `addRate` envia uma vez com a chave da intenção e não repete após `401`; `cancelRate`; descarte após `tenantContextReset`; `issueRateIdempotencyKey` usa `newIdempotencyKey`
- [X] T045 [P] [US2] Teste em `frontend/src/resources/ui/RateSection.labor.test.tsx`: sem `inventory.costs.read` nenhuma seção e nenhuma chamada de taxas; "Sem taxa vigente"; vigente "R$ 25,50 por hora desde 01/12/2026"; histórico com fim, situação e "Cancelada em"; paginação local de 25; vazio "Nenhuma taxa registrada."; aviso de truncado; "Cancelar taxa" só em futura e com `canManageRates`; diálogo de inclusão com nota UTC e "Data mínima"; validação bloqueia envio; cada recusa com sua mensagem e dados mantidos e histórico recarregado; resultado incerto → "Tentar de novo" com mesma chave e corpo; editar após incerto → chave nova; `idempotency_key_reused` → chave nova na próxima; centro inativo sem "Incluir taxa" e com explicação; cancelamento recusado por `rate_already_effective` recarrega o histórico; sucesso recarrega vigente e histórico com aviso em `role="status"`

### Implementação

- [X] T046 [P] [US2] Implementar `frontend/src/resources/domain/rate.ts` (tipos de `data-model.md` › Taxas) e `frontend/src/resources/domain/rateValue.ts` sobre `parseDecimalInput` (passa T037) — produz `data-model.md` › Tipos comuns `RateValue`
- [X] T047 [P] [US2] Implementar `frontend/src/resources/domain/civilDate.ts` (passa T038) — valida `data-model.md` › Tipos comuns `CivilDate`
- [X] T048 [US2] Implementar `frontend/src/resources/domain/rateTimeline.ts` (passa T039) — calcula `data-model.md` › Linha do tempo `RateRow.endsOn`, `RateRow.situation`, `RateRow.cancellable`
- [X] T049 [US2] Implementar a parte de mão de obra de `frontend/src/resources/domain/rateDraft.ts` e `frontend/src/resources/domain/rateIntent.ts` (passa T040) — produz `data-model.md` › `LaborRateRequest.hourlyRate`, `LaborRateRequest.effectiveFrom` e `RateIntent.key`
- [X] T050 [P] [US2] Implementar `frontend/src/resources/domain/resourceFormat.ts` com `formatDecimalText` de `frontend/src/materials/domain/conversion.ts` (passa T041)
- [X] T051 [US2] Implementar as operações de taxa em `frontend/src/resources/infrastructure/httpWorkCenterGateway.ts` e os DTOs de `LaborRate`/`EffectiveRate` em `frontend/src/resources/infrastructure/resourceDto.ts` (passa T042) — valida `data-model.md` › Taxas `LaborRate.hourlyRate`, `LaborRate.effectiveFrom`, `LaborRate.status`, `LaborRate.cancelledAt`, `EffectiveRate.rate`
- [X] T052 [US2] Implementar `frontend/src/resources/state/resourceRatesSlice.ts` e `frontend/src/resources/state/rateSelectors.ts` e registrar o slice em `frontend/src/store/store.ts` (passa T043)
- [X] T053 [US2] Implementar `frontend/src/resources/application/rateThunks.ts` para dono `work_center` (o despacho para `machine` entra em T065) (passa T044)
- [X] T054 [US2] Implementar `frontend/src/resources/ui/EffectiveRateSummary.tsx`, `frontend/src/resources/ui/RateHistoryTable.tsx` (cartões em tela estreita), `frontend/src/resources/ui/LaborRateDialog.tsx`, `frontend/src/resources/ui/CancelRateDialog.tsx`, `frontend/src/resources/ui/RateSection.tsx` e as mensagens de taxa em `frontend/src/resources/ui/resourceMessages.ts`; montar a seção em `frontend/src/resources/ui/WorkCenterDetailScreen.tsx` (passa T045)

**Checkpoint**: US1 + US2 entregam o MVP da jornada "cadastrar centro de trabalho com taxa".

---

## Phase 5: User Story 3 - Manter as máquinas e suas taxas (Priority: P2)

**Goal**: lista, página, criação/edição com centro ativo, estado e taxa de máquina com prévia.

**Independent Test**: "Reta 1"/"RT1" em "Costura", taxa 1,20/0,35/0,45 → total do servidor
R$ 2,00; trocar de centro; centro inativo não oferecido (spec US3).

### Testes (escrever primeiro; devem falhar)

- [X] T055 [P] [US3] Teste em `frontend/src/resources/domain/resourceDraft.test.ts` (parte máquina e opções): `validateMachineDraft`/`toMachineInput` (`data-model.md` › `Machine.name`, `Machine.code`, `Machine.workCenterId`) e `referenceOptions` (ativos + atual inativo marcado, ordenação por código)
- [X] T056 [P] [US3] Teste em `frontend/src/resources/domain/rateDraft.test.ts` (máquina): `validateMachineRateDraft` com erro por componente e `machineRatePreview` (soma exata por `addDecimalText`; `null` se algum componente inválido ou vazio) (`data-model.md` › `MachineRateRequest.depreciationPerHour`, `MachineRateRequest.energyPerHour`, `MachineRateRequest.maintenancePerHour`)
- [X] T057 [P] [US3] Teste em `frontend/src/resources/infrastructure/httpMachineGateway.test.ts`: cadastro (`work_center_id` no corpo e no filtro; `duplicate_code`, `inactive_reference`; `404` da referência) e taxas (corpo **sem** `hourly_rate`; `MachineRate.hourlyRate` do servidor; códigos de taxa; `machine_id` diferente → `unexpected`) conforme contracts/resources-gateway.md › Máquinas
- [X] T058 [P] [US3] Teste em `frontend/src/resources/application/workCenterThunks.test.ts` (índice) e `frontend/src/resources/state/workCentersSlice.test.ts` (índice): `loadWorkCenterIndex` em páginas de 100 sem filtro de estado até a última, teto de 10 com `truncated`; `selectWorkCenterIndexOptions(currentId)`
- [X] T059 [P] [US3] Teste em `frontend/src/resources/state/machinesSlice.test.ts` e `frontend/src/resources/application/machineThunks.test.ts`: mesmos casos de T026/T027 para máquinas, com filtro `workCenterId`
- [X] T060 [P] [US3] Teste em `frontend/src/resources/ui/MachinesScreen.test.tsx` e `frontend/src/resources/ui/MachineDetailScreen.test.tsx`: lista com código do centro e filtros por estado e centro no endereço; sem centro ativo → orientação com link "Centros de trabalho"; formulário só com centros ativos e atual inativo "(inativo)" mantido; `inactive_reference` e `404` da referência recarregam opções com dados mantidos; `404` na edição reconsulta a máquina e mostra "Este recurso não está disponível." se sumiu (FR-009); página com centro "(inativo)" quando o índice indicar; estado com confirmação
- [X] T061 [P] [US3] Teste em `frontend/src/resources/ui/RateSection.machine.test.tsx`: vigente com total e três componentes; histórico com Depreciação/Energia/Manutenção/Total; "Total previsto: R$ 2,00 por hora" só com os três válidos; corpo enviado sem total; total exibido após salvar = devolvido; demais regras de T045 aplicadas à máquina

### Implementação

- [X] T062 [US3] Implementar a parte de máquina e `referenceOptions` em `frontend/src/resources/domain/resourceDraft.ts` e a parte de máquina em `frontend/src/resources/domain/rateDraft.ts` (passa T055, T056) — valida `data-model.md` › `Machine.name`, `Machine.code`, `Machine.workCenterId` e produz `MachineRateRequest.depreciationPerHour`, `MachineRateRequest.energyPerHour`, `MachineRateRequest.maintenancePerHour`, `MachineRateRequest.effectiveFrom`
- [X] T063 [US3] Implementar `frontend/src/resources/infrastructure/httpMachineGateway.ts` e os DTOs de `Machine`/`MachineRate` e registrar `MachineDeps` no store (passa T057) — valida `data-model.md` › `Machine.workCenterCode`, `MachineRate.hourlyRate`, `MachineRate.depreciationPerHour`, `MachineRate.energyPerHour`, `MachineRate.maintenancePerHour`, `MachineRate.status`, `MachineRate.cancelledAt`; o envio nunca inclui `MachineRate.hourlyRate`
- [X] T064 [US3] Implementar `loadWorkCenterIndex` em `frontend/src/resources/application/workCenterThunks.ts` e o índice em `frontend/src/resources/state/workCentersSlice.ts`/`resourceSelectors.ts` (passa T058)
- [X] T065 [US3] Implementar `frontend/src/resources/state/machinesSlice.ts` (registrar em `frontend/src/store/store.ts`), selectors de máquinas, `frontend/src/resources/application/machineThunks.ts` e o despacho de `rateThunks.ts` para dono `machine` (com caso em `rateThunks.test.ts` escrito antes) (passa T059)
- [X] T066 [US3] Implementar `frontend/src/resources/ui/MachineFormDialog.tsx`, `frontend/src/resources/ui/MachinesScreen.tsx`, `frontend/src/resources/ui/MachineDetailScreen.tsx`, `frontend/src/resources/ui/MachineRateDialog.tsx` e mensagens de máquina; montar `RateSection` para máquina; a página da máquina carrega o índice de centros (`loadWorkCenterIndex`) para indicar centro inativo e alimentar o formulário de edição (passa T060, T061)
- [X] T067 [US3] Criar as rotas `frontend/src/app/(painel)/recursos/maquinas/page.tsx` e `frontend/src/app/(painel)/recursos/maquinas/[maquinaId]/page.tsx`

**Checkpoint**: US3 funcional; centros e máquinas com taxas.

---

## Phase 6: User Story 4 - Manter as funções (Priority: P2)

**Goal**: lista de funções com criar, renomear, inativar e reativar por diálogos.

**Independent Test**: "Costureira", recusa de "costureira", renomear, inativar e reativar.

### Testes (escrever primeiro; devem falhar)

- [X] T068 [P] [US4] Teste em `frontend/src/resources/domain/resourceDraft.test.ts` (função): `validateJobFunctionDraft`/`toJobFunctionInput` (`data-model.md` › `JobFunction.name`)
- [X] T069 [P] [US4] Teste em `frontend/src/resources/infrastructure/httpJobFunctionGateway.test.ts` conforme contracts/resources-gateway.md › Funções (`duplicate_name`)
- [X] T070 [P] [US4] Teste em `frontend/src/resources/state/jobFunctionsSlice.test.ts` e `frontend/src/resources/application/jobFunctionThunks.test.ts`: lista, índice (páginas de 100, teto, `truncated`), reset na troca de loja
- [X] T071 [P] [US4] Teste em `frontend/src/resources/ui/JobFunctionsScreen.test.tsx`: estados da lista, filtro no endereço, criar e renomear por diálogo, nome repetido junto ao campo, inativar com texto de consequências (colaboradores não mudam), `404` ao editar ou mudar estado informa "Este recurso não está disponível." e recarrega a lista, sem `resources.manage` sem ações

### Implementação

- [X] T072 [US4] Implementar a parte de função em `frontend/src/resources/domain/resourceDraft.ts` e `frontend/src/resources/infrastructure/httpJobFunctionGateway.ts` com DTO, registrando `JobFunctionDeps` no store (passa T068, T069) — valida `data-model.md` › `JobFunction.name`
- [X] T073 [US4] Implementar `frontend/src/resources/state/jobFunctionsSlice.ts` (registrar no store), selectors e `frontend/src/resources/application/jobFunctionThunks.ts` (passa T070)
- [X] T074 [US4] Implementar `frontend/src/resources/ui/JobFunctionFormDialog.tsx` e `frontend/src/resources/ui/JobFunctionsScreen.tsx` e a rota `frontend/src/app/(painel)/recursos/funcoes/page.tsx` (passa T071)

---

## Phase 7: User Story 5 - Manter os colaboradores, com proteção dos dados pessoais (Priority: P2)

**Goal**: lista de colaboradores com diálogos, só com `resources.employees.read`.

**Independent Test**: criar "Maria Souza"/"Costureira"/"M-001", recusa de "m-001"; auditor sem
acesso e sem consulta (spec US5).

### Testes (escrever primeiro; devem falhar)

- [X] T075 [P] [US5] Teste em `frontend/src/resources/domain/resourceDraft.test.ts` (colaborador): `validateEmployeeDraft`/`toEmployeeInput` (`data-model.md` › `Employee.name`, `Employee.jobFunctionId`, `Employee.registrationCode` — vazio → `null`, caracteres de controle)
- [X] T076 [P] [US5] Teste em `frontend/src/resources/infrastructure/httpEmployeeGateway.test.ts` conforme contracts/resources-gateway.md › Colaboradores (`duplicate_registration_code`, `inactive_reference`, `404` da referência, `registration_code: null`)
- [X] T077 [P] [US5] Teste em `frontend/src/resources/state/employeesSlice.test.ts` e `frontend/src/resources/application/employeeThunks.test.ts`: lista, reset na troca de loja e no fim da sessão
- [X] T078 [P] [US5] Teste em `frontend/src/resources/ui/EmployeesScreen.test.tsx`: estados, matrícula "—", criar/editar/estado por diálogo, só funções ativas + atual inativa, sem função ativa → orientação com link "Funções", sem `resources.read` → aviso de permissão para consultar funções e sem ação de criar/editar, conflitos junto ao campo; sem `resources.employees.read` → mensagem de permissão e **nenhuma** chamada ao `EmployeeGateway` (FR-001, FR-021); `404` ao editar reconsulta o colaborador: se ele não existir, informa "Este recurso não está disponível." e recarrega a lista; se existir, trata como função indisponível (FR-009); mensagens de erro nunca contêm nome nem matrícula digitados

### Implementação

- [X] T079 [US5] Implementar a parte de colaborador em `frontend/src/resources/domain/resourceDraft.ts` e `frontend/src/resources/infrastructure/httpEmployeeGateway.ts` com DTO, registrando `EmployeeDeps` no store (passa T075, T076) — valida `data-model.md` › `Employee.name`, `Employee.jobFunctionId`, `Employee.registrationCode` (vazio → `null`)
- [X] T080 [US5] Implementar `frontend/src/resources/state/employeesSlice.ts` (registrar no store), selectors e `frontend/src/resources/application/employeeThunks.ts` (passa T077)
- [X] T081 [US5] Implementar `frontend/src/resources/ui/EmployeeFormDialog.tsx`, `frontend/src/resources/ui/EmployeesScreen.tsx` e a rota `frontend/src/app/(painel)/recursos/colaboradores/page.tsx` (passa T078)

---

## Phase 8: User Story 6 - Área, perfis, sessão e troca de loja (Priority: P2)

**Goal**: comportamento transversal verificado por perfil, troca de loja e sessão.

**Independent Test**: auditor sem escrita e sem colaboradores; catalog_manager sem a área; troca
de loja com consulta lenta (spec US6).

- [X] T082 [P] [US6] Teste em `frontend/src/resources/ui/rolePermissions.test.tsx`: owner e production_manager veem tudo com ações; auditor vê centros, máquinas, funções e taxas sem ações e sem "Colaboradores"; catalog_manager não vê "Recursos" e endereços diretos mostram a mensagem de permissão sem nenhuma consulta de recursos; membership só com `resources.employees.read` vê só colaboradores; membership com `resources.read` sem `inventory.costs.read` não vê taxas
- [X] T083 [P] [US6] Teste em `frontend/src/resources/ui/ResourcesScreens.tenantSwitch.test.tsx` (com `twoStores`): consulta de lista, página, índice, histórico e taxa vigente atrasadas e troca de loja → respostas descartadas, nada da loja anterior na nova, página do centro e da máquina voltam à lista; a primeira página de detalhe aberta pela lista logo após entrar **não** volta à lista (D17 da etapa 8); diálogo de taxa aberto é descartado e a intenção some
- [X] T084 [P] [US6] Teste em `frontend/src/resources/ui/ResourcesScreens.session.test.tsx`: `401` com renovação recusada volta ao login; `401` numa inclusão de taxa não repete o `POST`; `403` numa escrita mostra acesso negado e mantém os dados; formulários sujos pedem confirmação ao trocar de loja
- [X] T085 [US6] Corrigir o que T082–T084 revelarem nos módulos de `frontend/src/resources/` (sem enfraquecer testes) até passarem

---

## Phase 9: User Story 7 - Contrato, tipos gerados e documentação (Priority: P3)

**Goal**: tipos gerados verificados (Setup) e evidências no plano.

- [X] T086 [US7] Marcar `frontend/src/api/generated/resources.ts` com `git add -N` (intenção de adicionar, sem commit; decisoes-autonomas.md D3) para que o gate `git ls-files --error-unmatch` seja verificável, e conferir que `npm run api:generate` não altera nada em `frontend/src/api/generated` (`git diff --exit-code -- frontend/src/api/generated`)
- [X] T087 [US7] Acrescentar a seção "### Evidências da etapa 10" em `docs/frontend_admin_plano.md` (após "Evidências da etapa 9"), com entregas (rotas, domínio, slices, decisões principais com link para `specs/008-recursos-produtivos/decisoes-autonomas.md`) e os gates executados com resultados reais; registrar que o roteiro de `quickstart.md` com o backend local e o aceite do lojista ficam pendentes; **não** marcar a etapa 10 como concluída na tabela

---

## Phase 10: Polish & Cross-Cutting Concerns

- [X] T088 [P] Varredura: `grep -rnE "console\.|Number\(|parseFloat|parseInt|toFixed|Intl\.NumberFormat" frontend/src/resources` sem ocorrências fora de testes (Princípios IV e V); conferir que nenhum endereço contém nome ou matrícula
- [X] T089 [P] Revisar 320 px: classes responsivas nas tabelas de listas e histórico (cartões em tela estreita) e nos diálogos, por inspeção de `frontend/src/resources/ui/*` contra `frontend/src/materials/ui/*` (FR-029)
- [X] T090 Rodar `npm run format` em `frontend/` e depois os gates completos a partir de `frontend/`: `npm ci --dry-run`, `npm run lint`, `npm run format:check`, `npm test`, `npm run api:generate`, `git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts src/api/generated/resources.ts`, `git diff --exit-code -- src/api/generated`, `npm run build` (sete rotas `/recursos…` listadas); corrigir falhas

---

- [X] T091 (executado em 20/12/2026: 20/20 linhas, sufixo QA96730; ver "Evidências da etapa 10") Validação com o backend local (quickstart.md): se `http://localhost:3000/api/v1/health/ready` responder e houver credenciais das contas A e B disponíveis fora do repositório, executar o roteiro de `specs/008-recursos-produtivos/quickstart.md` e registrar cada linha em "Evidências da etapa 10"; caso contrário, registrar em `docs/frontend_admin_plano.md` e no relatório que o roteiro fica pendente para a sessão de aceite com o lojista (decisoes-autonomas.md D4), sem marcar a etapa como concluída

---

## Requirement Coverage

| Requisito | Tarefas                                                    |
| --------- | ---------------------------------------------------------- |
| FR-001    | T004, T005, T006, T011, T020, T023, T078, T082             |
| FR-002    | T007, T015, T026, T028, T059, T060, T070, T071, T077, T078 |
| FR-003    | T024, T028, T029, T030, T034, T035                         |
| FR-004    | T055, T060, T062, T066                                     |
| FR-005    | T068, T071, T072, T074                                     |
| FR-006    | T075, T078, T079, T081                                     |
| FR-007    | T029, T034, T060, T071, T078                               |
| FR-008    | T029, T035, T036, T060, T066, T067                         |
| FR-009    | T008, T025, T028, T029, T057, T060, T069, T071, T076, T078 |
| FR-010    | T005, T045, T061, T082                                     |
| FR-011    | T042, T044, T045, T054                                     |
| FR-012    | T039, T043, T045, T048, T054, T061                         |
| FR-013    | T037, T046                                                 |
| FR-014    | T038, T039, T045, T047, T049                               |
| FR-015    | T056, T057, T061, T062, T063, T066                         |
| FR-016    | T040, T044, T045, T049, T053                               |
| FR-017    | T042, T045, T051, T054                                     |
| FR-018    | T039, T045, T054                                           |
| FR-019    | T045, T054, T061                                           |
| FR-020    | T055, T058, T060, T064, T078                               |
| FR-021    | T078, T088                                                 |
| FR-022    | T021, T045, T078                                           |
| FR-023    | T027, T028, T029, T044                                     |
| FR-024    | T028, T084                                                 |
| FR-025    | T026, T043, T083                                           |
| FR-026    | T044, T084                                                 |
| FR-027    | T009, T016, T042, T057                                     |
| FR-028    | T012 (domínio próprio), T088                               |
| FR-029    | T054, T089                                                 |
| FR-030    | T001, T002, T086, T090                                     |
| FR-031    | T087, T091                                                 |

## Dependencies & Execution Order

- **Setup (Phase 1)** → **Foundational (Phase 2)** → histórias.
- **US1 (P1)** depende só da Foundational. **US2 (P1)** depende de US1 (página do centro).
- **US3** depende de US1 (centros e índice) e reaproveita o domínio de taxas de US2.
- **US4** depende só da Foundational. **US5** depende de US4 (índice de funções).
- **US6** depende de US1–US5 (testes transversais). **US7** e **Polish** por último.

### Dentro de cada história

Testes primeiro (devem falhar) → domínio → gateway → slice/selectors → thunks → UI → rota.

## Parallel Opportunities

- Phase 2: T003–T009 em paralelo; T012–T015 em paralelo; T020–T021 em paralelo.
- US1: T024–T029 em paralelo; US2: T037–T045 em paralelo, depois T046, T047 e T050 em paralelo.
- US4 pode avançar em paralelo com US2/US3 (arquivos distintos, exceto `resourceDraft.ts`,
  `resourceMessages.ts` e `store.ts`, que exigem edição sequencial).

### Exemplo (US2)

```text
T037 rateValue.test.ts | T038 civilDate.test.ts | T039 rateTimeline.test.ts | T041 resourceFormat.test.ts
→ T046 rateValue.ts | T047 civilDate.ts | T050 resourceFormat.ts → T048 → T049 → …
```

## Implementation Strategy

1. **MVP**: Setup + Foundational + US1 + US2 (centro de trabalho com taxa — passo da jornada de
   fabricação do gate de entrega). Validar com os testes e os passos 1–9 do quickstart.
2. Incrementos: US3 (máquinas e taxas) → US4 (funções) → US5 (colaboradores) → US6 (transversal)
   → US7 e Polish.
3. Sem commit, push ou branch nova sem pedido do usuário; o arquivo gerado `resources.ts` precisa
   ser versionado junto com o `package.json` alterado.
