---

description: "Lista de tarefas da Etapa 4 — Categorias do catálogo"
---

# Tasks: Categorias do catálogo — listagem, criação, edição com categoria pai e exclusão

**Input**: Design documents from `specs/002-categorias-catalogo/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Tests are MANDATORY (constitution, Principles VI and VIII - TDD): every user story includes test tasks that are written first and must fail before implementation.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1…US5)
- Include exact file paths in descriptions

## Path Conventions

- Aplicação web única em `frontend/` (ver [plan.md → Project Structure](plan.md#project-structure)).
- Testes ficam ao lado dos módulos (`*.test.ts` / `*.test.tsx`), conforme o padrão existente.
- Testes de componentes começam com `// @vitest-environment jsdom`; os demais usam o ambiente
  `node` padrão. Componentes usam `renderWithStore` (`frontend/src/test/renderWithStore.tsx`) com
  gateways falsos e `vi.mock('next/navigation', …)`, como em `SessionGate.test.tsx`.
- Comandos rodam a partir de `frontend/`. Antes de escrever código Next, consultar
  `frontend/node_modules/next/dist/docs/`; antes de slices/thunks, consultar
  `frontend/node_modules/@reduxjs/toolkit/skills/` (AGENTS.md).
- Cada tarefa de teste deve ser executada e **falhar** antes da tarefa de implementação
  correspondente; depois, rodar de novo até passar.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: confirmar a linha de base antes de alterar o código

- [X] T001 Em `frontend/`, executar `npm ci`, `npm test`, `npm run lint` e `npm run api:generate` e confirmar que tudo passa e que `git diff --exit-code src/api/generated` não mostra diferença; confirmar em `frontend/src/api/generated/catalog.ts` os caminhos `/api/v1/admin/catalog/categories` e `/api/v1/admin/catalog/categories/{category_id}` (GET, POST, PUT, DELETE) usados pelo gateway

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: domínio, porta, gateway, estado, composição e componentes compartilhados usados por todas as histórias

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

### Domínio (puro)

- [X] T002 [P] Escrever testes de `parsePageParam`, `pageOffset`, `hasNextPage` e `pageAfterDelete` (ausente → 1; `"abc"`, `"0"`, `"-1"`, `"1.5"`, `"01"` → página 1 com `normalized: true`; `"3"` → 3; offset `(N-1)*25`; próxima só com 25 itens; página vazia com N > 1 volta a N-1) em `frontend/src/catalog/domain/categoryPagination.test.ts`, conforme `data-model.md` → Paginação
- [X] T003 Implementar as constantes `data-model.md` Paginação `CATEGORY_PAGE_SIZE`, Índice de categorias `INDEX_PAGE_SIZE` e `INDEX_MAX_PAGES` e as funções `parsePageParam`, `pageOffset`, `hasNextPage` e `pageAfterDelete` (mesma seção) em `frontend/src/catalog/domain/categoryPagination.ts`
- [X] T004 [P] Escrever testes de `validateCategoryDraft` (nome vazio ou só espaços → `required`), `toCreateInput` (slug em branco → `null`; pai `null` ou id), `toUpdateInput` (pai sempre presente, inclusive `null`; slug em branco ou igual ao original → `null`), `draftFromCategory`, `isDraftDirty` e `isUncertain` (`network`/`unexpected`) em `frontend/src/catalog/domain/category.test.ts`
- [X] T005 Implementar os tipos `Category` (`data-model.md` `Category.id`, `Category.name`, `Category.slug`, `Category.parentId`), `CategoryDraft` (`data-model.md` `CategoryDraft.name`, `CategoryDraft.slug`, `CategoryDraft.parentId`), `CatalogError` (`data-model.md` `CatalogError.kind`) e as transformações testadas em T004 em `frontend/src/catalog/domain/category.ts`, sem dependência de React, Next, Redux ou HTTP
- [X] T006 [P] Escrever testes de `descendantIds` (filhos transitivos; dados com ciclo não entram em laço), `parentOptions` (exclui a categoria editada e descendentes; inclui o pai atual fora do índice com `name: null`; ordena por nome `pt-BR`), `filterParentOptions` (ignora maiúsculas e acentos; mantém a opção selecionada) e `parentLabel` (`none`, `named`, `unknown`) em `frontend/src/catalog/domain/categoryHierarchy.test.ts`
- [X] T007 Implementar `descendantIds`, `parentOptions`, `filterParentOptions`, `parentLabel` e o tipo `ParentOption` em `frontend/src/catalog/domain/categoryHierarchy.ts`, usando `data-model.md` `Category.parentId` como única relação pai/filho

