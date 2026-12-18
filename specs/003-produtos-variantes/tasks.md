---

description: "Lista de tarefas da Etapa 5 — Produtos e variantes"
---

# Tasks: Produtos e variantes — listagem, rascunho, edição, variantes, ativação e arquivamento

**Input**: Design documents from `specs/003-produtos-variantes/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Tests are MANDATORY (constitution, Principles VI and VIII - TDD): every user story includes test tasks that are written first and must fail before implementation.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1…US7)
- Include exact file paths in descriptions

## Path Conventions

- Aplicação web única em `frontend/` (ver [plan.md → Project Structure](plan.md#project-structure)).
- Testes ficam ao lado dos módulos (`*.test.ts` / `*.test.tsx`), conforme o padrão existente.
- Testes de componentes começam com `// @vitest-environment jsdom`; os demais usam o ambiente
  `node` padrão. Componentes usam `renderWithStore` (`frontend/src/test/renderWithStore.tsx`) com
  gateways falsos e `vi.mock('next/navigation', …)` (inclusive `useParams`), como em
  `frontend/src/catalog/ui/testing/renderCategories.tsx`.
- Comandos rodam a partir de `frontend/`. Antes de escrever código Next, consultar
  `frontend/node_modules/next/dist/docs/`; antes de slices/thunks, consultar
  `frontend/node_modules/@reduxjs/toolkit/skills/` (AGENTS.md). Estilos com Tailwind (ADR-017),
  reaproveitando `frontend/src/shared/ui/styles.ts`.
- Cada tarefa de teste deve ser executada e **falhar** antes da tarefa de implementação
  correspondente; depois, rodar de novo até passar. Tarefas marcadas "refatoração" não mudam
  comportamento: a suíte existente deve ficar verde antes e depois.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: confirmar a linha de base com os contratos v1.2.0

- [X] T001 Em `frontend/`, executar `npm ci`, `npm run api:generate`, `npm test`, `npm run lint` e `npx tsc --noEmit` e confirmar que tudo passa; confirmar em `frontend/src/api/generated/catalog.ts` os caminhos `GET /api/v1/admin/catalog/products/{product_id}`, `GET`/`PUT /api/v1/admin/catalog/products/{product_id}/categories`, as rotas de variantes e o parâmetro `status` da listagem, usados pelos gateways (contratos já copiados do backend; ver `research.md` → Lacunas sobre o ajuste local em `docs/openapi-admin-identity.yaml`)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: extrações da Etapa 4, domínio, portas, gateways, estado, composição, mensagens e componentes comuns

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

### Extrações da Etapa 4 (refatoração)

- [X] T002 Refatoração: mover `createCatalogThunk`, `settle`, `CatalogRejectedMeta` e o rejeitado de descarte de `frontend/src/catalog/application/categoryThunks.ts` para `frontend/src/catalog/application/catalogThunk.ts`, com `categoryThunks.ts` importando-os; `frontend/src/catalog/application/categoryThunks.test.ts` deve continuar verde sem alteração (`research.md` R4)
- [X] T003 [P] Escrever testes de `listPagination` em `frontend/src/catalog/domain/listPagination.test.ts`: `parsePageParam` (mesmos casos de `categoryPagination.test.ts`), `pageOffset(page, size)`, `isBeyondOffsetLimit` (com 25: 401 → `false`, 402 → `true`; com 100: 101 → `false`, 102 → `true`) e `hasNextPage(count, page, size)` (25 itens na 400 → `true`; na 401 → `false`; 24 itens → `false`), conforme `data-model.md` → Paginação de listas
- [X] T004 Implementar `MAX_LIST_OFFSET`, `parsePageParam`, `pageOffset`, `isBeyondOffsetLimit` e `hasNextPage` em `frontend/src/catalog/domain/listPagination.ts`; refatoração em `frontend/src/catalog/domain/categoryPagination.ts`: reexportar `parsePageParam` e delegar `pageOffset` ao módulo comum, mantendo `categoryPagination.test.ts` verde

### Domínio (puro)

