---

description: "Tarefas da etapa 8 — matérias-primas"
---

# Tasks: Matérias-primas — categorias de material, materiais e conversões de unidade

**Input**: Design documents from `specs/006-materias-primas/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: obrigatórios (constituição, Princípios VI e VIII). Em cada história, os testes vêm antes
da implementação e precisam falhar antes dela.

**Organization**: tarefas agrupadas por história de usuário (spec.md).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência pendente)
- **[Story]**: história atendida (US1…US6)
- Caminhos relativos à raiz do repositório; comandos `npm` executados em `frontend/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: tipos gerados do contrato de matérias-primas (research R1, FR-024)

- [X] T001 Acrescentar `openapi-typescript ../docs/openapi-admin-materials.yaml -o src/api/generated/materials.ts` ao script `api:generate` de frontend/package.json, rodar `npm run api:generate` e conferir que só `frontend/src/api/generated/materials.ts` é criado (identity, catalog e inventory sem diff)
- [X] T002 [P] Incluir `src/api/generated/materials.ts` no passo `git ls-files --error-unmatch` de .github/workflows/frontend.yml
- [X] T003 [P] Incluir `src/api/generated/materials.ts` no bloco de validação de frontend/AGENTS.md (mesmo comando `git ls-files --error-unmatch`)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: domínio base, portas, slices registrados, permissões e navegação

**⚠️ CRITICAL**: nenhuma história começa antes desta fase

- [X] T004 [P] Escrever testes de frontend/src/materials/domain/unit.test.ts: `isUnitCode` (sete códigos; recusa outros), `UNIT_LABELS`, `UNIT_SYMBOLS`, `DIMENSION_LABELS` e `unitsByDimension` (ordem count, mass, length, volume; dimensões sem unidade omitidas) conforme data-model.md `Unit.code`, `Unit.dimension`
- [X] T005 [P] Escrever testes de frontend/src/materials/domain/materialsPagination.test.ts: constantes de página, `parseMaterialStatusParam` (`ativo`, `inativo`, ausente, desconhecido → `normalized`), `materialsHref` (sem parâmetros na página 1 e em "Todos"), `materialCategoriesHref`, `materialHref` (codifica o id)
- [X] T006 [P] Implementar frontend/src/materials/domain/unit.ts para passar T004 (data-model.md `Unit.code`, `Unit.dimension`; rótulos de research R3)
- [X] T007 [P] Implementar frontend/src/materials/domain/materialsPagination.ts para passar T005, reutilizando `parsePageParam`/`pageOffset`/`hasNextPage` de frontend/src/catalog/domain/listPagination.ts (research R2, R9)
- [X] T008 Criar frontend/src/materials/application/ports.ts com `MaterialCategoryGateway`, `MaterialGateway`, `MaterialCategoryDeps`, `MaterialDeps`, `MaterialsDeps` e `MaterialPageRequest` conforme contracts/materials-gateways.md, reexportando `Result`/`PageRequest` do catálogo; criar os tipos mínimos `MaterialCategory` (frontend/src/materials/domain/materialCategory.ts), `Material`/`MaterialStatus`/`MaterialDetails` (frontend/src/materials/domain/material.ts) e `Conversion` (frontend/src/materials/domain/conversion.ts) conforme data-model.md `MaterialCategory.id`, `MaterialCategory.name`, `Material.baseUnit`, `Material.status`, `Conversion.factorToBase`
- [X] T009 Criar frontend/src/materials/application/materialsThunk.ts com `createMaterialCategoryThunk` e `createMaterialThunk` sobre `catalogThunkCreator`, reexportando `settle` e `DISCARDED` (research R2)
- [X] T010 [P] Criar os fakes frontend/src/materials/application/testing/fakeMaterialCategoryGateway.ts e frontend/src/materials/application/testing/fakeMaterialGateway.ts (respostas programáveis por método, registro das chamadas, todos os métodos das portas), no padrão de frontend/src/inventory/application/testing/fakeStockGateway.ts
- [X] T011 [P] Escrever testes de frontend/src/materials/state/materialSelectors.test.ts: `selectCanReadMaterials` (`materials.read`) e `selectCanManageMaterials` (`materials.manage`) com membership ausente, com e sem cada permissão
- [X] T012 [P] Escrever testes de frontend/src/materials/state/materialCategoriesSlice.test.ts e frontend/src/materials/state/materialsSlice.test.ts só para o estado inicial, `tenantContextReset` (`switch` liga `firstPageRequired` e, em `materials`, `listRequired`; `lost` não liga), `sessionEnded` e as ações `materialCategoriesFirstPageApplied`, `materialsFirstPageApplied`, `materialListApplied` (data-model.md, Estado)
- [X] T013 Implementar frontend/src/materials/state/materialSelectors.ts, frontend/src/materials/state/materialCategoriesSlice.ts e frontend/src/materials/state/materialsSlice.ts (só estado inicial, limpeza e ações de T012) para passar T011 e T012
- [X] T014 Registrar `materialCategoriesSlice` e `materialsSlice` em `combineSlices` em frontend/src/store/store.ts, com teste em frontend/src/store/store.test.tsx de que os dois slices existem (a limpeza na troca de loja é coberta por T012); as portas entram em `StoreDeps` e `makeStore` em T022 (categorias) e T034 (materiais)
- [X] T015 [P] Escrever teste em frontend/src/identity/domain/navigation.test.ts: área "Materiais" (`/materiais`, `materials.read`) aparece depois de "Produtos" só com a permissão e fica ativa em `/materiais/categorias` e `/materiais/{id}`
- [X] T016 Acrescentar a área "Materiais" a `ADMIN_AREAS` em frontend/src/identity/domain/navigation.ts para passar T015 (contracts/ui-materials.md, Navegação)
- [X] T017 [P] Criar frontend/src/materials/ui/materialsRoute.ts (reexporta os endereços de T007) e frontend/src/materials/ui/materialsStyles.ts (só composição de estilos existentes do catálogo e de shared/ui; nenhuma classe CSS nova)

