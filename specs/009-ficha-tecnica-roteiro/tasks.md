---
description: "Lista de tarefas da Etapa 11 — Ficha técnica e roteiro"
---

# Tasks: Ficha técnica e roteiro por variante, com versões

**Input**: Design documents from `specs/009-ficha-tecnica-roteiro/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/engineering-gateway.md](contracts/engineering-gateway.md),
[contracts/ui-engineering.md](contracts/ui-engineering.md), [quickstart.md](quickstart.md)

**Tests**: obrigatórios (constituição, Princípios VI e VIII — TDD). Em cada tarefa de teste,
escreva o teste, rode e confirme que **falha** antes da tarefa de implementação correspondente.
Comandos a partir de `frontend/`: `npx vitest run <arquivo>` para o teste focado.

**Organization**: tarefas agrupadas por história (US1–US5 de spec.md). Caminhos relativos à raiz do
repositório. Antes de escrever código Next (rotas), ler `frontend/node_modules/next/dist/docs/`
(App Router, `useParams`, `useSearchParams`, `Suspense`); antes de slices, os guias em
`frontend/node_modules/@reduxjs/toolkit/skills/` citados em `frontend/AGENTS.md`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: história de spec.md (US1…US5)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: tipos gerados do contrato de engenharia e verificação na CI (research R15, FR-021).

- [x] T001 Acrescentar `&& openapi-typescript ../docs/openapi-admin-engineering.yaml -o src/api/generated/engineering.ts` ao script `api:generate` em `frontend/package.json`, rodar `npm run api:generate` em `frontend/` e conferir que só `frontend/src/api/generated/engineering.ts` é criado (os cinco tipos existentes sem diferença)
- [x] T002 [P] Incluir `src/api/generated/engineering.ts` no passo `git ls-files --error-unmatch` de `.github/workflows/frontend.yml` e no bloco de comandos de validação de `frontend/AGENTS.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: tipos do domínio, erro, permissões, formatação, HTTP, DTO, portas, thunks base,
slices e montagem no store, usados por todas as histórias.

**⚠️ CRITICAL**: nenhuma história começa antes desta fase.

### Testes (escrever primeiro; devem falhar)