- [X] T005 [P] Escrever testes em `frontend/src/catalog/domain/category.test.ts` para `CatalogError` com `reason` opcional (`data-model.md` `CatalogError.reason`): `isUncertain` não muda para `conflict` com `reason`
- [X] T006 Adicionar o campo opcional `reason?: 'duplicate_sku' | 'duplicate_variant_combination'` ao tipo `CatalogError` em `frontend/src/catalog/domain/category.ts` (`data-model.md` `CatalogError.reason`), sem alterar o restante
- [X] T007 [P] Escrever testes de `product.ts` em `frontend/src/catalog/domain/product.test.ts`: `validateProductDraft` (`data-model.md` `ProductDraft.name` vazio ou só espaços → `required`), `toCreateProductInput` e `toUpdateProductInput` (`ProductDraft.slug` em branco → `null`; na edição, igual ao `Product.slug` original → `null`), `draftFromProduct`, `isProductDraftDirty`, `productTransitions` para cada `Product.status` (tabela "Transições de estado") e `needsActiveVariantHint` (`Product.activeVariantCount` 0 com `activate`/`reactivate` → `true`; com `archive` → `false`), `productStatusLabel`
- [X] T008 Implementar os tipos `Product` (`data-model.md` `Product.id`, `Product.name`, `Product.slug`, `Product.status`, `Product.activeVariantCount`), `ProductStatus`, `ProductDraft` (`ProductDraft.name`, `ProductDraft.slug`), `ProductInput`, `ProductTransition` e as funções testadas em T007 em `frontend/src/catalog/domain/product.ts`
- [X] T009 [P] Escrever testes de `variant.ts` em `frontend/src/catalog/domain/variant.test.ts`: `validateVariantDraft` (`data-model.md` `VariantDraft.sku` vazio → `required`; linha de `VariantDraft.options` com nome ou valor vazio → `required`; nomes iguais após `trim` e sem maiúsculas → `duplicate` nas duas linhas), `hasDraftErrors`, `toVariantInput` (envia todas as linhas, na ordem, sem `rowId` e sem `trim`), `draftFromVariant` (uma linha por item de `Variant.options`; sem opções → zero linhas), `isVariantDraftDirty`, `optionNameSuggestions` (distintos sem maiúsculas, primeira grafia, ordem `pt-BR`) e `canEditVariant`/`canArchiveVariant` por `Variant.status`
- [X] T010 Implementar os tipos `Variant` (`data-model.md` `Variant.id`, `Variant.productId`, `Variant.sku`, `Variant.options`, `Variant.status`), `VariantOption`, `VariantStatus`, `VariantDraft` (`VariantDraft.sku`, `VariantDraft.options`), `OptionRow`, `VariantInput`, `VariantDraftErrors` e as funções testadas em T009 em `frontend/src/catalog/domain/variant.ts`
- [X] T011 [P] Escrever testes de `productPagination.ts` em `frontend/src/catalog/domain/productPagination.test.ts`: `parseStatusParam` (`rascunho`/`ativo`/`arquivado` → `Product.status` de `data-model.md`; ausente → `null`; outro valor → `null` com `normalized: true`), `productsHref` (página 1 sem `pagina`; filtro como `estado`), `PRODUCT_PAGE_SIZE` e `VARIANT_PAGE_SIZE` = 25
- [X] T012 Implementar `frontend/src/catalog/domain/productPagination.ts` conforme `data-model.md` → Lista de produtos
- [X] T013 [P] Escrever testes de `productCategories.ts` em `frontend/src/catalog/domain/productCategories.test.ts`: `selectionFrom`, `categoryChoices` (une índice e associadas fora do índice, sem duplicar; ordena `pt-BR`), `filterChoices` (sem maiúsculas e acentos; selecionadas sempre visíveis), `toAssignment` (ids únicos, ordem estável, vazio permitido) e `isSelectionDirty`
- [X] T014 Implementar `frontend/src/catalog/domain/productCategories.ts` conforme `data-model.md` → Associação produto–categoria, reaproveitando a normalização de texto de `frontend/src/catalog/domain/categoryHierarchy.ts` (exportá-la se ainda não for pública)

### Portas e infraestrutura

- [X] T015 Definir `ProductGateway`, `VariantGateway` e ampliar `CatalogDeps` (`productGateway`, `variantGateway`) em `frontend/src/catalog/application/ports.ts`, conforme `contracts/product-gateways.md`
- [X] T016 [P] Escrever testes do gateway HTTP de produto com `fetch` falso em `frontend/src/catalog/infrastructure/httpProductGateway.test.ts`: método, caminho e corpo de cada operação; `status` omitido quando `null`; tradução `variant_count → activeVariantCount` (`data-model.md` `Product.activeVariantCount`); corpo inválido (`status` fora do enum, campo ausente) → `unexpected`; cada status da tabela de `data-model.md` → CatalogError (ampliado) por operação; `500` → `unexpected`; `TypeError` → `network`; `replaceCategories` com `{ category_ids: [] }`; `401` em `GET` com renovação → repete; em `POST`/`PUT` → não repete; nenhuma chamada a `console.*`
- [X] T017 Implementar `createHttpProductGateway` em `frontend/src/catalog/infrastructure/httpProductGateway.ts` sobre `createAuthorizedClient<CatalogPaths>`, validando `listCategories` com `isCategoryDto`/`toCategory`, que antes saem de `frontend/src/catalog/infrastructure/httpCategoryGateway.ts` para `frontend/src/catalog/infrastructure/categoryDto.ts` (refatoração: `httpCategoryGateway.test.ts` verde antes e depois)
- [X] T018 [P] Escrever testes do gateway HTTP de variante em `frontend/src/catalog/infrastructure/httpVariantGateway.test.ts`: método, caminho e corpo (`options` completo); tradução `product_id → productId` (`data-model.md` `Variant.productId`); `409` com `error.code` `duplicate_sku` e `duplicate_variant_combination` → `reason` (`data-model.md` `CatalogError.reason`); código desconhecido, corpo ausente ou inválido → `conflict` sem `reason`; `archive` `409` → `conflict` sem ler corpo; demais status por operação; `network`/`unexpected`; sem `console.*`
- [X] T019 Implementar `createHttpVariantGateway` em `frontend/src/catalog/infrastructure/httpVariantGateway.ts`
- [X] T020 [P] Criar os gateways falsos (respostas programáveis, promessas controláveis para atraso, registro de chamadas) em `frontend/src/catalog/application/testing/fakeProductGateway.ts` e `frontend/src/catalog/application/testing/fakeVariantGateway.ts`

### Estado e thunks