**Checkpoint**: domínio base, portas, slices vazios registrados e navegação prontos

---

## Phase 3: User Story 1 - Manter as categorias de material (Priority: P1) 🎯 MVP

**Goal**: listar, criar, renomear e excluir categorias de material em `/materiais/categorias`

**Independent Test**: criar "Tecidos", renomear, recusar "tecidos" repetido e excluir categoria sem materiais (spec US1)

### Tests for User Story 1

- [X] T018 [P] [US1] Testes de frontend/src/materials/domain/materialCategory.test.ts: `validateMaterialCategoryDraft` (vazio, só espaços → `required`; 101 caracteres após `trim` → `too_long`; 100 aceito) e `toMaterialCategoryInput` (remove espaços das pontas) conforme data-model.md `MaterialCategoryDraft.name`
- [X] T019 [P] [US1] Testes de frontend/src/materials/infrastructure/httpMaterialCategoryGateway.test.ts com `fetch` simulado: `list` envia `limit`/`offset` e valida o corpo (item inválido → `unexpected`); `create` `201` devolve a categoria; `rename` `200`; `remove` `204`; mapeamento 401/403/404/409/422/503 por operação e status não documentado → `unexpected`; falha de rede → `network` (contracts/materials-gateways.md)
- [X] T020 [P] [US1] Testes de frontend/src/materials/application/materialCategoryThunks.test.ts e dos casos de categorias em frontend/src/materials/state/materialCategoriesSlice.test.ts: `loadMaterialCategoryPage` (página e deslocamento), `loadMaterialCategoryIndex` (para em página incompleta; 10 páginas cheias → `truncated`; research R6), mutações sem repetição, descarte por troca de loja (`settle`), `requestId` antigo ignorado
- [X] T021 [P] [US1] Testes de UI em frontend/src/materials/ui/MaterialCategoriesScreen.test.tsx, frontend/src/materials/ui/MaterialCategoryFormDialog.test.tsx e frontend/src/materials/ui/DeleteMaterialCategoryDialog.test.tsx: lista com carregando/vazio/falha com nova tentativa, paginação no endereço, criar e renomear com sucesso anunciado, erros por campo ("Informe o nome.", "Use no máximo 100 caracteres."), `409` "Já existe uma categoria de material com esse nome." junto ao campo, `404` com recarga, exclusão com confirmação, `409` "Só é possível excluir categorias sem materiais.", voltar uma página quando a atual esvazia, envio único com formulário ocupado, dados mantidos em erro (contracts/ui-materials.md)

