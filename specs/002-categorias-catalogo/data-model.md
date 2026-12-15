# Data Model: Categorias do catálogo

**Feature**: [spec.md](spec.md) | **Research**: [research.md](research.md)

Tipos do domínio em `frontend/src/catalog/domain/` (sem React, Next, Redux ou HTTP). A
tradução do formato de transporte (snake_case) acontece no gateway HTTP.

## Category

| Campo | Tipo | Origem (contrato) | Regras |
|-------|------|-------------------|--------|
| `id` | `string` (UUID) | `id` | Identificador estável |
| `name` | `string` | `name` | Não vazio (servidor remove espaços nas extremidades) |
| `slug` | `string` | `slug` | Único por loja entre categorias; normalizado pelo servidor; não muda ao renomear (ADR-004) |
| `parentId` | `string \| null` | `parent_category_id` | Categoria da mesma loja; `null` = nível superior |

Validação de transporte: resposta com item sem `id`, `name` ou `slug` como texto, ou com
`parent_category_id` diferente de texto/`null`, é tratada como `unexpected`.

## CategoryDraft (formulário)

| Campo | Tipo | Regras |
|-------|------|--------|
| `name` | `string` | Obrigatório: `name.trim()` não vazio (FR-011) |
| `slug` | `string` | Opcional; em branco → `null` no envio |
| `parentId` | `string \| null` | `null` = "Sem categoria pai" |

Transformações puras:

- `validateCategoryDraft(draft) → { name?: 'required' }`.
- `toCreateInput(draft) → CategoryInput` (`{ name, slug: string | null, parentId: string | null }`,
  ver [porta](contracts/category-gateway.md)) — slug em branco vira `null` (servidor gera a
  partir do nome).
- `toUpdateInput(draft, original) → CategoryInput` — `parentId` **sempre** presente com o pai
  pretendido (FR-008; o gateway o envia como `parent_category_id`, obrigatório no contrato
  `CategoryUpdate`); slug em branco ou igual ao original vira `null` (servidor mantém o atual).
- `draftFromCategory(category) → CategoryDraft` e `isDraftDirty(draft, baseline) → boolean`.

## Hierarquia

Relação pai/filho por `parentId`, no máximo um pai, sem ciclos (ADR-004). Funções puras sobre o
índice:

- `descendantIds(categories, id) → Set<string>` — percorre filhos transitivamente; tolera ciclos
  já existentes nos dados (não entra em laço).
- `parentOptions(categories, { editingId?, currentParentId? }) → ParentOption[]` — exclui
  `editingId` e seus descendentes; inclui `currentParentId` mesmo fora do índice (rótulo
  neutro); ordena por nome (`pt-BR`).
- `filterParentOptions(options, text, selectedId) → ParentOption[]` — contém, ignorando
  maiúsculas e acentos; mantém a opção selecionada.
- `parentLabel(index, parentId) → { kind: 'none' } | { kind: 'named', name } | { kind: 'unknown' }`
  (FR-005).

`ParentOption = { id: string, name: string | null }` (`name` nulo = pai fora do índice).

## Paginação

| Conceito | Regra |
|----------|-------|
| `CATEGORY_PAGE_SIZE` | 25 |
| `parsePageParam(raw)` | `null`/ausente → 1; só `^[1-9][0-9]*$` é válido; inválido → `{ page: 1, normalized: true }` |
| `pageOffset(page)` | `(page - 1) * 25` |
| `hasNextPage(count)` | `count === 25` |
| Fim da lista | página `N > 1` com 0 itens |
| `pageAfterDelete(page, remaining)` | `remaining === 0 && page > 1` → `page - 1`; senão `page` |

## Índice de categorias

| Conceito | Regra |
|----------|-------|
| `INDEX_PAGE_SIZE` | 100 (máximo do contrato) |
| `INDEX_MAX_PAGES` | 10 (teto de 1.000) |
| Conclusão | página com < 100 itens, ou 10 páginas lidas |
| `truncated` | `true` se a 10ª página veio com 100 itens |

## CatalogError

`{ kind: 'unauthorized' | 'forbidden' | 'not_found' | 'conflict' | 'validation' | 'unavailable' | 'network' | 'unexpected' }`

Mapa de status por operação (o restante → `unexpected`):

| Operação | Sucesso | 401 | 403 | 404 | 409 | 422 | 503 |
|----------|---------|-----|-----|-----|-----|-----|-----|
| `list` | 200 (array) | unauthorized | forbidden | — | — | validation | unavailable |
| `create` | 201 (`{ id }`) | unauthorized | forbidden | not_found (pai) | conflict (slug) | validation | unavailable |
| `update` | 204 | unauthorized | forbidden | not_found (categoria ou pai, R5) | conflict (slug) | validation | unavailable |
| `remove` | 204 | unauthorized | forbidden | not_found | conflict (em uso) | — | unavailable |

`isUncertain(error) = kind ∈ { network, unexpected }` — só relevante para mutações (R7).

## Estado (slice `categories`)

```text
CategoriesState
├── page
│   ├── status: 'idle' | 'loading' | 'ready' | 'failed'
│   ├── number: number            # página pedida (da URL)
│   ├── items: Category[]
│   ├── error: CatalogError | null
│   ├── requestId: string | null  # último pedido aceito (R3)
│   └── firstPageRequired: boolean # true após troca de loja até a tela voltar à página 1
└── index
    ├── status: 'idle' | 'loading' | 'ready' | 'failed'
    ├── items: Category[]
    ├── truncated: boolean
    ├── error: CatalogError | null
    └── requestId: string | null  # último pedido aceito (R3)
```

Transições:

- `loadCategoryPage.pending` → `page.status = 'loading'`, `number`, `requestId`; itens anteriores
  mantidos até a resposta (evita piscar).
- `loadCategoryPage.fulfilled` (mesmo `requestId`) → `ready`, itens; outro `requestId` →
  ignorado.
- `loadCategoryPage.rejected` (não descartado, mesmo `requestId`) → `failed`, erro.
- `loadCategoryIndex.*` → análogo em `index`, com `truncated`.
- `tenantContextReset` → estado inicial com `page.firstPageRequired = true` quando
  `reason = 'switch'`; `sessionEnded` → estado inicial (`firstPageRequired = false`).
- `firstPageApplied` (ação do slice) → `page.firstPageRequired = false`; a tela a despacha
  depois de normalizar o endereço para a página 1 (FR-003a).

Mutações (`createCategory`, `updateCategory`, `deleteCategory`) não alteram o slice; o
componente decide a mensagem pelo resultado e despacha as recargas (R7, R8).

Selectors: conforme [contracts/categories-state.md](contracts/categories-state.md#selectors)
(`selectCategoryPage`, `selectCategoryIndex`, `selectCanReadCategories`,
`selectCanWriteCategories`, `selectCategoryParentLabels`).