- [x] T003 [P] Teste em `frontend/src/engineering/domain/specification.test.ts`: `isEditable` só em `draft`; `canCreateVersion` → `'archived'` (variante arquivada), `'draft_open'` (há versão `draft` na lista), `'ok'`; `currentFirst` coloca a vigente no topo e preserva a ordem do resto (`data-model.md` › `SpecificationVersionSummary.status`, regras puras)
- [x] T004 [P] Teste em `frontend/src/engineering/domain/engineeringPermissions.test.ts`: `canReadSpecifications` exige `catalog.products.read` e `engineering.read`; `canManageSpecifications` exige também `engineering.manage`; owner, production_manager, auditor (só leitura), catalog_manager (nenhuma) e membership vazia (research R10, FR-001)
- [x] T005 [P] Teste em `frontend/src/engineering/domain/specificationFormat.test.ts`: rótulos de estado, origem e tipo (`data-model.md` › `SpecificationVersionSummary.status`, `SpecificationVersionSummary.origin`, `SpecificationItem.kind`); `formatQuantity("1.500000","m")` → "1,5 m"; `formatLoss("5.0000")` → "5 %"; `formatMinutes("12.5")` → "12,5 min"; "1234.5" → "1.234,5"; `shortId`; `referenceLabel` com centro/máquina ("CÓD — Nome"), material (nome), inativo (" (inativo)") e ausente ("xxxxxxxx (não carregado)") — sem arredondar (research R3, R13)
- [x] T006 [P] Teste em `frontend/src/engineering/infrastructure/engineeringHttp.test.ts`: por operação de [engineering-gateway.md](contracts/engineering-gateway.md), mapa de status; código refinado de `409`/`422` aceito só se listado na operação (desconhecido → `conflict`/`validation`); mensagem da API nunca guardada; `503` → `unavailable`; `429` e não documentado → `unexpected`; transporte → `network` (research R2, `data-model.md` › `EngineeringError.kind`, `EngineeringError.message`)
- [x] T007 [P] Teste em `frontend/src/engineering/infrastructure/specificationDto.test.ts`: conversão de `SpecificationVersionSummary`, `SpecificationVersion`, `CurrentVersion`; recusa (→ falha) para estado/origem/tipo/unidade desconhecidos, decimal inválido ou com sinal, `version_number`/`revision`/`position` < 1, `sequence` fora de 1–9.999, instante inválido, `variant_id` diferente do esperado; nulos aceitos em `approved_at`, `obsoleted_at`, `source_version_id`, `notes`, `machine_id`; autores descartados (research R12, `data-model.md` › `SpecificationItem.*`, `SpecificationOperation.*`, `SpecificationVersionSummary.*`)
- [x] T008 [P] Teste em `frontend/src/engineering/infrastructure/httpSpecificationGateway.test.ts` (consultas): `listVersions` (caminho, `limit`/`offset`), `getCurrent` (`version: null` e versão), `getVersion`; `signal` repassado; `404` → `not_found`; resposta fora do formato → `unexpected` (contracts/engineering-gateway.md linhas `listVersions`, `getCurrent`, `getVersion`)
- [x] T009 [P] Teste em `frontend/src/engineering/state/specificationsSlice.test.ts` (consultas): `loadVersionPage`, `loadCurrentVersion`, `loadVersion` (pending/fulfilled/rejected, `requestId` obsoleto ignorado, `meta.discarded` ignorado), `current.version` `undefined` vs `null`; `tenantContextReset` e `sessionEnded` voltam ao estado inicial (`data-model.md` › `specificationsSlice`)
- [x] T010 [P] Teste em `frontend/src/engineering/state/specificationReferencesSlice.test.ts`: três índices com `load`/`truncated`/`error`, `requestId` obsoleto ignorado, reset em troca de loja e fim de sessão (`data-model.md` › `specificationReferencesSlice`, `ReferenceIndex.truncated`)
- [x] T011 [P] Teste em `frontend/src/engineering/application/referenceThunks.test.ts`: índices de materiais (`status: null`), centros (`status: null`) e máquinas (`status: null`, `workCenterId: null`) em páginas de 100 até página incompleta, teto 1.000 com `truncated`; erro interrompe; descarte após `tenantContextReset` (research R7, FR-018)
- [x] T012 [P] Teste em `frontend/src/store/store.test.ts` (ampliar): store registra `specifications` e `specificationReferences` e entrega `specificationGateway` padrão em `extra`

### Implementação

- [x] T013 [P] Criar `frontend/src/engineering/domain/specification.ts` (tipos e regras puras de `data-model.md` › `specification.ts`) e `frontend/src/engineering/domain/engineeringError.ts` (`EngineeringConflictCode`, `EngineeringError`, `isUncertain` para `network`/`unexpected`/`unavailable`) (passa T003)
- [x] T014 [P] Implementar `frontend/src/engineering/domain/engineeringPermissions.ts` (passa T004)
- [x] T015 [P] Implementar `frontend/src/engineering/domain/specificationFormat.ts` reutilizando `formatDecimalText` e `UNIT_SYMBOLS` de `materials` (passa T005)
- [x] T016 Implementar `frontend/src/engineering/infrastructure/engineeringHttp.ts` (mapas de status por operação a partir de `COMMON_ERRORS`, leitura do código refinado e da mensagem) (passa T006)
- [x] T017 Implementar `frontend/src/engineering/infrastructure/specificationDto.ts` usando os tipos de `frontend/src/api/generated/engineering.ts` e `isDecimalText` de `materialStock` (passa T007)
- [x] T018 Criar `frontend/src/engineering/application/ports.ts` (`SpecificationGateway` com as oito operações de contracts/engineering-gateway.md, `EngineeringDeps = { specificationGateway }`) e implementar as consultas em `frontend/src/engineering/infrastructure/httpSpecificationGateway.ts` (passa T008)
- [x] T019 Criar `frontend/src/engineering/application/engineeringThunk.ts` (fábrica sobre `catalogThunkCreator<Deps, EngineeringError>` + `settle`, como `resources/application/resourcesThunk.ts`; consultas com `extra.requestScope.signal()`, escritas sem sinal) e as consultas `loadVersionPage`, `loadCurrentVersion`, `loadVersion` em `frontend/src/engineering/application/specificationThunks.ts`
- [x] T020 Implementar `frontend/src/engineering/state/specificationsSlice.ts` (consultas e reset) (passa T009)
- [x] T021 Generalizar só o tipo da página em `frontend/src/resources/application/indexPages.ts` se a assinatura impedir o uso com `MaterialGateway.list` e `ProductGateway.list`, sem mudar comportamento (testes existentes verdes); implementar `frontend/src/engineering/application/referenceThunks.ts` (índices) e `frontend/src/engineering/state/specificationReferencesSlice.ts` (passam T010, T011)
- [x] T022 Criar `frontend/src/engineering/state/specificationSelectors.ts` com `selectCanReadSpecifications`, `selectCanManageSpecifications`, `selectVersionList`, `selectCurrentVersion`, `selectOpenVersion`, `selectHasOpenDraft`, `selectReferenceLookup` e teste em `frontend/src/engineering/state/specificationSelectors.test.ts` (escrever o teste antes)
- [x] T023 Registrar os dois slices e `EngineeringDeps` (`createHttpSpecificationGateway`) em `frontend/src/store/store.ts` (passa T012)
- [x] T024 [P] Criar `frontend/src/engineering/application/testing/` (gateway falso de `SpecificationGateway` com respostas por operação e registro de chamadas; store de teste) e `frontend/src/engineering/ui/testing/renderEngineering.tsx` (render com store, rota e `twoStores`, no padrão de `resources/ui/testing/`)
- [x] T025 [P] Criar `frontend/src/engineering/ui/specificationRoute.ts` (hrefs da ficha e da versão, `?pagina=N`), `frontend/src/engineering/ui/engineeringStyles.ts` e `frontend/src/engineering/ui/specificationMessages.ts` (mensagens de research R5 e R16, genéricas no padrão das etapas anteriores) com teste `frontend/src/engineering/ui/specificationMessages.test.ts` (cada código → texto; `inactive_reference` com texto próprio; escrever o teste antes)