### Implementation for User Story 1

- [X] T022 [US1] Implementar `validateMaterialCategoryDraft`/`toMaterialCategoryInput` em frontend/src/materials/domain/materialCategory.ts (data-model.md `MaterialCategoryDraft.name`), `isMaterialCategoryDto`/`toMaterialCategory` em frontend/src/materials/infrastructure/materialDto.ts e frontend/src/materials/infrastructure/httpMaterialCategoryGateway.ts; acrescentar `MaterialCategoryDeps` a `StoreDeps` e `materialCategoryGateway: deps.materialCategoryGateway ?? createHttpMaterialCategoryGateway(http)` em `makeStore` (frontend/src/store/store.ts) — passa T018 e T019
- [X] T023 [US1] Implementar frontend/src/materials/application/materialCategoryThunks.ts e os casos de `materialCategoriesSlice` (página e índice) para passar T020
- [X] T024 [US1] Implementar as mensagens de categorias em frontend/src/materials/ui/materialMessages.ts (textos de contracts/ui-materials.md; reutiliza `commonMutationMessage`/`general` do catálogo)
- [X] T025 [US1] Implementar frontend/src/materials/ui/MaterialCategoryTable.tsx, frontend/src/materials/ui/MaterialCategoryFormDialog.tsx (com `useUnsavedChanges`), frontend/src/materials/ui/DeleteMaterialCategoryDialog.tsx e frontend/src/materials/ui/MaterialCategoriesScreen.tsx para passar T021
- [X] T026 [US1] Criar a rota frontend/src/app/(painel)/materiais/categorias/page.tsx (Server Component com `<Suspense>`, como frontend/src/app/(painel)/categorias/page.tsx), depois de consultar node_modules/next/dist/docs/ sobre rotas dinâmicas e `useSearchParams`

**Checkpoint**: categorias de material funcionam sozinhas

---

## Phase 4: User Story 2 - Cadastrar e editar materiais com unidade-base (Priority: P1)

**Goal**: lista filtrável em `/materiais`, criação com unidade-base imutável, página do material e edição de nome e categoria

**Independent Test**: criar "Tecido algodão" em metros, conferir na lista, abrir a página e editar o nome (spec US2)

### Tests for User Story 2

- [X] T027 [P] [US2] Testes de frontend/src/materials/domain/material.test.ts: `validateMaterialDraft` em `create` e `edit` (nome vazio/201 caracteres, categoria e unidade-base ausentes; `baseUnit` ignorado em `edit`), `toMaterialCreateInput`, `toMaterialUpdateInput` sem unidade-base, `draftFromMaterial`, `isMaterialDraftDirty`, `isMaterialId`, `nextStatus` conforme data-model.md `MaterialDraft.name`, `MaterialDraft.categoryId`, `MaterialDraft.baseUnit`, `Material.status`
- [X] T028 [P] [US2] Testes de frontend/src/materials/infrastructure/httpMaterialGateway.test.ts para `listUnits`, `list` (`status` omitido quando `null`), `get` (id diferente do pedido → `unexpected`; conversão com `base_unit` diferente → `unexpected`), `create` (`201`, corpo com `name`, `category_id`, `base_unit`; `404` → `not_found`) e `update` (`200`; corpo só com `name` e `category_id`) e validação de `materialDto` (código, dimensão, estado e fator fora do padrão → `unexpected`) conforme contracts/materials-gateways.md
- [X] T029 [P] [US2] Testes de frontend/src/materials/application/materialThunks.test.ts e dos casos correspondentes em frontend/src/materials/state/materialsSlice.test.ts: `loadMaterialUnits`, `loadMaterialPage({ page, status })`, `loadMaterial({ id })`, `createMaterial`, `updateMaterial` (substitui `current.details` quando o id coincide), descarte por troca de loja e `requestId` antigo ignorado
- [X] T030 [P] [US2] Testes de UI em frontend/src/materials/ui/MaterialsScreen.test.tsx e frontend/src/materials/ui/MaterialFormDialog.test.tsx: tabela (nome com link, categoria, unidade-base, estado), filtro "Todos/Ativos/Inativos" no endereço e volta à página 1, parâmetros inválidos corrigidos, vazio com e sem filtro, falha com nova tentativa, link "Categorias de material", criação com unidade-base agrupada por dimensão e dica de imutabilidade, sem categorias → aviso com link, índice `truncated` → aviso, falha das unidades bloqueia salvar, navegação para `/materiais/{id}` após criar, `404` de categoria junto ao campo com recarga do índice, erros por campo, envio único (contracts/ui-materials.md)
- [X] T031 [P] [US2] Testes de UI em frontend/src/materials/ui/MaterialDetailScreen.test.tsx: dados do material (categoria, unidade-base, estado), "Voltar aos materiais", id inválido sem consulta e `404`/`403` → "Este material não está disponível.", falha com nova tentativa, edição (unidade-base só leitura, sucesso "Material atualizado.", `PUT` sem `base_unit`; `404` na edição recarrega índice e material e, se o material sumiu, mostra "Este material não está disponível."; material inativo continua editável)