### Porta e infraestrutura

- [X] T008 Definir `Result<T>`, `CategoryInput` (`name`, `slug: string | null`, `parentId: string | null`), `CategoryGateway` (`list`, `create`, `update`, `remove`) e `CatalogDeps` (`categoryGateway`, `requestScope` reaproveitando `RequestScope` de `frontend/src/identity/application/ports.ts`) em `frontend/src/catalog/application/ports.ts`, conforme `contracts/category-gateway.md`
- [X] T009 [P] Escrever testes do gateway HTTP com `fetch` falso em `frontend/src/catalog/infrastructure/httpCategoryGateway.test.ts`: cada status documentado por operação → `kind` da tabela em `data-model.md` → CatalogError (incluindo `503` → `unavailable`), `500` → `unexpected`, `TypeError` → `network`, corpo inválido → `unexpected`; método, caminho, `limit`/`offset` e corpo snake_case corretos; `update` envia `parent_category_id: null` explícito; `Authorization` com o token atual e sem `credentials: 'include'`; `401` em `GET` com renovação → repete; `401` em `POST`/`PUT`/`DELETE` → não repete e devolve `unauthorized`; espião em `console.*` sem chamadas
- [X] T010 Implementar `createHttpCategoryGateway({ baseUrl, credentials, onUnauthorized, fetch? })` sobre `createAuthorizedClient<CatalogPaths>` em `frontend/src/catalog/infrastructure/httpCategoryGateway.ts`, traduzindo `parent_category_id ↔ parentId` (`data-model.md` `Category.parentId`) e validando o corpo de `list` e `create`, conforme `contracts/category-gateway.md`
- [X] T011 [P] Criar o gateway falso de teste (respostas programáveis por operação, promessas controláveis para simular atraso, registro das chamadas) em `frontend/src/catalog/application/testing/fakeCategoryGateway.ts`

### Estado e thunks

- [X] T012 Escrever testes dos thunks com gateway falso e store de teste só com os slices de identidade (`combineSlices(sessionSlice, identitySlice)`, `extraArgument` com `CatalogDeps` e o gateway de identidade falso existente), verificando valores devolvidos e ações despachadas — sem depender de `categoriesSlice`, em `frontend/src/catalog/application/categoryThunks.test.ts`: sucesso e erro de `loadCategoryPage` (`offset` pela página), `loadCategoryIndex` com 0, 1, 100, 250 e 1.050 categorias (`truncated` só no último caso; no máximo 10 chamadas), falha no meio do índice, descarte com `meta.discarded` quando `tenantContextVersion` muda durante qualquer thunk, `handleForbidden` despachado em `403`, mutações chamadas uma única vez mesmo após `network`, consultas usando `requestScope.signal()`
- [X] T013 Implementar `loadCategoryPage`, `loadCategoryIndex`, `createCategory`, `updateCategory` e `deleteCategory` em `frontend/src/catalog/application/categoryThunks.ts`, conforme `contracts/categories-state.md`
- [X] T014 Escrever testes do reducer em `frontend/src/catalog/state/categoriesSlice.test.ts`: transições de `data-model.md` `CategoriesState.page.status`, `CategoriesState.page.items`, `CategoriesState.page.number`, `CategoriesState.page.error`, `CategoriesState.page.requestId` e de `CategoriesState.index.status`, `CategoriesState.index.items`, `CategoriesState.index.truncated`, `CategoriesState.index.error` e `CategoriesState.index.requestId`; resposta de pedido antigo ignorada (página e índice); itens anteriores mantidos durante `pending` e na falha do índice; `tenantContextReset({ reason: 'switch' })` → estado inicial com `CategoriesState.page.firstPageRequired = true`; `tenantContextReset({ reason: 'lost' })` e `sessionEnded` → estado inicial; `firstPageApplied` limpa a marca
- [X] T015 Implementar `categoriesSlice` (com a ação `firstPageApplied`) em `frontend/src/catalog/state/categoriesSlice.ts`, com os campos `data-model.md` `CategoriesState.page.status`, `CategoriesState.page.number`, `CategoriesState.page.items`, `CategoriesState.page.error`, `CategoriesState.page.requestId`, `CategoriesState.page.firstPageRequired`, `CategoriesState.index.status`, `CategoriesState.index.items`, `CategoriesState.index.truncated`, `CategoriesState.index.error` e `CategoriesState.index.requestId` e as transições da mesma seção
- [X] T016 Escrever testes de `selectCategoryPage`, `selectCategoryIndex`, `selectCanReadCategories`, `selectCanWriteCategories` (sem loja ativa → `false`) e `selectCategoryParentLabels` (memoizado) em `frontend/src/catalog/state/categorySelectors.test.ts`
- [X] T017 Implementar os selectors em `frontend/src/catalog/state/categorySelectors.ts`, usando `hasPermission` e `selectActiveMembership` da identidade e `parentLabel` do domínio

