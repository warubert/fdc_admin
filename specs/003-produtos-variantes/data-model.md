# Data Model: Produtos e variantes

**Feature**: [spec.md](spec.md) | **Research**: [research.md](research.md)

Tipos do domínio em `frontend/src/catalog/domain/` (sem React, Next, Redux ou HTTP). A tradução
do formato de transporte (snake_case) acontece nos gateways HTTP. Produto, variante e associação
de categorias são tipos, portas e slices distintos (Princípio V).

## Product

| Campo | Tipo | Origem (contrato) | Regras |
|-------|------|-------------------|--------|
| `id` | `string` (UUID) | `id` | Identificador estável |
| `name` | `string` | `name` | Não vazio (servidor remove espaços nas extremidades) |
| `slug` | `string` | `slug` | Único entre produtos da loja; gerado se omitido; estável ao renomear (ADR-004) |
| `status` | `ProductStatus` | `status` | `'draft' \| 'active' \| 'archived'` |
| `activeVariantCount` | `number` | `variant_count` | Inteiro ≥ 0; conta só variantes **ativas** |

Validação de transporte: item sem esses campos com os tipos acima, ou com `status` fora do
enum, é tratado como `unexpected`.

Rótulos: `draft` → "Rascunho", `active` → "Ativo", `archived` → "Arquivado".

### ProductDraft (formulário)

| Campo | Tipo | Regras |
|-------|------|--------|
| `name` | `string` | Obrigatório: `trim()` não vazio (FR-009) |
| `slug` | `string` | Opcional; em branco → `null` no envio |

Transformações puras (`product.ts`):

- `validateProductDraft(draft) → { name?: 'required' }`.
- `toCreateProductInput(draft) → ProductInput` (`{ name, slug: string | null }`).
- `toUpdateProductInput(draft, original) → ProductInput` — slug em branco ou igual ao original
  vira `null` (servidor mantém o atual; FR-007).
- `draftFromProduct(product)`, `isProductDraftDirty(draft, baseline)`.

### Transições de estado (`productTransitions(status)`)

| Estado atual | Ações oferecidas | Operação da API | Resultado esperado |
|--------------|------------------|-----------------|--------------------|
| `draft` | Ativar, Arquivar | `activate`, `archive` | `active` (exige ≥ 1 variante ativa) / `archived` |
| `active` | Arquivar | `archive` | `archived` |
| `archived` | Reativar | `activate` | `active` (exige ≥ 1 variante ativa) |

`needsActiveVariantHint(product, transition) = transition ∈ {activate, reactivate} &&
activeVariantCount === 0` — só orienta; o servidor decide (FR-018).

## Variant

| Campo | Tipo | Origem (contrato) | Regras |
|-------|------|-------------------|--------|
| `id` | `string` (UUID) | `id` | — |
| `productId` | `string` (UUID) | `product_id` | Produto dono |
| `sku` | `string` | `sku` | Obrigatório; servidor remove espaços e põe em maiúsculas; único na loja, inclusive arquivadas |
| `options` | `VariantOption[]` | `options` | Pode ser vazio; ordem do servidor |
| `status` | `VariantStatus` | `status` | `'active' \| 'archived'` |

`VariantOption = { name: string; value: string }`. Nomes únicos na variante (sem diferenciar
maiúsculas); combinação única no produto (servidor).

### VariantDraft (formulário)

| Campo | Tipo | Regras |
|-------|------|--------|
| `sku` | `string` | Obrigatório: `trim()` não vazio |
| `options` | `OptionRow[]` | `OptionRow = { rowId: string; name: string; value: string }`; zero ou mais |

Transformações puras (`variant.ts`):

- `validateVariantDraft(draft) → VariantDraftErrors`, onde
  `VariantDraftErrors = { sku?: 'required'; rows: Record<rowId, { name?: 'required' | 'duplicate'; value?: 'required' }> }`;
  nomes comparados com `trim().toLocaleLowerCase('pt-BR')`; todas as linhas repetidas são
  marcadas.