### Implementation for User Story 2

- [X] T032 [US2] Implementar as regras de rascunho em frontend/src/materials/domain/material.ts para passar T027 (data-model.md `MaterialDraft.name`, `MaterialDraft.categoryId`, `MaterialDraft.baseUnit`)
- [X] T033 [US2] Implementar em frontend/src/materials/infrastructure/materialDto.ts os validadores de `Unit`, `Material`, `Conversion` (padrão do fator, data-model.md `Conversion.factorToBase`) e `MaterialDetails`
- [X] T034 [US2] Implementar `listUnits`, `list`, `get`, `create` e `update` em frontend/src/materials/infrastructure/httpMaterialGateway.ts (com `setStatus`, `addConversion` e `removeConversion` devolvendo `unexpected` até US3/US4) e acrescentar `MaterialDeps` a `StoreDeps` e `materialGateway: deps.materialGateway ?? createHttpMaterialGateway(http)` em `makeStore` (frontend/src/store/store.ts) para passar T028
- [X] T035 [US2] Implementar os thunks de T029 em frontend/src/materials/application/materialThunks.ts e os casos de `materialsSlice` (unidades, página, material aberto) e `selectMaterialUnits`/`selectMaterialPage`/`selectCurrentMaterial`/`selectMaterialListRequired` em frontend/src/materials/state/materialSelectors.ts
- [X] T036 [US2] Acrescentar as mensagens de materiais a frontend/src/materials/ui/materialMessages.ts (consulta, salvar, categoria indisponível, material indisponível)
- [X] T037 [US2] Implementar frontend/src/materials/ui/MaterialStatusFilter.tsx, frontend/src/materials/ui/MaterialTable.tsx, frontend/src/materials/ui/MaterialFormDialog.tsx (com `useUnsavedChanges`) e frontend/src/materials/ui/MaterialsScreen.tsx para passar T030
- [X] T038 [US2] Implementar frontend/src/materials/ui/MaterialDetailScreen.tsx (dados, edição, região de status; saída para `/materiais` após troca de loja fora da verificação de permissão, como `useLeaveAfterTenantSwitch` de frontend/src/inventory/ui/VariantStockScreen.tsx) para passar T031
- [X] T039 [US2] Criar as rotas frontend/src/app/(painel)/materiais/page.tsx e frontend/src/app/(painel)/materiais/[materialId]/page.tsx (Server Components com `<Suspense>`, como as rotas de produtos)

**Checkpoint**: US1 e US2 funcionam de forma independente

---

## Phase 5: User Story 3 - Ativar e inativar materiais (Priority: P2)

**Goal**: inativar e reativar com confirmação na página do material

**Independent Test**: inativar um material ativo, conferir "Inativo" na página e no filtro, reativar (spec US3)

### Tests for User Story 3