### Composição

- [X] T018 Escrever testes em `frontend/src/store/store.test.tsx`: estado raiz contém `categories`; `makeStore({ categoryGateway })` usa o gateway injetado; sem injeção, cria o gateway HTTP com o mesmo `CredentialStore`; `tenantContextReset` e `sessionEnded` limpam `categories`
- [X] T019 Registrar `categoriesSlice` no `combineSlices`, ampliar `StoreDeps` para `IdentityDeps & CatalogDeps` e criar o gateway HTTP com `apiBaseUrl()`, o `CredentialStore` e o `handleUnauthorized` existentes em `frontend/src/store/store.ts`; garantir que `frontend/src/test/renderWithStore.tsx` aceita `categoryGateway` em `deps`

### Componentes e textos compartilhados

- [X] T020 [P] Escrever testes do `Dialog` em `frontend/src/shared/ui/Dialog.test.tsx`: `role="dialog"`, `aria-modal`, título associado, foco inicial no elemento indicado (ou no primeiro focável), `Tab`/`Shift+Tab` presos, `Escape` chama `onRequestClose`, foco devolvido ao elemento que abriu ao desmontar
- [X] T021 Implementar `Dialog` em `frontend/src/shared/ui/Dialog.tsx` reaproveitando as classes `.dialog-backdrop`, `.dialog` e `.dialog-actions` de `frontend/src/App.css`, sem alterar o `ConfirmDiscardDialog` existente
- [X] T022 [P] Escrever testes de `categoryErrorMessage(operation, error, context)` cobrindo cada célula da tabela "Mensagens por operação e erro" de `contracts/ui-routes.md` (incluindo `validation` em edição com e sem pai alterado) e as mensagens de sucesso em `frontend/src/catalog/ui/categoryMessages.test.ts`
- [X] T023 Implementar `categoryErrorMessage` e as mensagens de sucesso em `frontend/src/catalog/ui/categoryMessages.ts`, indicando também o campo associado (`slug`, `parent` ou geral)

**Checkpoint**: domínio, gateway, estado e componentes compartilhados prontos e testados

---

## Phase 3: User Story 1 - Consultar as categorias da loja (Priority: P1) 🎯 MVP

**Goal**: listar as categorias da loja ativa em páginas pela URL, com nome, slug e categoria pai, estados de carregamento, vazio e falha, e acesso só com leitura do catálogo.

**Independent Test**: com 0, 3 e 30 categorias (algumas com pai), abrir `/categorias` e verificar lista vazia, uma página, duas páginas, navegação pela URL e acesso negado sem permissão.

### Tests for User Story 1 ⚠️