- [X] T021 Escrever testes dos thunks de produto com gateway falso e store só com os slices de identidade em `frontend/src/catalog/application/productThunks.test.ts`: sucesso e erro de cada thunk de `contracts/products-state.md`; `loadProductPage` com `offset` e `status`; descarte com `meta.discarded` quando `tenantContextVersion` muda durante a chamada; `handleForbidden` em `403`; mutações chamadas uma única vez após `network`; consultas com `requestScope.signal()`
- [X] T022 Implementar `loadProductPage`, `loadProduct`, `createProduct`, `updateProduct`, `activateProduct`, `archiveProduct`, `loadProductCategories` e `replaceProductCategories` em `frontend/src/catalog/application/productThunks.ts` usando `catalogThunk.ts`
- [X] T023 [P] Escrever testes dos thunks de variante em `frontend/src/catalog/application/variantThunks.test.ts`: `loadVariantPage` (offset pela página), `createVariant`/`updateVariant` preservando `reason`, `archiveVariant`, descarte, `403`, sem repetição
- [X] T024 Implementar `loadVariantPage`, `createVariant`, `updateVariant` e `archiveVariant` em `frontend/src/catalog/application/variantThunks.ts`
- [X] T025 Escrever testes do reducer em `frontend/src/catalog/state/productsSlice.test.ts`: transições de `data-model.md` `ProductsState.list` (todos os campos), `ProductsState.current` e `ProductsState.categories`; só o `requestId` mais recente; `pending` mantém itens anteriores; `loadProduct.pending` para outro produto limpa `current.product` e `categories`; `not_found` → `product = null`; `tenantContextReset({ reason: 'switch' })` → inicial com `ProductsState.list.firstPageRequired` e `ProductsState.listRequired` = `true`; `lost` e `sessionEnded` → inicial; `productFirstPageApplied`/`productListApplied` limpam as marcas; `createProduct.fulfilled` grava `ProductsState.notice` (`{ productId, kind: 'created' }`), `productNoticeShown` o limpa e os eventos de reset também
- [X] T026 Implementar `productsSlice` em `frontend/src/catalog/state/productsSlice.ts` com os campos `data-model.md` `ProductsState.list.status`, `ProductsState.list.page`, `ProductsState.list.statusFilter`, `ProductsState.list.items`, `ProductsState.list.error`, `ProductsState.list.requestId`, `ProductsState.list.firstPageRequired`, `ProductsState.current.productId`, `ProductsState.current.status`, `ProductsState.current.product`, `ProductsState.current.error`, `ProductsState.current.requestId`, `ProductsState.categories.productId`, `ProductsState.categories.status`, `ProductsState.categories.items`, `ProductsState.categories.error`, `ProductsState.categories.requestId`, `ProductsState.listRequired` e `ProductsState.notice`, as transições da mesma seção e as ações `productFirstPageApplied`, `productListApplied` e `productNoticeShown`
- [X] T027 [P] Escrever testes do reducer em `frontend/src/catalog/state/variantsSlice.test.ts`: `data-model.md` `VariantsState.productId`, `VariantsState.page`, `VariantsState.status`, `VariantsState.items`, `VariantsState.error`, `VariantsState.requestId`; outro produto limpa itens; reset por eventos
- [X] T028 Implementar `variantsSlice` em `frontend/src/catalog/state/variantsSlice.ts` com os campos `data-model.md` `VariantsState.productId`, `VariantsState.page` (página carregada), `VariantsState.status`, `VariantsState.items`, `VariantsState.error` e `VariantsState.requestId` e as transições da seção Slice `variants`
- [X] T029 [P] Escrever testes dos selectors de `contracts/products-state.md` → Selectors em `frontend/src/catalog/state/productSelectors.test.ts` e `frontend/src/catalog/state/variantSelectors.test.ts` (sem loja ativa → permissões `false`; `selectProductsBackHref` sem lista carregada → `/produtos`; `selectOptionNameSuggestions` memoizado; `selectProductNotice(productId)` só devolve o aviso do produto informado)
- [X] T030 Implementar `frontend/src/catalog/state/productSelectors.ts` e `frontend/src/catalog/state/variantSelectors.ts`

### Composição

- [X] T031 Escrever testes em `frontend/src/store/store.test.tsx`: estado raiz contém `products` e `variants`; `makeStore({ productGateway, variantGateway })` usa os injetados; sem injeção cria os HTTP com o mesmo `CredentialStore`; `tenantContextReset` e `sessionEnded` limpam os dois slices
- [X] T032 Registrar `productsSlice` e `variantsSlice` no `combineSlices` e criar os gateways HTTP em `frontend/src/store/store.ts`; confirmar que `frontend/src/test/renderWithStore.tsx` aceita os falsos via `deps`; criar `frontend/src/catalog/ui/testing/renderProducts.tsx` (estado simulado de `next/navigation` com `useParams`, loja ativa com permissões configuráveis e gateways falsos)

### Mensagens e componentes comuns