**Checkpoint**: domínio, HTTP de consulta, estado e store prontos.

---

## Phase 3: User Story 1 - Consultar as versões da ficha técnica (Priority: P1) 🎯 MVP

**Goal**: link na variante, página da ficha com vigente destacada e lista paginada, página da
versão com itens e operações (FR-001 a FR-004, FR-014, FR-018, FR-019, FR-020, FR-023).

**Independent Test**: variante com versões aprovada, obsoleta e rascunho; variante sem ficha.

### Testes (escrever primeiro; devem falhar)

- [x] T026 [P] [US1] Teste em `frontend/src/catalog/ui/VariantTable.test.tsx` (ampliar): sem `renderSpecification`, nenhuma coluna nova (comportamento atual); com ela, coluna "Ficha técnica" com a célula por variante (research R9)
- [x] T027 [P] [US1] Teste em `frontend/src/engineering/ui/VariantSpecificationCell.test.tsx` e em `frontend/src/catalog/ui/ProductDetailScreen.specification.test.tsx`: link "Ficha técnica de {SKU}" para `/produtos/{id}/variantes/{vid}/ficha-tecnica` só com `engineering.read`; nenhuma chamada ao gateway de engenharia na página do produto (FR-001, clarify)
- [x] T028 [P] [US1] Teste em `frontend/src/engineering/ui/SpecificationScreen.test.tsx`: identificação da variante (produto, SKU, opções, estado); carregando; falha com "Tentar de novo"; sem vigente → mensagem de variante vendável; vigente → "Versão {n} — vigente" e link; tabela com estado, origem, observação, instantes (fuso da loja), selo "Vigente", link por versão; "Nenhuma versão cadastrada."; paginação `?pagina=2` com página cheia (`data-model.md` › `SpecificationVersionSummary.versionNumber`, `.status`, `.origin`, `.notes`, `.createdAt`, `.approvedAt`, `.obsoletedAt`; FR-002, FR-003)
- [x] T029 [P] [US1] Teste em `frontend/src/engineering/ui/SpecificationScreen.access.test.tsx`: sem `engineering.read` → `AccessDenied` e nenhuma consulta; produto/variante com id fora do formato → indisponível sem consulta; variante inexistente/de outro produto → "Esta variante não está disponível." (FR-001, Edge Cases)
- [x] T030 [P] [US1] Teste em `frontend/src/engineering/ui/SpecificationVersionScreen.test.tsx`: itens em ordem de `position` com material, tipo, quantidade e unidade, base, perda e necessidade bruta do servidor; operações em ordem de `sequence` com centro e máquina ("—" sem máquina); referências inativas com "(inativo)"; ausentes do índice com "(não carregado)"; aviso de índice truncado; "Nenhum item."/"Nenhuma operação."; aprovada/obsoleta somente leitura com a nota de imutabilidade; versão de outra variante → "Esta versão não está disponível."; id inválido sem consulta (`data-model.md` › `SpecificationItem.position`, `.quantity`, `.baseQuantity`, `.plannedLossPercent`, `.grossBaseQuantity`, `SpecificationOperation.sequence`, `.machineId`; FR-004, FR-014, FR-018, FR-019)
- [x] T031 [P] [US1] Teste em `frontend/src/engineering/ui/SpecificationVersionScreen.references.test.tsx`: sem `materials.read` ou `resources.read` o índice correspondente não é consultado e as referências aparecem pelo identificador abreviado (research R7)