- [X] T040 [P] [US3] Testes de `setStatus` em frontend/src/materials/infrastructure/httpMaterialGateway.test.ts (`PUT .../status` com `{ status }`, `200` com `MaterialDetails`, `404`, `503`, status não documentado → `unexpected`) e de `changeMaterialStatus` em frontend/src/materials/application/materialThunks.test.ts/frontend/src/materials/state/materialsSlice.test.ts (substitui o material aberto e o item da página)
- [X] T041 [P] [US3] Testes de UI em frontend/src/materials/ui/MaterialStatusDialog.test.tsx e frontend/src/materials/ui/MaterialDetailScreen.status.test.tsx: "Inativar"/"Reativar" só com `materials.manage`, textos de confirmação, sucesso anunciado ("Material inativado."/"Material reativado."), `404` → "Este material não está disponível.", resultado incerto sem repetição e estado anterior mantido (contracts/ui-materials.md, `MaterialStatusDialog`)

### Implementation for User Story 3

- [X] T042 [US3] Implementar `setStatus` em frontend/src/materials/infrastructure/httpMaterialGateway.ts, `changeMaterialStatus` em frontend/src/materials/application/materialThunks.ts e o caso em frontend/src/materials/state/materialsSlice.ts para passar T040 (data-model.md `Material.status`)
- [X] T043 [US3] Implementar frontend/src/materials/ui/MaterialStatusDialog.tsx, as mensagens de estado em frontend/src/materials/ui/materialMessages.ts e as ações em frontend/src/materials/ui/MaterialDetailScreen.tsx para passar T041

**Checkpoint**: estado do material controlável pela página

---

## Phase 6: User Story 4 - Habilitar e remover conversões de unidade (Priority: P2)

**Goal**: seção "Unidades e conversões" com fator exato, habilitação de unidade compatível e remoção com conflito explicado

**Independent Test**: num material em metros, habilitar "cm" ("1 cm = 0,01 m"), remover, e ver a mensagem de conversão em uso (spec US4)

### Tests for User Story 4

- [X] T044 [P] [US4] Testes de frontend/src/materials/domain/conversion.test.ts: `isFactorText`; `formatDecimalText` ("1000" → "1.000", "0.01" → "0,01", "0.010000" → "0,01", "1.000000" → "1", "1234567.123456" → "1.234.567,123456", 20 dígitos sem perda); `describeConversion` ("1 cm = 0,01 m", "1 kg = 1.000 g"); `sortConversions` (base primeiro); `compatibleUnits` (mesma dimensão, sem as habilitadas, nunca a base; `unit` sem compatíveis); `isRemovable` conforme data-model.md `Conversion.unitCode`, `Conversion.baseUnit`, `Conversion.factorToBase` e research R4; garantir por teste de código-fonte ou revisão que o módulo não usa `Number(`, `parseFloat`, `toFixed` nem `Intl.NumberFormat`
- [X] T045 [P] [US4] Testes de `addConversion` (`POST` com `{ unit_code }` apenas, `201` com `Conversion` válida, `404`/`409`/`422`) e `removeConversion` (`DELETE` com `unit_code` no caminho, `204`, `404`/`409`) em frontend/src/materials/infrastructure/httpMaterialGateway.test.ts, e de `enableConversion`/`removeConversion` em frontend/src/materials/application/materialThunks.test.ts e frontend/src/materials/state/materialsSlice.test.ts (anexa e retira conversão do material aberto; `selectCompatibleUnits`)
- [X] T046 [P] [US4] Testes de UI em frontend/src/materials/ui/MaterialConversionsSection.test.tsx, frontend/src/materials/ui/EnableConversionDialog.test.tsx e frontend/src/materials/ui/RemoveConversionDialog.test.tsx: base marcada sem "Remover", fatores exibidos, "Habilitar unidade" só com compatíveis e `materials.manage`, texto "Não há outras unidades compatíveis com a unidade-base.", falha das unidades com nova tentativa, envio só do código, `409`/`422` da habilitação com nova consulta do material, remoção com confirmação, `409` "Esta unidade não pode ser removida: ela é a unidade-base ou já foi usada em movimentos de estoque ou em fichas técnicas." mantendo a conversão, incerto sem repetição, leitura sem ações, material inativo com as mesmas ações de conversão (spec Edge Cases) (contracts/ui-materials.md)

### Implementation for User Story 4