- `hasDraftErrors(errors) → boolean`.
- `toVariantInput(draft) → VariantInput` (`{ sku, options: { name, value }[] }`) — conjunto
  **completo** das linhas, na ordem do formulário (FR-014).
- `draftFromVariant(variant, newRowId)` — uma linha por opção atual; `isVariantDraftDirty`.
- `optionNameSuggestions(variants) → string[]` — nomes distintos (primeira grafia), ordenados
  `pt-BR`.
- `canEditVariant(variant) = canArchiveVariant(variant) = status === 'active'`.

## Associação produto–categoria

| Conceito | Regra |
|----------|-------|
| Leitura | lista completa de `Category` (tipo da Etapa 4), ordem do servidor (`lower(name)`, `id`) |
| Seleção | `Set` de ids no estado local do diálogo, iniciada pelas associadas lidas |
| Envio | `toAssignment(selection) → string[]` — ids únicos, ordem estável; vazio remove todas |

Funções puras (`productCategories.ts`):

- `selectionFrom(associated) → ReadonlySet<string>`.
- `categoryChoices(index, associated) → CategoryChoice[]` — une o índice (até 1.000) e as
  associadas fora dele; ordena por nome `pt-BR`. `CategoryChoice = { id, name }`.
- `filterChoices(choices, text, selection)` — contém, sem maiúsculas e acentos; mantém as
  selecionadas visíveis.
- `isSelectionDirty(selection, baseline)`.

## Paginação de listas (`listPagination.ts`, comum a categorias e produtos)

| Conceito | Regra |
|----------|-------|
| `MAX_LIST_OFFSET` | 10.000 (contrato v1.2.0) |
| `parsePageParam(raw)` | ausente → 1; só `^[1-9][0-9]*$`; inválido → `{ page: 1, normalized: true }` (movido da Etapa 4) |
| `pageOffset(page, size)` | `(page - 1) * size` |
| `isBeyondOffsetLimit(page, size)` | `pageOffset(page, size) > MAX_LIST_OFFSET` (com 25: página > 401) |
| `hasNextPage(count, page, size)` | `count === size && !isBeyondOffsetLimit(page + 1, size)` |
| Fim da lista | página `N > 1` com 0 itens, ou página além do limite (sem consulta) |

`categoryPagination.ts` mantém sua API (`CATEGORY_PAGE_SIZE`, `pageOffset(page)`,
`hasNextPage(count)`, `pageAfterDelete`, constantes do índice) delegando ao módulo comum, e
ganha `hasNextPage(count, page)` com o limite (FR-031).

### Lista de produtos (`productPagination.ts`)

| Conceito | Regra |
|----------|-------|
| `PRODUCT_PAGE_SIZE` | 25 |
| `parseStatusParam(raw)` | `rascunho` → `draft`, `ativo` → `active`, `arquivado` → `archived`; ausente → `null` (Todos); outro valor → `{ status: null, normalized: true }` |
| `productsHref({ page, status })` | `/produtos` + `pagina` (se > 1) + `estado` (se houver) |
| `VARIANT_PAGE_SIZE` | 25 (página das variantes no estado local) |

## CatalogError (ampliado)

`{ kind: CatalogErrorKind; reason?: 'duplicate_sku' | 'duplicate_variant_combination' }` —
`reason` só aparece com `kind = 'conflict'` vindo do `VariantGateway` (R6). O tipo existente
continua válido para categorias.

Mapa de status por operação (restante → `unexpected`; `TypeError` → `network`):