- [X] T033 [P] Escrever testes de `productErrorMessage(operation, error)` e `variantErrorMessage(operation, error)` cobrindo cada célula da tabela "Mensagens por erro" de `contracts/ui-routes.md` (inclusive `reason` e `conflict` sem `reason`) e as mensagens de sucesso, com o campo associado (`name`, `slug`, `sku`, `options` ou geral), em `frontend/src/catalog/ui/productMessages.test.ts` e `frontend/src/catalog/ui/variantMessages.test.ts`
- [X] T034 Implementar `frontend/src/catalog/ui/productMessages.ts` e `frontend/src/catalog/ui/variantMessages.ts`
- [X] T035 [P] Escrever testes de `ListPagination` em `frontend/src/catalog/ui/ListPagination.test.tsx`: "Página N"; anterior desabilitada na 1; próxima conforme `hasNextPage(count, page, size)` de `listPagination`; tudo desabilitado durante carregamento; `onNavigate` com N±1
- [X] T036 Implementar `ListPagination` em `frontend/src/catalog/ui/ListPagination.tsx` e mover para `frontend/src/catalog/ui/catalogStyles.ts` as combinações de tabela/lista/paginação de `categoriesStyles.ts` que serão compartilhadas (refatoração; testes da Etapa 4 verdes)

**Checkpoint**: domínio, gateways, estado e componentes comuns prontos; suíte da Etapa 4 verde

---

## Phase 3: User Story 1 - Consultar os produtos da loja (Priority: P1) 🎯 MVP

**Goal**: listar produtos da loja ativa em páginas e por estado pelo endereço, com estados de carregamento, vazio e falha, e acesso só com leitura do catálogo.

**Independent Test**: com 0, 3 e 30 produtos em estados variados, abrir `/produtos` e verificar vazio, uma e duas páginas, filtro por estado, endereço inválido e acesso negado sem permissão.

**Nota**: o link do nome para `/produtos/{id}` leva à página 404 do Next até a rota da US2 (T056) existir; isso não afeta o teste independente da US1.

### Tests for User Story 1 ⚠️

- [X] T037 [P] [US1] Escrever testes em `frontend/src/identity/domain/tenantEntry.test.ts` (ou novo `navigation.test.ts`): área "Produtos" (`/produtos`) só com `catalog.products.read`; `isAreaActive` marca `/produtos` em `/produtos` e `/produtos/abc`, não marca "Visão geral" fora de `/`, e não confunde `/produtosx`
- [X] T038 [P] [US1] Escrever testes de `ProductTable` em `frontend/src/catalog/ui/ProductTable.test.tsx`: colunas Nome (link para `/produtos/{id}`), Slug, Estado (rótulo de `data-model.md` `Product.status`), Variantes ativas (`Product.activeVariantCount`); nomes com marcação como texto
- [X] T039 [P] [US1] Escrever testes de `ProductStatusFilter` em `frontend/src/catalog/ui/ProductStatusFilter.test.tsx`: `select` rotulado "Estado" com Todos/Rascunho/Ativo/Arquivado; mudança chama `onChange` com o estado ou `null`
- [X] T040 [P] [US1] Escrever testes de `ProductsScreen` em `frontend/src/catalog/ui/ProductsScreen.test.tsx`: sem leitura → `AccessDenied` sem chamadas; carregamento inicial; página 1 vazia sem filtro (com/sem "Novo produto" conforme escrita) e com filtro ("Nenhum produto neste estado." + "Ver todos"); itens; falha com "Tentar novamente"; `?pagina=2&estado=ativo` pede `offset` 25 e `status: active`; navegação e filtro com `router.push` (`scroll: false`), filtro volta à página 1; `?pagina=abc` ou `?estado=xyz` → `router.replace('/produtos')`; página vazia N > 1 e `?pagina=402` → "Não há mais produtos." (a 402 sem chamada ao gateway); `403` → `handleForbidden` e `AccessDenied` se a leitura for retirada; recarga com `aria-busy`
- [X] T041 [P] [US1] Escrever teste da rota em `frontend/src/app/app.test.tsx` importando `./(painel)/produtos/page`: fallback com `role="status"` quando `useSearchParams` suspende; título "Produtos" com parâmetros disponíveis e leitura

### Implementation for User Story 1

- [X] T042 [US1] Adicionar a área "Produtos" e `isAreaActive` em `frontend/src/identity/domain/navigation.ts`; usar `isAreaActive` e o ícone `Package` em `frontend/src/identity/ui/AdminShell.tsx` (`AdminShell.test.tsx` verde)
- [X] T043 [P] [US1] Implementar `ProductTable` em `frontend/src/catalog/ui/ProductTable.tsx` (lista empilhada em telas estreitas, estilos de `catalogStyles.ts`)
- [X] T044 [P] [US1] Implementar `ProductStatusFilter` em `frontend/src/catalog/ui/ProductStatusFilter.tsx`
- [X] T045 [US1] Implementar `ProductsScreen` em `frontend/src/catalog/ui/ProductsScreen.tsx` e `frontend/src/catalog/ui/productsRoute.ts` (hrefs): lê `pagina`/`estado`, verifica `selectCanReadProducts`, não despacha além do limite (`isBeyondOffsetLimit`), trata `firstPageRequired` com `router.replace('/produtos')` + `productFirstPageApplied`, estados de `contracts/ui-routes.md` e região `aria-live="polite"`
- [X] T046 [US1] Criar a rota `frontend/src/app/(painel)/produtos/page.tsx` com `<Suspense>` envolvendo `ProductsScreen`

**Checkpoint**: US1 funcional e testada de forma independente

---

## Phase 4: User Story 2 - Criar produto em rascunho e editá-lo (Priority: P1)

**Goal**: criar produto em rascunho e ir à sua página; editar nome e slug em qualquer estado; página do produto pelo endereço.

**Independent Test**: criar "Camiseta básica" só com o nome, conferir Rascunho, slug gerado e zero variantes na página do produto; conflito de slug; renomear mantendo o slug; recarregar a página do produto.