### Implementação

- [x] T032 [US1] Acrescentar a propriedade opcional `renderSpecification` em `frontend/src/catalog/ui/VariantTable.tsx` (passa T026)
- [x] T033 [US1] Criar `frontend/src/engineering/ui/VariantSpecificationCell.tsx` e passá-la em `frontend/src/catalog/ui/ProductVariantsSection.tsx` só com `selectCanReadSpecifications` (passa T027)
- [x] T034 [P] [US1] Criar `frontend/src/engineering/ui/VersionTable.tsx` e `frontend/src/engineering/ui/CurrentVersionSummary.tsx` (tabelas com `data-label`, cartões em tela estreita)
- [x] T035 [US1] Criar `frontend/src/engineering/ui/SpecificationScreen.tsx` (identificação por `loadProduct` + `locateVariant`, `useLeaveAfterTenantSwitch` local, vigente, lista paginada) (passa T028, T029)
- [x] T036 [P] [US1] Criar `frontend/src/engineering/ui/SpecificationItemsTable.tsx` e `frontend/src/engineering/ui/SpecificationOperationsTable.tsx` (colunas de ações opcionais, usadas na US2)
- [x] T037 [US1] Criar `frontend/src/engineering/ui/SpecificationVersionScreen.tsx` (identifica a variante por `loadProduct` + `locateVariant` e carrega a primeira página de versões, como em contracts/ui-engineering.md; carrega versão e índices em paralelo, verifica `variantId`, somente leitura fora de rascunho) (passa T030, T031)
- [x] T038 [US1] Criar as rotas `frontend/src/app/(painel)/produtos/[produtoId]/variantes/[varianteId]/ficha-tecnica/page.tsx` e `.../ficha-tecnica/[versaoId]/page.tsx` (Client Components em `Suspense`, como a rota de estoque) e conferir em `npm run build`

**Checkpoint**: consulta completa (MVP de leitura, já útil ao auditor).

---

## Phase 4: User Story 2 - Criar e editar um rascunho (Priority: P1)

**Goal**: rascunho vazio com `Idempotency-Key`; diálogos de item, operação e observação que
salvam na hora o conteúdo inteiro; excluir rascunho (FR-005 a FR-011, FR-013, FR-015, FR-016).

**Independent Test**: criar rascunho, adicionar 2 itens e 2 operações, recarregar; provocar
recusas e conferir mensagens e dados mantidos.

### Testes (escrever primeiro; devem falhar)