- [X] T047 [US4] Implementar frontend/src/materials/domain/conversion.ts para passar T044 (data-model.md `Conversion.unitCode`, `Conversion.baseUnit`, `Conversion.factorToBase`)
- [X] T048 [US4] Implementar `addConversion`/`removeConversion` em frontend/src/materials/infrastructure/httpMaterialGateway.ts, `enableConversion`/`removeConversion` em frontend/src/materials/application/materialThunks.ts, os casos em frontend/src/materials/state/materialsSlice.ts e `selectCompatibleUnits` em frontend/src/materials/state/materialSelectors.ts para passar T045
- [X] T049 [US4] Implementar frontend/src/materials/ui/MaterialConversionsSection.tsx, frontend/src/materials/ui/EnableConversionDialog.tsx, frontend/src/materials/ui/RemoveConversionDialog.tsx, as mensagens em frontend/src/materials/ui/materialMessages.ts e a seção em frontend/src/materials/ui/MaterialDetailScreen.tsx para passar T046

**Checkpoint**: aceite "conflitos de conversão em uso são exibidos" coberto

---

## Phase 7: User Story 5 - Perfis, navegação, sessão e troca de loja (Priority: P2)

**Goal**: permissões, isolamento de loja e sessão nas três telas

**Independent Test**: auditor sem ações de escrita; perfil sem `materials.read` sem área; troca de loja com consulta lenta (spec US5)

### Tests for User Story 5

- [X] T050 [P] [US5] Testes de leitura e permissão em frontend/src/materials/ui/MaterialsScreen.readonly.test.tsx, frontend/src/materials/ui/MaterialCategoriesScreen.readonly.test.tsx e frontend/src/materials/ui/MaterialDetailScreen.readonly.test.tsx: com só `materials.read`, nenhuma ação de escrita; sem `materials.read`, "Você não tem permissão para acessar esta área." e nenhuma chamada aos gateways; `403` numa escrita mantém os dados e mostra "Você não tem permissão para esta ação."
- [X] T051 [P] [US5] Testes de troca de loja em frontend/src/materials/ui/MaterialsScreen.tenantSwitch.test.tsx, frontend/src/materials/ui/MaterialCategoriesScreen.tenantSwitch.test.tsx e frontend/src/materials/ui/MaterialDetailScreen.tenantSwitch.test.tsx: respostas atrasadas descartadas, listas voltam à página 1, página do material volta a `/materiais` inclusive quando a nova loja não tem `materials.read`
- [X] T052 [P] [US5] Testes de sessão e alterações não salvas em frontend/src/materials/ui/MaterialDetailScreen.session.test.tsx: `401` com renovação recusada volta ao login; escrita não repetida após `401`; formulário alterado pede confirmação ao fechar, navegar e trocar de loja
- [X] T053 [P] [US5] Testes por papel em frontend/src/materials/ui/rolePermissions.test.tsx: `materials_manager` com escrita; `inventory_manager`, `auditor`, `procurement_manager` e `production_manager` só leitura; `catalog_manager` sem área (permissões da sessão, ADR-003/ADR-007), no padrão de frontend/src/inventory/ui/rolePermissions.test.tsx

### Implementation for User Story 5

- [X] T054 [US5] Ajustar frontend/src/materials/ui/MaterialsScreen.tsx, frontend/src/materials/ui/MaterialCategoriesScreen.tsx e frontend/src/materials/ui/MaterialDetailScreen.tsx (verificação de permissão, `firstPageRequired`, `listRequired`, bloqueio durante a troca) até T050–T053 passarem

**Checkpoint**: todas as histórias funcionais completas

---

## Phase 8: User Story 6 - Contrato, analisador de quantidade e documentação (Priority: P3)

**Goal**: analisador de quantidade antecipado (FR-026), tipos verificados e evidências no plano

**Independent Test**: testes do analisador; geração de tipos sem diff; seção de evidências no plano (spec US6)

### Tests for User Story 6

- [X] T055 [P] [US6] Testes de frontend/src/materials/domain/materialQuantity.test.ts: `positive` ("1,5" → "1.5", "0,000001" → "0.000001", "1.234,567891" → "1234.567891", "10" → "10"; "-2" → `negative`; "0" e "0,000" → `zero`; "1,1234567" → `too_many_decimals`; "abc" → `invalid`; "" → `required`; "1.234" → `ambiguous_dot`; 13 dígitos → `too_large`) e `signed` ("-2,25" e "−2,25" → "-2.25", "+5" → "5", "-0" → `zero`); todo resultado casa com `MATERIAL_QUANTITY_PATTERN` (data-model.md, Quantidade de material; research R5)