### Tests for User Story 2 ⚠️

- [X] T047 [P] [US2] Escrever testes de `ProductFormDialog` em `frontend/src/catalog/ui/ProductFormDialog.test.tsx`: criação e edição (preenchida com `data-model.md` `Product.name` e `Product.slug`); textos de ajuda do slug; nome vazio bloqueado no campo; envio único; `409` no campo slug com dados mantidos; `422`, `403`, `401` com sessão ativa, `503` com dados mantidos; `network`/`unexpected` com aviso de resultado incerto e sem reenvio; `404` na edição chama `onUnavailable`; fechar com alterações pede descarte (`useUnsavedChanges`); envio desabilitado quando a recarga de permissões retira a escrita, mantendo o diálogo aberto com "Você não tem permissão para esta ação."
- [X] T048 [P] [US2] Escrever testes de `ProductHeader` em `frontend/src/catalog/ui/ProductHeader.test.tsx`: nome como título, slug, selo de estado, variantes ativas, link "Voltar aos produtos" com `selectProductsBackHref`; "Editar produto" só com escrita
- [X] T049 [P] [US2] Escrever testes de `ProductDetailScreen` em `frontend/src/catalog/ui/ProductDetailScreen.test.tsx`: id não-UUID → "Este produto não está disponível." sem chamadas; carregamento; `404` → mensagem neutra com link para a lista; falha com "Tentar novamente"; pronto com cabeçalho e seções; sem leitura → `AccessDenied`; "Produto atualizado." após editar e recarga do produto; `404` na edição → mensagem de indisponibilidade
- [X] T050 [P] [US2] Escrever testes da jornada de criação em `frontend/src/catalog/ui/ProductsScreen.create.test.tsx` e `frontend/src/catalog/ui/ProductDetailScreen.notice.test.tsx`: "Novo produto" → criar → `router.push('/produtos/{id}')`; a página do produto mostra "Produto criado." uma única vez (lido de `ProductsState.notice` e limpo com `productNoticeShown`; recarregar não repete); aviso de resultado incerto recarrega a lista e mantém os dados
- [X] T051 [P] [US2] Escrever teste da rota em `frontend/src/app/app.test.tsx` importando `./(painel)/produtos/[produtoId]/page` com `useParams` simulado

### Implementation for User Story 2

- [X] T052 [US2] Implementar `ProductFormDialog` em `frontend/src/catalog/ui/ProductFormDialog.tsx` sobre o `Dialog` compartilhado, com `toCreateProductInput`/`toUpdateProductInput` (`data-model.md` `ProductDraft.name`, `ProductDraft.slug`) e `productErrorMessage`
- [X] T053 [P] [US2] Implementar `ProductHeader` (dados e ação de editar) em `frontend/src/catalog/ui/ProductHeader.tsx`
- [X] T054 [US2] Implementar `ProductDetailScreen` em `frontend/src/catalog/ui/ProductDetailScreen.tsx`: `useParams`, validação de UUID, `loadProduct`, estados, região de status, abertura do formulário de edição e recarga após sucesso ou incerteza
- [X] T055 [US2] Integrar "Novo produto" em `frontend/src/catalog/ui/ProductsScreen.tsx` (abre o diálogo; sucesso → `router.push` para a página do produto) e, em `frontend/src/catalog/ui/ProductDetailScreen.tsx`, exibir "Produto criado." na região de status a partir de `selectProductNotice` (`data-model.md` `ProductsState.notice`) e despachar `productNoticeShown`
- [X] T056 [US2] Criar a rota `frontend/src/app/(painel)/produtos/[produtoId]/page.tsx` com `<Suspense>` envolvendo `ProductDetailScreen`

**Checkpoint**: produto criado em rascunho e editável; página do produto funcional

---

## Phase 5: User Story 3 - Cadastrar e editar variantes com SKU e opções (Priority: P1)

**Goal**: listar, criar e editar variantes ativas com SKU e opções livres, sem perder opções na edição.

**Independent Test**: no produto, criar `cam-azul-m` (Tamanho M, Cor Azul), provocar conflito de SKU e de combinação, criar sem opções, editar Tamanho para G preservando Cor.

### Tests for User Story 3 ⚠️

- [X] T057 [P] [US3] Escrever testes de `VariantTable` em `frontend/src/catalog/ui/VariantTable.test.tsx`: colunas SKU, Opções ("Tamanho: M · Cor: Azul"; vazio → "Sem opções"), Estado (`data-model.md` `Variant.status`); "Editar X"/"Arquivar X" só em ativas e com escrita; texto como texto
- [X] T058 [P] [US3] Escrever testes de `VariantFormDialog` em `frontend/src/catalog/ui/VariantFormDialog.test.tsx`: adicionar/remover linhas com rótulos "Nome da opção N"/"Valor da opção N"/"Remover opção N"; zero linhas permitido; erros de `validateVariantDraft` no SKU e por linha antes do envio (`data-model.md` `VariantDraft.sku`, `VariantDraft.options`); `datalist` com `selectOptionNameSuggestions`; edição preenchida com todas as `Variant.options` e envio do conjunto completo (remover uma linha só remove essa opção); `409` `duplicate_sku` no campo SKU, `duplicate_variant_combination` nas opções, sem `reason` como erro geral; `404`, `403`, `401`, `503`, `network` como em T047; envio único; descarte; escrita retirada mantém o diálogo
- [X] T059 [P] [US3] Escrever testes da seção de variantes em `frontend/src/catalog/ui/ProductDetailScreen.variants.test.tsx`: carregamento, vazio ("Nenhuma variante cadastrada." e "Nova variante" com escrita), falha com "Tentar novamente", paginação com `ListPagination`; após criar → página 1 de variantes e recarga do produto (contagem atualizada); após editar → mesma página; `404` na edição recarrega produto e variantes