- [x] T039 [P] [US2] Teste em `frontend/src/engineering/domain/decimalRange.test.ts`: `isPositiveDecimalText` ("0", "0.000", "0.0001", "12") e `isBelowHundred` ("99.9999", "100", "100.0", "0", "005") (research R3)
- [x] T040 [P] [US2] Teste em `frontend/src/engineering/domain/specificationDraft.test.ts`: `validateItemDraft`, `validateOperationDraft`, `validateNotes`, `toItemInput`, `toOperationInput` com cada erro e limite (`data-model.md` › `ItemDraft.materialId`, `ItemDraft.quantity`, `ItemDraft.unit`, `ItemDraft.plannedLossPercent`, `OperationDraft.sequence`, `OperationDraft.name`, `OperationDraft.workCenterId`, `OperationDraft.setupMinutes`, `OperationDraft.runMinutesPerUnit`, `NotesDraft.notes`, limites `ITEM_MAX`, `OPERATION_MAX`, `NAME_MAX`, `NOTES_MAX`, `SEQUENCE_MIN`, `SEQUENCE_MAX`); vírgula → ponto; "1.234" recusado como ambíguo; material/sequência repetidos ignorando o próprio índice na edição; ambos os tempos zero; unidade fora das permitidas (FR-010)
- [x] T041 [P] [US2] Teste em `frontend/src/engineering/domain/specificationContent.test.ts`: `toContentRequest` remove `position`, `baseUnit`, `baseQuantity`, `grossBaseQuantity` e preserva a ordem e o `revision`; `withItemAdded/Replaced/Removed`, `withOperationAdded/Replaced/Removed`, `withNotes` sem mutar a entrada (`data-model.md` › `ContentRequest.revision`, `ContentRequest.notes`, `ContentRequest.items`, `ContentRequest.operations`, `ItemInput.*`, `OperationInput.*`; research R4)
- [x] T042 [P] [US2] Teste em `frontend/src/engineering/domain/versionIntent.test.ts`: mesma chave para pedido igual; nova chave se mudar `variantId`, `sourceVersionId` ou `notes` (`data-model.md` › `VersionIntent.key`, `VersionIntent.request`; research R6)
- [x] T043 [P] [US2] Teste em `frontend/src/engineering/infrastructure/httpSpecificationGateway.test.ts` (escritas): `createVersion` com `Idempotency-Key` e corpo `{ source_version_id, notes }` com nulos; `replaceContent` com corpo exato (`machine_id: null`), sem cabeçalho de idempotência; `deleteDraft` `204`; códigos de cada linha de contracts/engineering-gateway.md; escritas nunca repetidas
- [x] T044 [P] [US2] Teste em `frontend/src/engineering/application/specificationThunks.test.ts` e `frontend/src/engineering/state/specificationsSlice.test.ts` (escritas): `createVersion`, `replaceSpecificationContent`, `deleteDraft` atualizam/limpam `version.value`, marcam `list` e `current` como `idle`, controlam `writing`; uma chamada por despacho; rejeição mantém o estado salvo (`data-model.md` › `specificationsSlice.writing`)
- [x] T045 [P] [US2] Teste em `frontend/src/engineering/application/referenceThunks.test.ts` (ampliar) e `frontend/src/engineering/state/specificationSelectors.test.ts` (ampliar): conversões do material por `MaterialGateway.get` (unidades = base + conversões); `selectMaterialOptions` (ativos + atual inativo, por nome), `selectWorkCenterOptions`, `selectMachineOptions(workCenterId, currentMachineId)` (ativas do centro + atual) (FR-008, FR-009)
- [x] T046 [P] [US2] Teste em `frontend/src/engineering/ui/CreateVersionDialog.test.tsx`: "Novo rascunho vazio" envia uma criação com chave; duplo clique envia uma vez; resultado incerto → "Tentar de novo" com a mesma chave e corpo; mudar a observação gera chave nova; `idempotency_key_reused` descarta a chave; `draft_already_exists`/`archived_variant` com mensagem e recarga da lista; sucesso navega para a versão com "Rascunho criado."; observação com mais de 1.000 caracteres bloqueada no campo e vazia enviada como `null` (`data-model.md` › `CreateVersionRequest.notes`, `CreateVersionRequest.sourceVersionId` nulo no vazio); na ficha, as ações de criação ficam ausentes com "Variante arquivada não recebe nova versão." (variante arquivada) ou "Já existe um rascunho aberto." e link para ele (rascunho na página carregada), e aparecem sem a nota nos demais casos (FR-005, FR-006, FR-016)
- [x] T047 [P] [US2] Teste em `frontend/src/engineering/ui/ItemDialog.test.tsx`: opções de material, tipos, unidades carregadas ao escolher o material (carregando/falha/"Tentar de novo"), troca de material limpa unidade não permitida, perda padrão "0", erros por campo sem envio, `PUT` com conteúdo inteiro e `revision`, sucesso fecha com "Ficha salva.", recusas `duplicate_material`, `quantity_precision`, `unit_not_allowed`, `too_many_entries`, `inactive_reference` (texto próprio em português) mantendo o diálogo e os dados, `stale_revision` com "Recarregar versão", resultado incerto com "Recarregar versão", fechar com dados pede confirmação de descarte (FR-007, FR-008, FR-010, FR-011, FR-015)
- [x] T048 [P] [US2] Teste em `frontend/src/engineering/ui/OperationDialog.test.tsx`: centros ativos + atual inativo, "Sem máquina" + máquinas ativas do centro, troca de centro limpa a máquina de outro centro, validações, `PUT` com conteúdo inteiro, recusas `duplicate_sequence`, `machine_work_center_mismatch`, `inactive_reference`, `stale_revision` (FR-009, FR-010, FR-011)
- [x] T049 [P] [US2] Teste em `frontend/src/engineering/ui/SpecificationVersionScreen.draft.test.tsx`: no rascunho com `engineering.manage`, "Adicionar item", "Adicionar operação", "Editar"/"Remover" por linha (`aria-label` com o material/operação), remoção com confirmação envia o conteúdo sem a linha, "Editar observação" (`NotesDialog`), "Excluir rascunho" com confirmação → volta à ficha com "Rascunho excluído." (FR-007, FR-013)