- [X] T024 [P] [US1] Escrever testes da área "Categorias" em `ADMIN_AREAS` (exibida com `catalog.products.read`, oculta sem ela, `href` `/categorias`) em `frontend/src/identity/domain/tenantEntry.test.ts`
- [X] T025 [P] [US1] Escrever testes de `CategoryTable` em `frontend/src/catalog/ui/CategoryTable.test.tsx`: colunas Nome, Slug, Categoria pai; pai nomeado, "Sem categoria pai" acessível e "Categoria não identificada"; nomes com marcação exibidos como texto; botões "Editar X"/"Excluir X" só com `canWrite`
- [X] T026 [P] [US1] Escrever testes de `CategoryPagination` em `frontend/src/catalog/ui/CategoryPagination.test.tsx`: "Página N"; anterior desabilitada na página 1; próxima desabilitada com menos de 25 itens; ambos desabilitados durante carregamento; cliques chamam `onNavigate` com N-1/N+1
- [X] T027 [P] [US1] Escrever testes de `CategoriesScreen` em `frontend/src/catalog/ui/CategoriesScreen.test.tsx`: sem leitura → `AccessDenied` e nenhuma chamada ao gateway; carregamento inicial com `role="status"`; página 1 vazia com e sem "Nova categoria" conforme escrita; itens com nome do pai vindo do índice (pai em outra página); falha com mensagem e "Tentar novamente"; falha do índice não impede a lista (pai neutro); `?pagina=2` pede `offset` 25; próxima/anterior fazem `router.push` com `?pagina=N` e `scroll: false`; `?pagina=abc` faz `router.replace('/categorias')`; página além do fim mostra "Não há mais categorias." com link para a primeira; `403` na consulta despacha `handleForbidden` e, se a recarga retirar `catalog.products.read`, exibe `AccessDenied`; recarga com itens anteriores mantém a lista com `aria-busy` e paginação desabilitada
- [X] T028 [P] [US1] Escrever teste da rota em `frontend/src/app/app.test.tsx` importando `./(painel)/categorias/page`: com `useSearchParams` suspenso (mesmo padrão do teste de `/login`), mostra o carregamento acessível (`role="status"`); com parâmetros disponíveis e loja ativa com `catalog.products.read`, renderiza o título "Categorias"

### Implementation for User Story 1

- [X] T029 [US1] Adicionar a área `{ id: 'categories', label: 'Categorias', href: '/categorias', requiredPermission: 'catalog.products.read' }` em `frontend/src/identity/domain/navigation.ts` e o ícone `FolderTree` em `AREA_ICONS` de `frontend/src/identity/ui/AdminShell.tsx`
- [X] T030 [P] [US1] Implementar `CategoryTable` em `frontend/src/catalog/ui/CategoryTable.tsx` (exibe `data-model.md` `Category.name`, `Category.slug` e o rótulo de `Category.parentId` via `parentLabel`; callbacks `onEdit`/`onDelete` opcionais)
- [X] T031 [P] [US1] Implementar `CategoryPagination` em `frontend/src/catalog/ui/CategoryPagination.tsx`
- [X] T032 [US1] Implementar `CategoriesScreen` em `frontend/src/catalog/ui/CategoriesScreen.tsx`: lê `pagina` com `useSearchParams` e `parsePageParam`, verifica `selectCanReadCategories`, despacha `loadCategoryPage` a cada página e `loadCategoryIndex` ao montar, renderiza os estados de `contracts/ui-routes.md` e a região `aria-live="polite"` de status
- [X] T033 [US1] Criar a rota em `frontend/src/app/(painel)/categorias/page.tsx` com `<Suspense>` envolvendo `CategoriesScreen` (Client Component), conforme a documentação de `useSearchParams` do Next instalado
- [X] T034 [US1] Adicionar estilos de tabela responsiva (lista empilhada em telas estreitas), paginação e região de status em `frontend/src/App.css`, sem larguras fixas que causem rolagem horizontal a 320 px

**Checkpoint**: US1 funcional e testada de forma independente

---

## Phase 4: User Story 2 - Criar categoria, opcionalmente dentro de outra (Priority: P1)

**Goal**: criar categoria em diálogo com nome, slug opcional e categoria pai opcional, tratando conflito, validação, pai indisponível, indisponibilidade, envio duplo e resultado incerto.

**Independent Test**: criar "Roupas" sem slug e "Camisetas" com pai "Roupas"; repetir slug e verificar o conflito no campo com dados mantidos.

### Tests for User Story 2 ⚠️

