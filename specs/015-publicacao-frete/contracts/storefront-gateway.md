# Contrato: StorefrontGateway (`storefront/application/ports.ts`)

Porta sobre `openapi-admin-storefront.yaml` (rotas `/api/v1/admin/storefront/products…`). Nunca
lança exceções para respostas HTTP ou falhas de rede; devolve `Result<T, StorefrontError>`.
Só a consulta recebe `signal` e pode ser repetida após renovar a sessão; mutações nunca são
repetidas.

```ts
interface StorefrontGateway {
  getPublication(productId: string, signal?: AbortSignal): Promise<Result<ProductPublication, StorefrontError>>
  publish(productId: string): Promise<Result<ProductPublication, StorefrontError>>
  unpublish(productId: string): Promise<Result<ProductPublication, StorefrontError>>
  listPublished(query: { limit: number; offset: number }, signal?: AbortSignal):
    Promise<Result<{ items: PublishedProduct[]; total: number }, StorefrontError>>
}
interface StorefrontDeps { storefrontGateway: StorefrontGateway; requestScope: RequestScope }
```

| Operação | Rota | Sucesso | Erros mapeados |
| --- | --- | --- | --- |
| getPublication | `GET /api/v1/admin/storefront/products/{product_id}` | `200 ProductPublicationState` | 401 unauthorized, 403 forbidden, 404 not_found, 422 validation, 503 unavailable |
| publish | `POST …/{product_id}/publish` | `200 ProductPublicationState` | 401, 403, 404, 409 conflict (`product_not_publishable`), 422, 503 |
| unpublish | `POST …/{product_id}/unpublish` | `200 ProductPublicationState` | 401, 403, 404, 409 conflict (`invalid_transition`), 422, 503 |
| listPublished | `GET /api/v1/admin/storefront/products?limit&offset` | `200 ProductPublicationList` | 401, 403, 422, 503 |

- Qualquer outro status → `unexpected`; falha de transporte → `network`.
- Corpo fora do contrato (campo ausente, tipo errado, `catalog_status` fora do enum,
  `published_at` não inteiro quando exigido) → `unexpected` (validação estrita, como nos gateways
  existentes).
- O código refinado só é aceito quando está no conjunto conhecido da operação; outro código no
  `409` fica só com `kind = 'conflict'`.

## Thunks (`storefront/application/publicationThunks.ts`)

| Thunk | Arg | Fulfilled |
| --- | --- | --- |
| `storefront/loadPublication` | `{ productId }` | `ProductPublication` |
| `storefront/publish` | `{ productId }` | `ProductPublication` |
| `storefront/unpublish` | `{ productId }` | `ProductPublication` |
| `storefront/loadPublished` | `{ page }` (1-based; `offset = (page-1)*25`) | `{ items, total }` |

Todos usam `settle` (descarte por versão de contexto; `403` recarrega permissões) e rejeitam com
`meta.discarded`.