| Operação | Sucesso | 401 | 403 | 404 | 409 | 422 | 503 |
|----------|---------|-----|-----|-----|-----|-----|-----|
| `products.list` | 200 (array) | unauthorized | forbidden | — | — | validation | unavailable |
| `products.get` | 200 (objeto) | unauthorized | forbidden | not_found | — | — | unavailable |
| `products.create` | 201 (`{ id }`) | unauthorized | forbidden | — | conflict (slug) | validation | unavailable |
| `products.update` | 204 | unauthorized | forbidden | not_found | conflict (slug) | validation | unavailable |
| `products.activate` | 204 | unauthorized | forbidden | not_found | — | validation (sem variante ativa) | unavailable |
| `products.archive` | 204 | unauthorized | forbidden | not_found | — | — | unavailable |
| `products.listCategories` | 200 (array) | unauthorized | forbidden | not_found | — | — | unavailable |
| `products.replaceCategories` | 204 | unauthorized | forbidden | not_found (produto ou categoria) | — | validation | unavailable |
| `variants.list` | 200 (array) | unauthorized | forbidden | — | — | validation | unavailable |
| `variants.create` | 201 (`{ id }`) | unauthorized | forbidden | not_found (produto) | conflict + `reason` | validation | unavailable |
| `variants.update` | 204 | unauthorized | forbidden | not_found (produto ou variante) | conflict + `reason` | validation | unavailable |
| `variants.archive` | 204 | unauthorized | forbidden | not_found | conflict (última ativa) | — | unavailable |

`isUncertain(error)` da Etapa 4 vale para todas as mutações.

## Estado

### Slice `products`

```text
ProductsState
├── list
│   ├── status: 'idle' | 'loading' | 'ready' | 'failed'
│   ├── page: number                # da URL
│   ├── statusFilter: ProductStatus | null
│   ├── items: Product[]
│   ├── error: CatalogError | null
│   ├── requestId: string | null
│   └── firstPageRequired: boolean  # após troca de loja
├── current
│   ├── productId: string | null
│   ├── status: 'idle' | 'loading' | 'ready' | 'failed'
│   ├── product: Product | null
│   ├── error: CatalogError | null  # not_found → "produto não disponível"
│   └── requestId: string | null
├── categories                      # associações do produto `current`
│   ├── productId: string | null
│   ├── status: 'idle' | 'loading' | 'ready' | 'failed'
│   ├── items: Category[]           # lista completa, na ordem do servidor
│   ├── error: CatalogError | null
│   └── requestId: string | null
├── listRequired: boolean           # após troca de loja, a página do produto volta à lista
└── notice: { productId: string; kind: 'created' } | null  # aviso a exibir uma vez na página do produto
```

Transições:

- `loadProductPage.pending/fulfilled/rejected` → como `categories.page` (só o `requestId` mais
  recente; itens anteriores mantidos até a resposta); `pending` guarda `page` e `statusFilter`.
- `loadProduct.pending` com outro `productId` → limpa `product`, `categories`; mesmo id mantém o
  produto exibido durante a recarga.
- `loadProduct.rejected` com `not_found` → `product = null`, `error = not_found`.
- `loadProductCategories.*` → `categories`, aceitando só o `requestId` mais recente; `rejected`
  mantém itens anteriores do mesmo produto.
- `tenantContextReset` → estado inicial com `firstPageRequired` e `listRequired` = `reason ===
  'switch'`; `sessionEnded` → estado inicial.
- `productFirstPageApplied`, `productListApplied` → limpam as marcas.
- `createProduct.fulfilled` → `notice = { productId: id, kind: 'created' }`; `productNoticeShown`,
  `tenantContextReset` e `sessionEnded` → `notice = null`. O aviso sobrevive à navegação para a
  página do produto, mas não a uma recarga (o store é só de memória), então "Produto criado." não
  se repete.

### Slice `variants`

```text
VariantsState
├── productId: string | null
├── page: number                   # página carregada; a página pedida é estado local da tela
├── status: 'idle' | 'loading' | 'ready' | 'failed'
├── items: Variant[]
├── error: CatalogError | null
└── requestId: string | null
```

- `loadVariantPage({ productId, page })` → como as demais páginas; `pending` com outro
  `productId` limpa os itens.
- `tenantContextReset`, `sessionEnded` → estado inicial.

Mutações (`createProduct`, `updateProduct`, `activateProduct`, `archiveProduct`,
`replaceProductCategories`, `createVariant`, `updateVariant`, `archiveVariant`) não alteram os
dados dos slices; o componente decide mensagens e despacha as recargas (R8, R12, R14). A única
exceção é `createProduct.fulfilled`, que grava `notice`, porque a mensagem de sucesso precisa
atravessar a navegação para a página do produto.

Selectors: conforme [contracts/products-state.md](contracts/products-state.md#selectors).