- [X] T035 [P] [US2] Escrever testes de `ParentCategoryField` em `frontend/src/catalog/ui/ParentCategoryField.test.tsx`: `input` de filtro rotulado e `select` com "Sem categoria pai"; filtro ignora maiúsculas e acentos e mantém a opção selecionada; aviso "A loja tem mais de 1.000 categorias…" com `truncated`; falha do índice mostra aviso e "Tentar novamente" (despacha `loadCategoryIndex`) sem impedir "Sem categoria pai"; carregamento do índice indicado
- [X] T036 [P] [US2] Escrever testes de `CategoryFormDialog` em modo criação em `frontend/src/catalog/ui/CategoryFormDialog.create.test.tsx`: foco inicial no nome; nome vazio bloqueia com erro no campo (`aria-invalid`, `aria-describedby`) e nenhuma chamada; envio com slug em branco manda `slug: null` e pai escolhido; botão desabilitado durante o envio (segundo clique não chama o gateway); sucesso chama `onSaved('created')`; `409` → erro no campo slug; `404` → erro no campo pai e recarga do índice; `422` → mensagem geral; `503` → indisponibilidade; `403` → mensagem e `handleForbidden`; `401` → "Não foi possível confirmar sua sessão. Envie novamente."; `network`/`500` → aviso de resultado incerto, recarga de página e índice, nenhum reenvio automático; em todos os erros os campos mantêm os valores; `Escape` ou "Cancelar" com alterações chamam `confirmDiscard` e só fecham se confirmado; formulário sujo registrado em `useUnsavedChanges`
- [X] T037 [P] [US2] Escrever teste de jornada em `frontend/src/catalog/ui/CategoriesScreen.create.test.tsx`: "Nova categoria" (cabeçalho e lista vazia) abre o diálogo; após sucesso, fecha, mostra "Categoria criada.", navega para a página 1 e recarrega página e índice; o foco volta ao botão que abriu

### Implementation for User Story 2

- [X] T038 [US2] Implementar `ParentCategoryField` em `frontend/src/catalog/ui/ParentCategoryField.tsx` usando `parentOptions` e `filterParentOptions` (valor `data-model.md` `CategoryDraft.parentId`)
- [X] T039 [US2] Implementar `CategoryFormDialog` (modo criação) em `frontend/src/catalog/ui/CategoryFormDialog.tsx` sobre `Dialog`: rascunho local (`data-model.md` `CategoryDraft.name`, `CategoryDraft.slug`, `CategoryDraft.parentId`), `validateCategoryDraft`, `toCreateInput`, `createCategory`, `categoryErrorMessage`, `isUncertain`, `useUnsavedChanges(isDraftDirty)` e `useConfirmDiscard`; texto de ajuda do slug de criação de `contracts/ui-routes.md`
- [X] T040 [US2] Integrar a criação em `frontend/src/catalog/ui/CategoriesScreen.tsx`: botão "Nova categoria" (só com `selectCanWriteCategories`), abertura/fechamento do diálogo, mensagem de sucesso, `router.push('/categorias')` após criar e recarga de página e índice; estilos dos campos do diálogo em `frontend/src/App.css`

**Checkpoint**: US1 e US2 funcionam de forma independente

---

## Phase 5: User Story 3 - Editar nome, slug e categoria pai (Priority: P2)

**Goal**: editar categoria preservando slug e pai quando não alterados, impedir ciclos na interface e tratar `404` ambíguo e `422` de ciclo conforme a API.

**Independent Test**: com "Roupas" > "Camisetas" > "Básicas", renomear "Camisetas" mantendo o slug, mover "Básicas" para "Sem categoria pai" e verificar que "Roupas" não pode ficar dentro das descendentes.

### Tests for User Story 3 ⚠️

- [X] T041 [P] [US3] Escrever testes de `CategoryFormDialog` em modo edição em `frontend/src/catalog/ui/CategoryFormDialog.edit.test.tsx`: campos preenchidos com nome, slug e pai atuais; alterar só o nome envia `slug: null` e o `parentId` atual; slug alterado é enviado; "Sem categoria pai" envia `parentId: null`; opções de pai sem a própria categoria e sem descendentes; pai atual fora do índice continua selecionado e é enviado; texto "Alterar o nome não altera o slug…"; `409` no campo slug; `422` com pai alterado → mensagem de ciclo e recarga do índice; `422` sem pai alterado → mensagem geral; `404` com a categoria ainda no índice recarregado → erro no campo pai e formulário mantido; `404` com a categoria ausente (ou índice com falha/truncado sem ela) → `onGone()`; sucesso chama `onSaved('updated')`; com o índice em falha, o envio com o pai atual continua possível; o diálogo de edição não oferece ação de excluir
- [X] T042 [P] [US3] Escrever teste de jornada em `frontend/src/catalog/ui/CategoriesScreen.edit.test.tsx`: "Editar X" abre o diálogo preenchido; sucesso mostra "Categoria atualizada.", permanece na página atual e recarrega página e índice; `onGone` fecha o diálogo, mostra "Esta categoria não está mais disponível." e recarrega a lista; ao fechar, o foco volta ao botão "Editar X" (ou, se a linha sumiu, ao título da página)