### Implementation for User Story 3

- [X] T060 [P] [US3] Implementar `VariantTable` em `frontend/src/catalog/ui/VariantTable.tsx`
- [X] T061 [US3] Implementar `VariantFormDialog` em `frontend/src/catalog/ui/VariantFormDialog.tsx` com `rowId` estável gerado no componente e `toVariantInput`
- [X] T062 [US3] Integrar a seção "Variantes" em `frontend/src/catalog/ui/ProductDetailScreen.tsx` (página local de variantes, `loadVariantPage`, abertura dos diálogos, recargas e mensagens de sucesso)

**Checkpoint**: gate "criar produto → criar variante" atendido

---

## Phase 6: User Story 4 - Ativar, arquivar e reativar produto; arquivar variante (Priority: P2)

**Goal**: mudanças de estado com confirmação, orientação de variante ativa e recusas explicadas.

**Independent Test**: ativar sem variantes (recusa explicada), ativar com variante, recusar arquivamento da última variante ativa de produto ativo, arquivar e reativar o produto, arquivar variante de rascunho.

### Tests for User Story 4 ⚠️

- [X] T063 [P] [US4] Escrever testes de `ProductStatusDialog` em `frontend/src/catalog/ui/ProductStatusDialog.test.tsx`: textos por transição com o nome do produto; cancelar não chama o gateway; orientação quando `needsActiveVariantHint` (`data-model.md` `Product.activeVariantCount`), sem bloquear a confirmação; `422` na ativação → mensagem + ação "Adicionar variante"; `404`, `403`, `503`, `network` (incerto, sem reenvio); envio único
- [X] T064 [P] [US4] Escrever testes de `ArchiveVariantDialog` em `frontend/src/catalog/ui/ArchiveVariantDialog.test.tsx`: SKU e avisos de irreversibilidade, SKU reservado e preço preservado; cancelar não envia; `409` → "Arquive o produto antes" com variante mantida; `404`, `403`, `network`; envio único
- [X] T065 [P] [US4] Escrever testes da jornada em `frontend/src/catalog/ui/ProductDetailScreen.status.test.tsx`: ações conforme `productTransitions` para cada `Product.status`; após confirmar, "Produto ativado."/"Produto arquivado."/"Produto reativado." e recarga; "Adicionar variante" abre o formulário de variante; arquivar variante recarrega produto e variantes; leitura sem ações de estado

### Implementation for User Story 4

- [X] T066 [P] [US4] Implementar `ProductStatusDialog` em `frontend/src/catalog/ui/ProductStatusDialog.tsx`
- [X] T067 [P] [US4] Implementar `ArchiveVariantDialog` em `frontend/src/catalog/ui/ArchiveVariantDialog.tsx`
- [X] T068 [US4] Integrar ações de estado e texto auxiliar em `frontend/src/catalog/ui/ProductHeader.tsx` e os diálogos em `frontend/src/catalog/ui/ProductDetailScreen.tsx`

**Checkpoint**: ciclo de vida completo do produto e da variante

---

## Phase 7: User Story 5 - Perfil somente leitura e troca de loja (Priority: P2)

**Goal**: auditor sem ações de escrita; nada da loja anterior após a troca, na lista ou na página do produto.

**Independent Test**: como auditor, nenhuma ação de escrita; com duas lojas, trocar a partir da lista e da página do produto, inclusive com respostas atrasadas.

### Tests for User Story 5 ⚠️

- [X] T069 [P] [US5] Escrever testes em `frontend/src/catalog/ui/ProductsScreen.readonly.test.tsx` e `frontend/src/catalog/ui/ProductDetailScreen.readonly.test.tsx`: só leitura → nenhuma ação de criar, editar, ativar, arquivar, reativar, nova variante, editar/arquivar variante ou editar categorias; `403` em mutação → aviso, dados mantidos e `handleForbidden`
- [X] T070 [P] [US5] Escrever testes de troca de loja em `frontend/src/catalog/ui/ProductsScreen.tenantSwitch.test.tsx` e `frontend/src/catalog/ui/ProductDetailScreen.tenantSwitch.test.tsx`: lista da A carregando + troca → nenhuma linha da A na B, página 1 sem filtro; página do produto da A com produto, variantes e categorias pendentes + troca → `router.replace('/produtos')`, `productListApplied` e nenhum dado da A; formulário com alterações → confirmação de descarte da Etapa 3; operações bloqueadas durante a troca
- [X] T071 [P] [US5] Escrever testes de sessão em `frontend/src/catalog/ui/ProductDetailScreen.session.test.tsx`: `401` em consulta segue a renovação; renovação recusada leva ao login; mutação não é repetida

### Implementation for User Story 5

- [X] T072 [US5] Ajustar `frontend/src/catalog/ui/ProductsScreen.tsx` e `frontend/src/catalog/ui/ProductDetailScreen.tsx` para `listRequired`, bloqueio durante a troca e diálogos que permanecem abertos sem escrita (envio desabilitado), até os testes de T069–T071 passarem

