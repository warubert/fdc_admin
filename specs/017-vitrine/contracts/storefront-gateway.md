# Contrato: StorefrontGateway estendido (porta `storefront/application/ports.ts`)

Implementação: `storefront/infrastructure/httpStorefrontGateway.ts` (já existente com a publicação
de produto da etapa 20), sobre `createAuthorizedClient<StorefrontPaths>`. Prefixo:
`/api/v1/admin/storefront`. As mesmas regras de erro, log e repetição do
[content-gateway.md](content-gateway.md). Os métodos da etapa 20 (`getPublication`, `publish`,
`unpublish`, `listPublished`) não mudam de comportamento; `StorefrontError.reason` ganha os motivos
novos e `retryAfterSeconds`.

## Coleções

| Método | Rota | Sucesso | Erros |
| --- | --- | --- | --- |
| `listCollections({ status?, limit, offset }, signal)` | `GET /collections` | `200` → `{ items: CollectionSummary[] }` | 401, 403, 422, 503 |
| `getCollection(id, signal)` | `GET /collections/{collection_id}` | `200` → `Collection` | 401, 403, 404, 422, 503 |
| `createCollection(input)` | `POST /collections` (`CollectionInput`) | `201` → `Collection` | 401, 403, 409 (`collection_slug_taken`), 422, 503 |
| `saveCollection(id, input)` | `PUT /collections/{collection_id}` (inteiro) | `200` → `Collection` | 401, 403, 404, 409 (`collection_slug_taken`, `collection_slug_locked`), 422, 503 |
| `deleteCollection(id)` | `DELETE /collections/{collection_id}` | `204` | 401, 403, 404, 409 (`collection_in_use`), 422, 503 |
| `publishCollection(id)` | `POST /collections/{collection_id}/publish` | `200` → `Collection` | 401, 403, 404, 422, 503 |
| `unpublishCollection(id)` | `POST /collections/{collection_id}/unpublish` | `200` → `Collection` | 401, 403, 404, 409 (`invalid_transition`), 422, 503 |
| `addCollectionProduct(id, productId)` | `POST /collections/{collection_id}/products` (`{ product_id }`) | `200` → `Collection` | 401, 403, 404, 409 (`collection_product_duplicate`), 422, 503 |
| `removeCollectionProduct(id, productId)` | `DELETE /collections/{collection_id}/products/{product_id}` | `200` → `Collection` | 401, 403, 404, 422, 503 |
| `reorderCollectionProducts(id, productIds)` | `PUT /collections/{collection_id}/products/order` (`{ product_ids }`, permutação exata) | `200` → `Collection` | 401, 403, 404, 422, 503 |

## Homepage

| Método | Rota | Sucesso | Erros |
| --- | --- | --- | --- |
| `getHomepage(signal)` | `GET /homepage` | `200` → `Homepage` | 401, 403, 503 |
| `createSection(input)` | `POST /homepage/sections` (`SectionInput`) — **não idempotente** | `201` → `Section` | 401, 403, 404, 422, 503 |
| `saveSection(id, input)` | `PUT /homepage/sections/{section_id}` (mesmo `kind`) | `200` → `Section` | 401, 403, 404, 422, 503 |
| `deleteSection(id)` | `DELETE /homepage/sections/{section_id}` | `204` | 401, 403, 404, 422, 503 |
| `reorderSections(sectionIds)` | `PUT /homepage/sections/order` (`{ section_ids }`, permutação exata) | `200` → `Homepage` | 401, 403, 422, 503 |
| `publishHomepage()` | `POST /homepage/publish` | `200` → `Homepage` | 401, 403, 409 (`homepage_empty`), 503 |
| `unpublishHomepage()` | `POST /homepage/unpublish` | `200` → `Homepage` | 401, 403, 409 (`invalid_transition`), 503 |

## Configurações e domínios

| Método | Rota | Sucesso | Erros |
| --- | --- | --- | --- |
| `getSettings(signal)` | `GET /settings` | `200` → `Settings` | 401, 403, 503 |
| `saveSettings(input)` | `PUT /settings` (`{ is_open, timezone, currency: 'BRL' }`) | `200` → `Settings` | 401, 403, 422, 503 |
| `listDomains(signal)` | `GET /domains` | `200` → `{ items: Domain[] }` | 401, 403, 503 |
| `registerDomain(hostname)` | `POST /domains` (`{ hostname }`) | `201` → `Domain` | 401, 403, 409 (`domain_taken`), 422, 503 |
| `removeDomain(id)` | `DELETE /domains/{domain_id}` | `204` | 401, 403, 404, 422, 503 |

Regras:

- `Section` e `SectionInput` são uniões discriminadas por `kind`; o gateway converte para os tipos
  de domínio (`camelCase`) e recusa como `unexpected` um `kind` desconhecido na resposta.
- `404` em `createSection` significa coleção ou produto referenciado inexistente na loja: mensagem
  "A coleção ou um dos produtos não existe mais. Atualize e tente de novo."

Fake para testes: `storefront/application/testing/fakeStorefrontGateway.ts` (estendido).