### Implementation for User Story 3

- [X] T043 [US3] Estender `CategoryFormDialog` com o modo edição em `frontend/src/catalog/ui/CategoryFormDialog.tsx`: `draftFromCategory`, `toUpdateInput` (pai sempre enviado, `data-model.md` `CategoryDraft.parentId`; slug inalterado ou em branco → `null`, `data-model.md` `CategoryDraft.slug`), `parentOptions` com `editingId` e `currentParentId`, `updateCategory`, desambiguação do `404` pela recarga do índice (research R5) e `422` com pai alterado (research R6)
- [X] T044 [US3] Integrar a edição em `frontend/src/catalog/ui/CategoriesScreen.tsx`: `onEdit` da tabela abre o diálogo com a categoria, sucesso e `onGone` conforme T042

**Checkpoint**: US1, US2 e US3 funcionam de forma independente

---

## Phase 6: User Story 4 - Perfil somente leitura e troca de loja (Priority: P2)

**Goal**: perfis sem escrita não veem ações; nenhuma categoria, página ou formulário da loja anterior sobrevive à troca de loja; `401` segue a sessão renovável.

**Independent Test**: como auditor, ver a lista sem ações; com a conta de duas lojas, abrir categorias na A, trocar para a B com resposta lenta da A pendente e ver só a B, na página 1.

### Tests for User Story 4 ⚠️

- [X] T045 [P] [US4] Escrever testes de somente leitura em `frontend/src/catalog/ui/CategoriesScreen.readonly.test.tsx`: membership com `catalog.products.read` sem `write` não vê "Nova categoria", "Editar" nem "Excluir"; ação permitida pela interface que recebe `403` mostra "Você não tem permissão para esta ação.", mantém os dados e despacha `handleForbidden`
- [X] T046 [P] [US4] Escrever testes de troca de loja em `frontend/src/catalog/ui/CategoriesScreen.tenantSwitch.test.tsx` (com `SessionGate`, `AdminShell` e `UnsavedChangesProvider` reais e gateways falsos): resposta atrasada da loja A após a troca não aparece; índice e opções de pai da A descartados; com `?pagina=3`, após a troca a tela usa `router.replace('/categorias')` e despacha `firstPageApplied`; diálogo com alterações não salvas pede confirmação antes da troca e, confirmada, é descartado sem envio; operações bloqueadas durante a troca (conteúdo `inert`)
- [X] T047 [P] [US4] Escrever testes de sessão em `frontend/src/catalog/ui/CategoriesScreen.session.test.tsx`: `401` numa mutação com renovação aceita mantém o diálogo com os dados e a mensagem "Não foi possível confirmar sua sessão. Envie novamente.", sem repetir o envio; renovação recusada encerra a sessão (`sessionEnded`), limpa `categories` e o diálogo não exibe a mensagem de reenvio; `401` em consulta com renovação aceita repete a consulta uma vez

### Implementation for User Story 4

- [X] T048 [US4] Em `frontend/src/catalog/ui/CategoriesScreen.tsx`, consumir `data-model.md` `CategoriesState.page.firstPageRequired`: quando verdadeiro, `router.replace('/categorias')` (se a página do endereço não for 1) e `firstPageApplied`; garantir que as ações de escrita dependem de `selectCanWriteCategories` em todos os pontos e que mensagens de `403`/`401` vêm de `categoryErrorMessage`
- [X] T049 [US4] Em `frontend/src/catalog/ui/CategoryFormDialog.tsx`, após resposta `unauthorized` verificar `selectIsAuthenticated`: com a sessão ativa, mostrar a mensagem de reenvio mantendo os dados; com a sessão encerrada, não exibir mensagem (o `SessionGate` leva ao login), sem alterar o comportamento de identidade da Etapa 3

**Checkpoint**: US1–US4 funcionam de forma independente

---

## Phase 7: User Story 5 - Excluir categoria sem uso (Priority: P3)

**Goal**: excluir categoria com confirmação explícita, explicando a recusa quando houver subcategorias ou produtos associados.

