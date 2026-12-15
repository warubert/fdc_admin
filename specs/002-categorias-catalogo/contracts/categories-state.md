# Contrato: estado e thunks de categorias

Arquivos: `frontend/src/catalog/application/categoryThunks.ts`,
`frontend/src/catalog/state/categoriesSlice.ts`, `frontend/src/catalog/state/categorySelectors.ts`.
Forma do estado e transições em [data-model.md](../data-model.md#estado-slice-categories).

## Dependências (`extraArgument`)

`CatalogDeps = { categoryGateway: CategoryGateway; requestScope: RequestScope }`.
`StoreDeps` passa a ser `IdentityDeps & CatalogDeps`; `makeStore` cria o gateway HTTP com o
mesmo `CredentialStore` e o mesmo `handleUnauthorized` da identidade.

## Thunks

Todos leem `tenantContextVersion` antes e depois da chamada; se mudou, rejeitam com
`meta.discarded = true` e o resultado não chega à interface. Consultas usam
`requestScope.signal()`; mutações não recebem sinal (não são canceladas no meio, mas o
resultado é descartado se o contexto mudou).

| Thunk | Argumento | Sucesso | Falha (`rejectValue`) |
|-------|-----------|---------|------------------------|
| `loadCategoryPage` | `{ page: number }` | `Category[]` | `CatalogError` |
| `loadCategoryIndex` | — | `{ items: Category[]; truncated: boolean }` | `CatalogError` (primeira página que falhar) |
| `createCategory` | `CategoryInput` | `{ id }` | `CatalogError` |
| `updateCategory` | `{ id; input: CategoryInput }` | `void` | `CatalogError` |
| `deleteCategory` | `{ id }` | `void` | `CatalogError` |

Regras adicionais:

- `loadCategoryIndex` pode ser pedido de novo durante uma carga (ex.: após mutação); o slice
  aceita só o resultado do pedido mais recente (`index.requestId`), para não exibir índice velho.
- Mutação com erro `forbidden` despacha `handleForbidden` (identidade) antes de rejeitar;
  consultas também.
- Nenhum thunk repete mutações; nenhum guarda rascunho no estado.

## Reducers

- Estado inicial em `tenantContextReset` e `sessionEnded`; na troca de loja
  (`reason = 'switch'`) marca `page.firstPageRequired = true`. A ação `firstPageApplied` limpa a
  marca depois que a tela usa `router.replace('/categorias')`.
- `loadCategoryPage`: aceita só o `requestId` mais recente; `pending` guarda `number`.
- `loadCategoryIndex`: aceita só o `requestId` mais recente; `pending` mantém itens anteriores; `fulfilled` substitui; `rejected` guarda
  erro e mantém itens anteriores (nomes de pai continuam disponíveis).

## Selectors

| Selector | Retorno |
|----------|---------|
| `selectCategoryPage` | `state.categories.page` |
| `selectCategoryIndex` | `state.categories.index` |
| `selectCanReadCategories` | membership ativa tem `catalog.products.read` |
| `selectCanWriteCategories` | membership ativa tem `catalog.products.write` |
| `selectCategoryParentLabels` | mapa `id → parentLabel` para os itens da página (memoizado) |

## Testes exigidos

- Reducers e selectors puros: transições acima, descarte por `requestId`, reset por eventos.
- Thunks com gateway falso: sucesso, cada erro, descarte por troca de loja durante a chamada,
  índice com 0, 1, 100, 250 e 1.000+ categorias (`truncated`), falha no meio do índice,
  `handleForbidden` em `403`, nenhuma repetição de mutação após `network`.