### Implementation for User Story 6

- [X] T056 [US6] Implementar frontend/src/materials/domain/materialQuantity.ts sobre `parseDecimalInput` de frontend/src/shared/domain/decimalInput.ts para passar T055, sem `Number(`, `parseFloat` ou `toFixed`
- [X] T057 [US6] Acrescentar "### Evidências da etapa 8" a docs/frontend_admin_plano.md: entregas, rotas, o ajuste do aceite (fatores exibidos de forma exata; analisador testado; envio de quantidades nas etapas 9 e 11), gates executados e o roteiro de quickstart.md; não marcar a etapa como concluída antes do aceite do lojista (FR-025)

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T058 Conferir 320 px sem rolagem horizontal e acessibilidade (rótulos, `aria-busy`, erros associados aos campos, região de status, foco de volta ao gatilho) nas três telas e diálogos, ajustando frontend/src/materials/ui/
- [X] T059 Conferir que nenhum módulo de frontend/src/materials/ usa `console`, `Number(`, `parseFloat`, `parseInt`, `toFixed` ou `Intl.NumberFormat` e que nenhum teste localiza elementos por classe CSS; conferir a separação de domínio (FR-022): `materials` não lê nem altera os slices de catálogo, preço ou estoque, e nenhuma tela da etapa exibe saldo, movimento, custo ou ficha técnica
- [X] T060 Rodar `npm run format` e, em frontend/, os gates de quickstart.md: `npm ci`, `npm run lint`, `npm run format:check`, `npm test`, `npm run api:generate`, `git ls-files --error-unmatch` dos quatro tipos gerados, `git diff --exit-code -- src/api/generated` e `npm run build` (rotas `/materiais`, `/materiais/categorias`, `/materiais/[materialId]` listadas)
- [X] T061 Executar o roteiro de specs/006-materias-primas/quickstart.md contra o backend local quando disponível e registrar o resultado em docs/frontend_admin_plano.md (seção da etapa 8); se o backend não estiver disponível, registrar o bloqueio — executado em 18/12/2026: 19 de 19 linhas (sufixo QA81468), depois de corrigir os defeitos D16 e D17 encontrados na primeira execução; resultado no plano do Admin

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências.
- **Foundational (Phase 2)**: depende de T001 (tipos gerados); bloqueia todas as histórias.
- **US1 (Phase 3)**: depende da Phase 2.
- **US2 (Phase 4)**: depende da Phase 2; o formulário usa o índice de categorias de US1 (T020/T023) — fazer depois de US1.
- **US3 (Phase 5)** e **US4 (Phase 6)**: dependem de US2 (página do material e gateway).
- **US5 (Phase 7)**: depende de US1–US4 (cobre as três telas).
- **US6 (Phase 8)**: T055/T056 dependem só da Phase 2; T057 depende do fim da implementação.
- **Polish (Phase 9)**: depois de todas as histórias.

### Within Each User Story

- Testes primeiro e falhando; domínio → infraestrutura → thunks/slice → mensagens → UI → rota.

### Parallel Opportunities

- T002 e T003; T004/T005 e T006/T007; T010, T011, T012, T015, T017.
- Em cada história, as tarefas de teste marcadas [P] (arquivos distintos).
- T055/T056 (analisador) podem rodar em paralelo a US1–US5.

---

## Parallel Example: User Story 4

```text
Task: "T044 Testes de conversion.test.ts"
Task: "T045 Testes de gateway/thunks/slice de conversões"
Task: "T046 Testes de UI da seção e dos diálogos de conversão"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Phase 1 e Phase 2.
2. US1 (categorias de material) e validação isolada.

### Incremental Delivery

1. US1 → US2 (materiais) → US3 (estado) → US4 (conversões) → US5 (perfis e loja) → US6 (analisador e documentação) → Polish.
2. Cada checkpoint mantém `npm test` verde.