**Independent Test**: criar e excluir "Teste"; tentar excluir "Roupas" (com subcategoria) e ver a recusa com a categoria mantida.

### Tests for User Story 5 ⚠️

- [X] T050 [P] [US5] Escrever testes de `DeleteCategoryDialog` em `frontend/src/catalog/ui/DeleteCategoryDialog.test.tsx`: texto com o nome da categoria; foco inicial em "Cancelar"; cancelar não chama o gateway; confirmar desabilita os botões (segundo clique não chama); sucesso chama `onDeleted()`; `409` → "Só é possível excluir categorias sem subcategorias e sem produtos associados." com o diálogo aberto; `404` → `onGone()`; `403` → mensagem e `handleForbidden`; `503` → indisponibilidade; `401` com sessão ativa → "Não foi possível confirmar sua sessão. Envie novamente." e, com sessão encerrada, nenhuma mensagem; `network`/`500` → aviso de resultado incerto, recarga de página e índice, sem reenvio
- [X] T051 [P] [US5] Escrever teste de jornada em `frontend/src/catalog/ui/CategoriesScreen.delete.test.tsx`: "Excluir X" abre a confirmação; sucesso mostra "Categoria excluída." e recarrega página e índice; excluir o único item da página 3 leva a `router.replace('/categorias?pagina=2')`; `onGone` mostra "Esta categoria não está mais disponível." e recarrega; ação ausente sem escrita; ao cancelar, o foco volta ao botão "Excluir X" e, após excluir, vai ao título da página

### Implementation for User Story 5

- [X] T052 [US5] Implementar `DeleteCategoryDialog` em `frontend/src/catalog/ui/DeleteCategoryDialog.tsx` sobre `Dialog`, com `deleteCategory`, `categoryErrorMessage`, `isUncertain` e o mesmo tratamento de `unauthorized` por `selectIsAuthenticated` definido em T049
- [X] T053 [US5] Integrar a exclusão em `frontend/src/catalog/ui/CategoriesScreen.tsx`: `onDelete` da tabela, sucesso com recarga e `pageAfterDelete` (`router.replace` para a página anterior quando a atual ficar vazia), `onGone`

**Checkpoint**: todas as histórias funcionam de forma independente

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: acessibilidade, layout, gates, validação real e documentação

- [X] T054 [P] Revisar acessibilidade dos componentes de `frontend/src/catalog/ui/` (rótulos, `aria-invalid`/`aria-describedby`, `role="alert"` no erro geral do formulário, região de status única, nomes acessíveis das ações) e cobrir em testes o que faltar nos arquivos `*.test.tsx` correspondentes
- [X] T055 Executar os gates de `quickstart.md` em `frontend/` (`npm ci`, `api:generate` sem diferença, `lint`, `format:check`, `test`, `build`) e corrigir falhas sem enfraquecer testes ou verificações
- [X] T056 Executar o roteiro de `quickstart.md` contra o backend local (linhas 1–16, incluindo o tempo das linhas 2 e 3 para SC-001 e a verificação a 320 px da linha 15), sem registrar credenciais, anotar o resultado de cada linha e corrigir `frontend/src/App.css` se houver rolagem horizontal
- [X] T057 Atualizar `docs/frontend_admin_plano.md`: linha da Etapa 4 (inclui exclusão, Clarifications 2026-12-15), seção "Evidências da etapa 4" com o resultado de T055–T056 e marcação de concluída somente se o aceite passar; atualizar `frontend/README.md` se ele listar as áreas do painel

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências.
- **Foundational (Phase 2)**: depende de T001; bloqueia todas as histórias.
- **US1 (Phase 3)**: depende da Phase 2.
- **US2 (Phase 4)**: depende da Phase 2 e da tela de T032 (o diálogo é aberto pela tela); os testes do diálogo (T035, T036) podem começar com a Phase 2 pronta.
- **US3 (Phase 5)**: depende de T039 (modo criação do diálogo) e de T032.
- **US4 (Phase 6)**: depende de T032 e, para os cenários com diálogo, de T039.
- **US5 (Phase 7)**: depende de T032 e T021; independente de US2/US3.
- **Polish (Phase 8)**: depende das histórias concluídas.

### Within Phase 2

