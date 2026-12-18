# Contrato: portas `ProductGateway` e `VariantGateway`

Arquivos: `frontend/src/catalog/application/ports.ts` (portas),
`frontend/src/catalog/infrastructure/httpProductGateway.ts`,
`frontend/src/catalog/infrastructure/httpVariantGateway.ts`, falsos em
`frontend/src/catalog/application/testing/`. Fonte: `docs/openapi-admin-catalog.yaml` v1.2.0
(tipos gerados em `src/api/generated/catalog.ts`). Mapa de status em
[data-model.md](../data-model.md#catalogerror-ampliado).

Regras comuns (iguais ao `CategoryGateway` da Etapa 4):

- Nunca lançam; devolvem `Result<T> = { ok: true; value } | { ok: false; error: CatalogError }`.
- Usam `createAuthorizedClient` com o `CredentialStore` e o `onUnauthorized` da sessão; só `GET`
  é repetido após renovação (comportamento do cliente existente).
- Consultas aceitam `AbortSignal` (o `RequestScope`); mutações não.
- Resposta de sucesso com corpo fora do formato → `unexpected`. Nada é registrado em log.
- Corpo de erro só é lido em `409` das rotas de variante (`error.code`, ADR-016).

## `ProductGateway`

| Método | Requisição | Sucesso |
|--------|-----------|---------|
| `list({ limit, offset, status }, signal?)` | `GET /api/v1/admin/catalog/products?limit&offset[&status]` | `Product[]` |
| `get(id, signal?)` | `GET /api/v1/admin/catalog/products/{id}` | `Product` |
| `create(input)` | `POST /api/v1/admin/catalog/products` `{ name, slug }` | `{ id }` |
| `update(id, input)` | `PUT /api/v1/admin/catalog/products/{id}` `{ name, slug }` | `void` |
| `activate(id)` | `POST /api/v1/admin/catalog/products/{id}/activate` | `void` |
| `archive(id)` | `POST /api/v1/admin/catalog/products/{id}/archive` | `void` |
| `listCategories(id, signal?)` | `GET /api/v1/admin/catalog/products/{id}/categories` | `Category[]` (completa) |
| `replaceCategories(id, categoryIds)` | `PUT /api/v1/admin/catalog/products/{id}/categories` `{ category_ids }` | `void` |

`ProductInput = { name: string; slug: string | null }` (`slug: null` → servidor gera na criação
e mantém na edição). `status` omitido na consulta quando o filtro é "Todos".

## `VariantGateway`

| Método | Requisição | Sucesso |
|--------|-----------|---------|
| `list(productId, { limit, offset }, signal?)` | `GET /api/v1/admin/catalog/products/{productId}/variants?limit&offset` | `Variant[]` (ativas e arquivadas) |
| `create(productId, input)` | `POST /api/v1/admin/catalog/products/{productId}/variants` `{ sku, options }` | `{ id }` |
| `update(productId, variantId, input)` | `PUT /api/v1/admin/catalog/products/{productId}/variants/{variantId}` `{ sku, options }` | `void` |
| `archive(variantId)` | `POST /api/v1/admin/catalog/variants/{variantId}/archive` | `void` |

`VariantInput = { sku: string; options: { name: string; value: string }[] }` — conjunto
completo em toda edição.

Em `409` de `create`/`update`: `error.code === 'duplicate_sku'` → `{ kind: 'conflict', reason:
'duplicate_sku' }`; `'duplicate_variant_combination'` → `reason` correspondente; ausente,
desconhecido ou corpo inválido → `{ kind: 'conflict' }`. Em `archive`, `409` → `{ kind:
'conflict' }` (última variante ativa de produto ativo).

## `CatalogDeps` (ampliado)

```text
CatalogDeps = {
  categoryGateway: CategoryGateway
  productGateway: ProductGateway
  variantGateway: VariantGateway
  requestScope: RequestScope
}
```

`makeStore` cria os dois gateways HTTP novos com o mesmo `CredentialStore` e o mesmo
`handleUnauthorized`; `renderWithStore` aceita falsos.

## Testes exigidos (fetch falso)

- Cada método: URL, método, corpo e parâmetros (inclusive `status` omitido em "Todos").
- Cada status documentado → `kind`; status não documentado (`500`) → `unexpected`; `TypeError`
  → `network`; corpo de sucesso inválido → `unexpected`.
- Códigos refinados de variante, código desconhecido e corpo de `409` inválido.
- Corpo de `replaceCategories` com a lista completa, inclusive vazia.
- Nenhum `console` chamado; nenhum cabeçalho `Authorization` fora do cliente autorizado.
