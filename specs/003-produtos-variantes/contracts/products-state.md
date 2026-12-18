# Contrato: estado e thunks de produtos e variantes

Arquivos: `frontend/src/catalog/application/catalogThunk.ts` (extraído da Etapa 4),
`productThunks.ts`, `variantThunks.ts`, `frontend/src/catalog/state/productsSlice.ts`,
`variantsSlice.ts`, `productSelectors.ts`, `variantSelectors.ts`. Forma do estado e transições
em [data-model.md](../data-model.md#estado).

## Utilitário comum (`catalogThunk.ts`)

`createCatalogThunk`, `settle` e o rejeitado de descarte saem de `categoryThunks.ts` sem mudança
de comportamento: leem `tenantContextVersion` antes e depois da chamada (mudou →
`rejectWithValue(..., { discarded: true })`) e, em `403`, despacham `handleForbidden` antes de
rejeitar. Os testes de `categoryThunks` continuam passando sem alteração.

## Thunks

Consultas usam `requestScope.signal()`; mutações não recebem sinal, nunca são repetidas e não
alteram os dados dos slices (exceção: `createProduct.fulfilled` grava o aviso `notice`).

| Thunk | Argumento | Sucesso | Falha |
|-------|-----------|---------|-------|
| `loadProductPage` | `{ page; status: ProductStatus \| null }` | `Product[]` | `CatalogError` |
| `loadProduct` | `{ productId }` | `Product` | `CatalogError` |
| `createProduct` | `ProductInput` | `{ id }` | `CatalogError` |
| `updateProduct` | `{ productId; input }` | `void` | `CatalogError` |
| `activateProduct` | `{ productId }` | `void` | `CatalogError` |
| `archiveProduct` | `{ productId }` | `void` | `CatalogError` |
| `loadProductCategories` | `{ productId }` | `Category[]` | `CatalogError` |
| `replaceProductCategories` | `{ productId; categoryIds }` | `void` | `CatalogError` |
| `loadVariantPage` | `{ productId; page }` | `Variant[]` | `CatalogError` |
| `createVariant` | `{ productId; input }` | `{ id }` | `CatalogError` (com `reason`) |
| `updateVariant` | `{ productId; variantId; input }` | `void` | `CatalogError` (com `reason`) |
| `archiveVariant` | `{ variantId }` | `void` | `CatalogError` |

`loadProductPage` não é despachado para página além do limite de deslocamento (a tela decide
com `isBeyondOffsetLimit`); o mesmo vale para `loadVariantPage` e para `loadCategoryPage`
(História 7).

## Reducers

- `products`: `tenantContextReset` → inicial, com `list.firstPageRequired` e `listRequired`
  iguais a `reason === 'switch'`; `sessionEnded` → inicial. Ações `productFirstPageApplied` e
  `productListApplied` limpam as marcas.
- Páginas e consultas aceitam só o `requestId` mais recente; `rejected` com `discarded` é
  ignorado.
- `loadProduct.pending` para outro produto limpa `current.product` e `categories`.
- `createProduct.fulfilled` grava `notice = { productId, kind: 'created' }`; `productNoticeShown`
  e os eventos de reset o limpam.
- `variants`: reset nos mesmos eventos; `pending` para outro produto limpa os itens. `page` é a
  página carregada; a página pedida é estado local da tela (R12).

## Selectors

| Selector | Retorno |
|----------|---------|
| `selectProductList` | `state.products.list` |
| `selectCurrentProduct` | `state.products.current` |
| `selectProductCategories` | `state.products.categories` |
| `selectProductListRequired` | `state.products.listRequired` |
| `selectProductNotice(productId)` | `notice` se for do produto informado; senão `null` |
| `selectProductsBackHref` | `productsHref({ page, status })` da última lista carregada, ou `/produtos` |
| `selectVariantPage` | `state.variants` |
| `selectOptionNameSuggestions` | `optionNameSuggestions(variants.items)` (memoizado) |
| `selectCanReadProducts` | membership ativa tem `catalog.products.read` |
| `selectCanWriteProducts` | membership ativa tem `catalog.products.write` |

## Testes exigidos

- Reducers e selectors puros: transições, descarte por `requestId`, reset por eventos, marcas de
  troca de loja, limpeza ao trocar de produto, `selectProductsBackHref`.
- Thunks com gateways falsos: sucesso, cada erro, `reason` preservado, descarte por troca de loja
  durante a chamada (lista, produto, variantes, categorias), `handleForbidden` em `403`, nenhuma
  repetição de mutação após `network`.
- Suíte existente de `categoryThunks` verde após a extração de `catalogThunk.ts`.