### Implementação

- [x] T050 [P] [US2] Implementar `frontend/src/engineering/domain/decimalRange.ts` (passa T039)
- [x] T051 [US2] Implementar `frontend/src/engineering/domain/specificationDraft.ts` com `parseDecimalInput` (`dotThreeDigits: 'ambiguous'`) (passa T040)
- [x] T052 [P] [US2] Implementar `frontend/src/engineering/domain/specificationContent.ts` (passa T041) e `frontend/src/engineering/domain/versionIntent.ts` (passa T042)
- [x] T053 [US2] Implementar `createVersion`, `replaceContent` e `deleteDraft` em `frontend/src/engineering/infrastructure/httpSpecificationGateway.ts` (passa T043)
- [x] T054 [US2] Implementar os thunks de escrita em `frontend/src/engineering/application/specificationThunks.ts` e os casos no slice (passa T044)
- [x] T055 [US2] Implementar o thunk de conversões em `frontend/src/engineering/application/referenceThunks.ts` e os selectors de opções (passa T045)
- [x] T056 [US2] Criar `frontend/src/engineering/ui/CreateVersionDialog.tsx` (intenção em estado local) e as ações "Novo rascunho vazio" na ficha (passa T046)
- [x] T057 [P] [US2] Criar `frontend/src/engineering/ui/ItemDialog.tsx` (passa T047)
- [x] T058 [P] [US2] Criar `frontend/src/engineering/ui/OperationDialog.tsx` (passa T048)
- [x] T059 [US2] Criar `frontend/src/engineering/ui/NotesDialog.tsx` e `frontend/src/engineering/ui/VersionActionDialog.tsx` (confirmações) e ligar edição, remoção e exclusão em `frontend/src/engineering/ui/SpecificationVersionScreen.tsx` (passa T049)

**Checkpoint**: rascunho montado e salvo pelo painel.

---

## Phase 5: User Story 3 - Aprovar e tornar obsoleta (Priority: P1)

**Goal**: aprovação com `revision`, obsolescência da vigente, recusas exibidas (FR-011, FR-012,
FR-013, FR-014).

**Independent Test**: aprovar rascunho completo; aprovar com referência inativa; obsoletar.

### Testes (escrever primeiro; devem falhar)

- [x] T060 [P] [US3] Teste em `frontend/src/engineering/infrastructure/httpSpecificationGateway.test.ts` (ampliar): `approve` com `{ revision }` e seus códigos 409; `obsolete` sem corpo com `invalid_transition` (contracts/engineering-gateway.md linhas `approve`, `obsolete`)
- [x] T061 [P] [US3] Teste em `frontend/src/engineering/application/specificationThunks.test.ts` (ampliar): `approveVersion` envia o `revision` do conteúdo salvo e substitui a versão; `obsoleteVersion`; lista e vigente marcadas para recarga (`data-model.md` › `SpecificationVersionSummary.revision`)
- [x] T062 [P] [US3] Teste em `frontend/src/engineering/ui/SpecificationVersionScreen.approval.test.tsx`: "Aprovar" com confirmação → "Aprovada — vigente", "Versão aprovada.", nenhuma ação de edição; recusas `incomplete_specification`, `archived_variant`, `unit_not_allowed`, `machine_work_center_mismatch`, `stale_revision` com mensagem própria e `inactive_reference` com texto próprio em português, rascunho continua editável; "Tornar obsoleta" só na vigente, com confirmação → "Obsoleta" e "Versão tornada obsoleta."; aprovada não vigente e obsoleta sem "Tornar obsoleta"; resposta idempotente (versão já aprovada/obsoleta por outra aba) só atualiza a página e recarrega a lista; duplo clique envia uma vez (FR-012, FR-013, FR-014, FR-016)