**Checkpoint**: gate de entrega com perfil sem escrita e duas lojas

---

## Phase 8: User Story 7 - Correção da Etapa 4: página de categorias além do limite (Priority: P2)

**Goal**: a lista de categorias respeita o deslocamento máximo de 10.000 itens (FR-031).

**Independent Test**: `/categorias?pagina=402` e `?pagina=999999` mostram o aviso de fim sem consulta; na 401 completa, "Próxima página" desabilitada; demais comportamentos da Etapa 4 inalterados.

**Independência**: depende só da Phase 2; pode correr em paralelo com US1–US5.

### Tests for User Story 7 ⚠️

- [X] T073 [P] [US7] Acrescentar em `frontend/src/catalog/domain/categoryPagination.test.ts` os casos de `hasNextPage(count, page)` com o limite (401 com 25 itens → `false`) e manter os existentes
- [X] T074 [P] [US7] Acrescentar em `frontend/src/catalog/ui/CategoriesScreen.test.tsx` os casos `?pagina=402` e `?pagina=999999` (aviso de fim com "Ir para a primeira página", nenhuma chamada a `list`, sem mensagem de erro) e próxima desabilitada na 401 completa

### Implementation for User Story 7

- [X] T075 [US7] Ajustar `frontend/src/catalog/domain/categoryPagination.ts` (`hasNextPage` com página) e `frontend/src/catalog/ui/CategoriesScreen.tsx` para não despachar `loadCategoryPage` além do limite e mostrar o aviso de fim; substituir a lógica de `frontend/src/catalog/ui/CategoryPagination.tsx` pelo `ListPagination` (ou delegar a ele), mantendo `CategoryPagination.test.tsx` e as demais suítes da Etapa 4 verdes — inclusive `frontend/src/catalog/application/categoryThunks.test.ts` (índice de opções de pai até 1.000, que fica dentro do limite; US7 cenário 4)

**Checkpoint**: regressão da Etapa 4 corrigida

---

## Phase 9: User Story 6 - Associar categorias ao produto (Priority: P3)

**Goal**: ver e editar as categorias do produto com substituição completa, sem perder associações.

**Independent Test**: associar "Roupas" e "Camisetas", recarregar e conferir; remover "Roupas" mantendo "Camisetas"; desmarcar todas.

### Tests for User Story 6 ⚠️

- [X] T076 [P] [US6] Escrever testes de `ProductCategoriesSection` em `frontend/src/catalog/ui/ProductCategoriesSection.test.tsx`: nomes na ordem recebida; "Nenhuma categoria associada."; falha com "Tentar novamente" e **sem** "Editar categorias"; carregando sem ação de editar; "Editar categorias" só com escrita e leitura pronta
- [X] T077 [P] [US6] Escrever testes de `ProductCategoriesDialog` em `frontend/src/catalog/ui/ProductCategoriesDialog.test.tsx`: `fieldset`/`legend`, filtro rotulado, associadas marcadas, associada fora do índice marcada e preservada no envio; aviso de opções incompletas (`index.truncated`); falha do índice com "Tentar novamente"; envio de `toAssignment` com a lista completa (vazia ao desmarcar todas); `404` → mensagem "Nenhuma categoria foi alterada.", recarga de produto, associações e índice, diálogo aberto com a seleção restante; `403`, `503`, `network` (incerto, sem reenvio); envio único; fechar com alterações pede descarte; escrita retirada mantém o diálogo com envio desabilitado
- [X] T078 [P] [US6] Escrever testes da jornada em `frontend/src/catalog/ui/ProductDetailScreen.categories.test.tsx`: `loadProductCategories` ao abrir; `loadCategoryIndex` ao abrir o diálogo; "Categorias atualizadas." e recarga das associações após salvar; `404` do produto durante o salvamento leva à mensagem neutra

### Implementation for User Story 6

- [X] T079 [P] [US6] Implementar `ProductCategoriesSection` em `frontend/src/catalog/ui/ProductCategoriesSection.tsx`
- [X] T080 [US6] Implementar `ProductCategoriesDialog` em `frontend/src/catalog/ui/ProductCategoriesDialog.tsx` com `categoryChoices`, `filterChoices`, `toAssignment` e `isSelectionDirty`
- [X] T081 [US6] Integrar a seção e o diálogo em `frontend/src/catalog/ui/ProductDetailScreen.tsx`

**Checkpoint**: Etapa 5 completa no escopo da spec

---

## Phase 10: Polish & Cross-Cutting Concerns

- [X] T082 [P] Conferir a 320 px (jsdom não mede layout): classes sem larguras fixas em tabelas, linhas de opção, cabeçalho e diálogos; diálogos com rolagem vertical em telas baixas (`max-h` e `overflow-y-auto`, como na convergência da Etapa 4) em `frontend/src/catalog/ui/*.tsx` e `frontend/src/catalog/ui/catalogStyles.ts`
- [X] T083 [P] Revisar acessibilidade: rótulos, `aria-invalid`/`aria-describedby`, `role="alert"` no erro geral, região `aria-live` única por página, foco devolvido ao fechar diálogos ou ao título quando a ação de origem sumir (variante arquivada, produto indisponível)
- [X] T084 Executar os gates da CI em `frontend/` (`npm ci`, `npm run lint`, `npm run format:check`, `npm test`, `npm run api:generate`, `git ls-files --error-unmatch` dos tipos gerados, `git diff --exit-code -- src/api/generated` após versionar os tipos, `npm run build`) e corrigir o que falhar dentro do escopo
- [X] T085 Executar o roteiro de `specs/003-produtos-variantes/quickstart.md` contra o backend local e registrar o resultado de cada linha
- [ ] T086 Atualizar `docs/frontend_admin_plano.md`: linha da Etapa 5 (inclui categorias do produto e a correção da Etapa 4), seção "Evidências da etapa 5" com gates e roteiro, e marcar a etapa concluída só após o aceite