- T002 → T003; T004 → T005; T006 → T007 (T007 usa tipos de T005).
- T005 → T008 → T009 → T010; T008 → T011.
- T011 → T012 → T013 (thunks testados sem o slice) → T014 → T015 (o slice reage às ações dos thunks) → T016 → T017 → T018 → T019.
- T020 → T021; T022 → T023 (independentes do estado).

### Within Each User Story

- Testes primeiro (devem falhar), depois implementação, depois integração na tela.

### Parallel Opportunities

- Phase 2: T002, T004, T006, T009 (após T008), T011 (após T008), T020 e T022 em arquivos distintos.
- US1: T024–T028 em paralelo; T030 e T031 em paralelo.
- US2: T035–T037 em paralelo.
- US3: T041 e T042 em paralelo.
- US4: T045–T047 em paralelo.
- US5: T050 e T051 em paralelo; a US5 inteira pode correr em paralelo com US2/US3 depois de US1.

---

## Parallel Example: User Story 1

```text
Task: "T025 [US1] Testes de CategoryTable em frontend/src/catalog/ui/CategoryTable.test.tsx"
Task: "T026 [US1] Testes de CategoryPagination em frontend/src/catalog/ui/CategoryPagination.test.tsx"
Task: "T027 [US1] Testes de CategoriesScreen em frontend/src/catalog/ui/CategoriesScreen.test.tsx"
Task: "T028 [US1] Teste da rota em frontend/src/app/app.test.tsx"
```

## Parallel Example: User Story 5

```text
Task: "T050 [US5] Testes de DeleteCategoryDialog em frontend/src/catalog/ui/DeleteCategoryDialog.test.tsx"
Task: "T051 [US5] Jornada de exclusão em frontend/src/catalog/ui/CategoriesScreen.delete.test.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1 e Phase 2.
2. Phase 3 (US1): lista paginada, permissões e estados.
3. **Parar e validar**: testes da US1 e linhas 1 e 10 do quickstart (com dados criados pela API).

### Incremental Delivery

1. Fundação → US1 (consulta) → US2 (criação, primeiro passo do gate de entrega) → US3
   (edição) → US4 (somente leitura e troca de loja) → US5 (exclusão) → Polish.
2. Cada história é validada pelos seus testes antes da seguinte.

---

## Notes

- [P] = arquivos diferentes, sem dependência de tarefas incompletas.
- [Story] liga a tarefa à história para rastreabilidade.
- Confirmar que cada teste falha antes de implementar.
- Não fazer commit, push nem criar branch sem pedido explícito.

## Phase 9: Convergence

- [X] T058 Manter aberto o diálogo de formulário ou de exclusão quando a recarga de permissões após `403` retirar `catalog.products.write` (mantendo a leitura), com a mensagem "Você não tem permissão para esta ação." e os dados digitados; hoje `frontend/src/catalog/ui/CategoriesScreen.tsx` só renderiza os diálogos com `canWrite` e os desmonta; escrever antes o teste em `frontend/src/catalog/ui/CategoriesScreen.readonly.test.tsx` (identidade recarregada sem escrita) per FR-017 (partial)
- [X] T059 [P] Cobrir em `frontend/src/catalog/ui/CategoryFormDialog.edit.test.tsx` as respostas `403` (mensagem e `handleForbidden`), `503`, `401` com sessão ativa e `network`/`unexpected` (aviso de resultado incerto, `onRefresh`, sem reenvio) no modo edição, conferindo que os campos mantêm os valores per SC-002 (partial)
- [X] T060 [P] Permitir rolagem vertical do diálogo em telas baixas (`max-height` e `overflow-y: auto` em `.dialog` ou no fundo `.dialog-backdrop`) em `frontend/src/App.css`, para que o formulário completo (nome, slug, filtro, pai, avisos e ações) continue alcançável a 320 px per FR-023 (partial)

## Phase 10: Convergence

- [X] T061 Desabilitar o envio de `frontend/src/catalog/ui/CategoryFormDialog.tsx` ("Criar categoria"/"Salvar alterações") e a confirmação de `frontend/src/catalog/ui/DeleteCategoryDialog.tsx` ("Excluir categoria") quando `selectCanWriteCategories` for falso (diálogo mantido aberto pela T058 após a recarga retirar a escrita), deixando "Cancelar", os dados e a mensagem de permissão; estender antes os testes de `frontend/src/catalog/ui/CategoriesScreen.readonly.test.tsx` per FR-006 / SC-004 (partial)