### Implementação

- [x] T063 [US3] Implementar `approve` e `obsolete` no gateway HTTP (passa T060)
- [x] T064 [US3] Implementar `approveVersion` e `obsoleteVersion` nos thunks e no slice (passa T061)
- [x] T065 [US3] Ligar as ações de aprovar e tornar obsoleta em `frontend/src/engineering/ui/SpecificationVersionScreen.tsx` com `VersionActionDialog` (passa T062)

**Checkpoint**: jornada de fabricação até a ficha aprovada.

---

## Phase 6: User Story 4 - Revisão e cópia de outra variante (Priority: P2)

**Goal**: criar revisão de qualquer versão da variante e copiar qualquer versão de outra variante
(FR-005, FR-006; clarify).

**Independent Test**: revisão da vigente; cópia de versão obsoleta de variante de outro produto.

### Testes (escrever primeiro; devem falhar)

- [x] T066 [P] [US4] Teste em `frontend/src/engineering/application/referenceThunks.test.ts` (ampliar): carregadores do diálogo de cópia — produtos (`ProductGateway.list`, páginas de 100, teto 1.000, `truncated`), variantes do produto (`VariantGateway.list`, páginas de 100), versões da variante de origem (`listVersions` com `limit=100`, teto 1.000) (research R14)
- [x] T067 [P] [US4] Teste em `frontend/src/engineering/ui/CopyVersionDialog.test.tsx`: três passos (filtro de produto por nome; variante sem a própria; versões com número e estado, vigente no topo com "Vigente"); observação opcional; criação com `source_version_id` da versão escolhida (`data-model.md` › `CreateVersionRequest.sourceVersionId`, `CreateVersionRequest.notes`) e chave por intenção; resultado incerto com mesma chave; falha de carregamento com "Tentar de novo"; aviso de teto; descarte com confirmação (FR-005, clarify)
- [x] T068 [P] [US4] Teste em `frontend/src/engineering/ui/SpecificationVersionScreen.revision.test.tsx`: "Criar revisão" em versão aprovada ou obsoleta (nunca num rascunho, porque só existe um rascunho aberto por variante) cria versão com origem "Revisão" e navega para ela; ausente com variante arquivada ou rascunho aberto, com a nota; rascunho com referência inativa copiada mostra "(inativo)" (FR-006, US4 cenário 3)

### Implementação

- [x] T069 [US4] Implementar os carregadores do diálogo de cópia em `frontend/src/engineering/application/referenceThunks.ts` (estado local do diálogo; resultados devolvidos pelo thunk sem gravar no store) (passa T066)
- [x] T070 [US4] Criar `frontend/src/engineering/ui/CopyVersionDialog.tsx` e a ação "Copiar de outra variante" em `frontend/src/engineering/ui/SpecificationScreen.tsx` (passa T067)
- [x] T071 [US4] Ligar "Criar revisão" em `frontend/src/engineering/ui/SpecificationVersionScreen.tsx` reutilizando `CreateVersionDialog` com `sourceVersionId` (passa T068)

---

## Phase 7: User Story 5 - Perfis, sessão, troca de loja e documentação (Priority: P2)

**Goal**: FR-001, FR-017, FR-021, FR-022; isolamento de tenant.

### Testes (escrever primeiro; devem falhar)