- [X] T087 Antes do PR, comparar `docs/openapi-admin-*.yaml` e os ADRs copiados com a `main` do backend (`../fdc_backend`): se a descrição duplicada do login já tiver sido corrigida na origem, copiar de novo `docs/openapi-admin-identity.yaml`, rodar `npm run api:generate` em `frontend/` e confirmar que não há diferença nos tipos; senão, registrar o ajuste local no relato final e em "Evidências da etapa 5" de `docs/frontend_admin_plano.md` (princípio II)
---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)** → **Foundational (Phase 2)** → histórias.
- **US1 (P1)** → **US2 (P1)** (a criação vive na lista e leva à página do produto) → **US3 (P1)**
  (variantes na página do produto) → **US4 (P2)** (ações no cabeçalho e na tabela de variantes).
- **US5 (P2)** depois de US1–US4 (cobre as telas já existentes).
- **US7 (P2)** depende só da Phase 2; pode correr em paralelo com qualquer história.
- **US6 (P3)** depois de US2 (página do produto); independente de US3–US5.
- **Polish** depois das histórias desejadas; T087 por último, antes do PR.

### Dentro da Phase 2

- T002 antes de T021/T023 (thunks usam `catalogThunk.ts`).
- T003 → T004; T005 → T006; T007 → T008; T009 → T010; T011 → T012; T013 → T014.
- T006, T008, T010 → T015 → T016 → T017; T015 → T018 → T019; T015 → T020.
- T020 → T021 → T022 → T025 → T026; T020 → T023 → T024 → T027 → T028; T026, T028 → T029 →
  T030 → T031 → T032.
- T033 → T034; T035 → T036 (independentes do estado).

### Within Each User Story

- Testes primeiro (devem falhar), depois implementação, depois integração na tela.

### Parallel Opportunities

- Phase 2: T003, T005, T007, T009, T011, T013 em paralelo; T016, T018 e T020 após T015; T033 e
  T035 a qualquer momento.
- US1: T037–T041 em paralelo; T043 e T044 em paralelo.
- US2: T047–T051 em paralelo.
- US3: T057–T059 em paralelo.
- US4: T063–T065 em paralelo; T066 e T067 em paralelo.
- US5: T069–T071 em paralelo.
- US7: T073 e T074 em paralelo; a fase inteira em paralelo com US1–US5.
- US6: T076–T078 em paralelo.

---

## Parallel Example: User Story 1

```text
Task: "T038 [US1] Testes de ProductTable em frontend/src/catalog/ui/ProductTable.test.tsx"
Task: "T039 [US1] Testes de ProductStatusFilter em frontend/src/catalog/ui/ProductStatusFilter.test.tsx"
Task: "T040 [US1] Testes de ProductsScreen em frontend/src/catalog/ui/ProductsScreen.test.tsx"
Task: "T041 [US1] Teste da rota em frontend/src/app/app.test.tsx"
```

## Parallel Example: User Story 3

```text
Task: "T057 [US3] Testes de VariantTable em frontend/src/catalog/ui/VariantTable.test.tsx"
Task: "T058 [US3] Testes de VariantFormDialog em frontend/src/catalog/ui/VariantFormDialog.test.tsx"
Task: "T059 [US3] Seção de variantes em frontend/src/catalog/ui/ProductDetailScreen.variants.test.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1 e Phase 2.
2. Phase 3 (US1): lista paginada com filtro, permissões e estados.
3. **Parar e validar**: testes da US1 e linhas 1, 17 e 18 do quickstart (com produtos criados
   pela API).

### Incremental Delivery

1. Fundação → US1 → US2 (criar produto, passo do gate) → US3 (criar variante, passo do gate) →
   US4 (estados) → US5 (leitura e troca de loja) → US6 (categorias) → Polish.
2. US7 pode entrar logo após a Fundação, por ser uma correção independente e pequena.
3. Cada história é validada pelos seus testes antes da seguinte.

---

## Notes

- [P] = arquivos diferentes, sem dependência de tarefas incompletas.
- [Story] liga a tarefa à história para rastreabilidade.
- Confirmar que cada teste falha antes de implementar; nas refatorações, a suíte existente fica
  verde antes e depois.
- Não fazer commit, push nem criar branch sem pedido explícito.

## Phase 11: Convergence

- [X] T088 Fechar o formulário de variante (edição) e a confirmação de arquivar variante quando o servidor responder `404`, recarregando produto e variantes e exibindo "Esta variante ou o produto não está mais disponível." / "Esta variante não está mais disponível." na região de status da página, com testes em `frontend/src/catalog/ui/VariantFormDialog.test.tsx`, `frontend/src/catalog/ui/ArchiveVariantDialog.test.tsx` e `frontend/src/catalog/ui/ProductDetailScreen.variants.test.tsx` per FR-022 (partial)