- [x] T072 [P] [US5] Teste em `frontend/src/engineering/ui/rolePermissions.test.tsx`: owner e production_manager com todas as ações; auditor só leitura (nenhum botão de criação, edição, aprovação, obsolescência ou exclusão em ficha e versão); catalog_manager sem coluna "Ficha técnica" e com `AccessDenied` nas rotas, sem consulta de engenharia (FR-001; US5 cenários 1–3)
- [x] T073 [P] [US5] Teste em `frontend/src/engineering/ui/SpecificationScreen.tenantSwitch.test.tsx` e `frontend/src/engineering/ui/SpecificationVersionScreen.tenantSwitch.test.tsx`: consultas lentas e troca de loja → volta a `/produtos`, respostas antigas descartadas, nenhum dado da loja anterior (`twoStores`) (FR-017, SC-006)
- [x] T074 [P] [US5] Teste em `frontend/src/engineering/ui/SpecificationScreen.session.test.tsx`: sessão encerrada limpa os dados de engenharia; `401` volta ao login sem repetir escrita (FR-016, FR-017)

### Implementação

- [x] T075 [US5] Ajustar `SpecificationScreen.tsx`, `SpecificationVersionScreen.tsx` e `specificationSelectors.ts` em `frontend/src/engineering/` até T072–T074 passarem: ações condicionadas a `selectCanManageSpecifications`, saída para `/produtos` após troca de loja e reset em fim de sessão (sem mudar comportamento das histórias anteriores)
- [x] T076 [US5] Atualizar `docs/frontend_admin_plano.md`: seção "Evidências da etapa 11" (entregas, rotas, decisões, gates com resultados reais) e item 4 de "Pontos a resolver" marcado como resolvido pelo Ciclo 23 do backend; não marcar a etapa como concluída (FR-022)

---

## Phase 8: Polish & Cross-Cutting Concerns

- [x] T077 [P] Teste de não regressão em `frontend/src/catalog/ui/ProductDetailScreen.specification.test.tsx` (ampliar): variante sem ficha continua com preço, estoque e ativação inalterados; nenhuma consulta de engenharia sem `engineering.read` (FR-020, SC-007)
- [x] T078 Varredura em `frontend/src/engineering` (fora de testes): nenhum `console.`, `Number(`, `parseFloat`, `parseInt`, `toFixed` ou `Intl.NumberFormat` (plan › Constraints)
- [x] T079 Revisão de 320 px por inspeção das tabelas (`data-label` em todas as células) e diálogos (FR-023)
- [x] T080 Rodar os gates de `frontend/AGENTS.md` (incluindo `engineering.ts` no `git ls-files`; arquivo novo marcado com `git add -N`, sem commit) e registrar os resultados em "Evidências da etapa 11"
- [x] T081 Executar o roteiro de [quickstart.md](quickstart.md) contra o backend local, se disponível (credenciais em `/tmp/claude-1000/s/434201998448/scratchpad/val10/contas.json`, fora do repositório; nunca registrá-las), e registrar o resultado por linha em "Evidências da etapa 11"; se o backend não puder subir, registrar o bloqueio

---

## Dependencies & Execution Order

- Setup (T001–T002) → Foundational (T003–T025) → US1 (T026–T038) → US2 (T039–T059) → US3
  (T060–T065) → US4 (T066–T071) → US5 (T072–T076) → Polish (T077–T081).
- US2 depende das telas da US1; US3 depende do rascunho da US2; US4 reutiliza o diálogo de
  criação da US2; US5 verifica todas.
- Dentro de cada fase: testes [P] juntos → implementação na ordem listada.

## Parallel Example: User Story 2

```text
T039, T040, T041, T042, T043, T044, T045, T046, T047, T048, T049  (testes, arquivos distintos)
T050, T052 (domínio) → T051 → T053 → T054 → T055 → T056; T057 e T058 em paralelo → T059
```

## Implementation Strategy

1. MVP: Setup + Foundational + US1 (consulta). Validar com dados criados pela API.
2. US2 + US3: jornada de fabricação até a aprovação (gate de entrega, jornada 2).
3. US4: revisão e cópia.
4. US5 + Polish: perfis, troca de loja, documentação, gates e roteiro manual.

## Phase 9: Convergence

- [x] T082 [US3] Mostrar na confirmação de aprovar o número de edição do conteúdo salvo ("Número de edição do conteúdo salvo: {n}") in frontend/src/engineering/ui/SpecificationVersionScreen.tsx per spec.md FR-012 (missing-behavior)
- [x] T083 [US3] Ocultar "Aprovar" quando a variante está arquivada (com a nota "Variante arquivada não recebe aprovação.") in frontend/src/engineering/ui/SpecificationVersionScreen.tsx per spec.md Edge Cases (missing-behavior)
