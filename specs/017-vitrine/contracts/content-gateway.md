# Contrato: ContentGateway (porta `content/application/ports.ts`)

Implementação: `content/infrastructure/httpContentGateway.ts`, sobre
`createAuthorizedClient<StorefrontPaths>` (tipos de `src/api/generated/storefront.ts`). Prefixo das
rotas: `/api/v1/admin/storefront`. Nunca lança para respostas HTTP ou falha de rede; nada é
registrado em log. Só as consultas (`GET`) são repetidas após renovar a sessão; mutações nunca.

Erros: `ContentError = { kind: CatalogErrorKind; reason?: ContentErrorReason; retryAfterSeconds?:
number }` (research R8). Coluna "409" lista os códigos reconhecidos por operação; `409` sem código
conhecido → `{ kind: 'conflict' }`. `422` com `photo_too_large`/`unsupported_photo_type` →
`{ kind: 'validation', reason }`. `429` → `unavailable` + `retryAfterSeconds`. Status não listado
→ `unexpected`; corpo fora do contrato → `unexpected`; `TypeError` → `network`.

## Informações da loja

| Método | Rota | Sucesso | Erros |
| --- | --- | --- | --- |
| `getStoreInformation(signal)` | `GET /store-information` | `200` → `StoreInformationView` | 401, 403, 503 |
| `saveStoreInformation(input)` | `PUT /store-information` (corpo inteiro, `StoreInformation` sem `logo`) | `200` → `StoreInformationView` | 401, 403, 422, 503 |
| `publishStoreInformation()` | `POST /store-information/publish` | `200` → `StoreInformationView` | 401, 403, 409 (`store_information_draft_missing`), 503 |
| `downloadLogo(signal)` | `GET /store-information/logo` (`blob`) | `200` → `Blob` | 401, 403, 404, 503 |
| `uploadLogo(file)` | `PUT /store-information/logo` (arquivo cru) | `200` → `ContentImage` | 401, 403, 409 (`store_information_draft_missing`), 422 (`photo_too_large`, `unsupported_photo_type`), 503 |
| `removeLogo()` | `DELETE /store-information/logo` | `204` | 401, 403, 404, 503 |

## Páginas

| Método | Rota | Sucesso | Erros |
| --- | --- | --- | --- |
| `listPages({ status?, limit, offset }, signal)` | `GET /pages` | `200` → `{ items: Page[] }` | 401, 403, 422, 503 |
| `getPage(id, signal)` | `GET /pages/{page_id}` | `200` → `Page` | 401, 403, 404, 422, 503 |
| `createPage(input)` | `POST /pages` (`PageInput`) | `201` → `Page` | 401, 403, 409 (`page_slug_taken`), 422, 503 |
| `savePage(id, input)` | `PUT /pages/{page_id}` (`PageInput` inteiro) | `200` → `Page` | 401, 403, 404, 409 (`page_slug_taken`, `page_slug_locked`), 422, 503 |
| `deletePage(id)` | `DELETE /pages/{page_id}` | `204` | 401, 403, 404, 409 (`content_published`), 422, 503 |
| `publishPage(id)` | `POST /pages/{page_id}/publish` | `200` → `Page` | 401, 403, 404, 422, 503 |
| `schedulePage(id, schedule)` | `POST /pages/{page_id}/schedule` (`{ starts_at, ends_at }`) | `200` → `Page` | 401, 403, 404, 422, 503 |
| `unpublishPage(id)` | `POST /pages/{page_id}/unpublish` | `200` → `Page` | 401, 403, 404, 409 (`invalid_transition`), 422, 503 |

## Banners

| Método | Rota | Sucesso | Erros |
| --- | --- | --- | --- |
| `listBanners({ status?, placement?, limit, offset }, signal)` | `GET /banners` | `200` → `{ items: Banner[] }` | 401, 403, 422, 503 |
| `getBanner(id, signal)` | `GET /banners/{banner_id}` | `200` → `Banner` | 401, 403, 404, 422, 503 |
| `createBanner(input)` | `POST /banners` (`BannerInput`) — **não idempotente** | `201` → `Banner` | 401, 403, 422, 503 |
| `saveBanner(id, input)` | `PUT /banners/{banner_id}` (`BannerInput` inteiro) | `200` → `Banner` | 401, 403, 404, 422, 503 |
| `deleteBanner(id)` | `DELETE /banners/{banner_id}` | `204` | 401, 403, 404, 409 (`content_published`), 422, 503 |
| `publishBanner(id)` | `POST /banners/{banner_id}/publish` | `200` → `Banner` | 401, 403, 404, 409 (`banner_image_required`), 422, 503 |
| `scheduleBanner(id, schedule)` | `POST /banners/{banner_id}/schedule` | `200` → `Banner` | 401, 403, 404, 409 (`banner_image_required`), 422, 503 |
| `unpublishBanner(id)` | `POST /banners/{banner_id}/unpublish` | `200` → `Banner` | 401, 403, 404, 409 (`invalid_transition`), 422, 503 |
| `downloadBannerImage(id, signal)` | `GET /banners/{banner_id}/image` (`blob`) | `200` → `Blob` | 401, 403, 404, 422, 503 |
| `uploadBannerImage(id, file)` | `PUT /banners/{banner_id}/image` (arquivo cru) | `200` → `ContentImage` | 401, 403, 404, 422 (`photo_too_large`, `unsupported_photo_type`), 503 |
| `removeBannerImage(id)` | `DELETE /banners/{banner_id}/image` | `204` | 401, 403, 404, 422, 503 |

Regras:

- Campos de texto opcionais vazios (após aparar) são enviados como `null`; o `PUT` envia sempre o
  corpo inteiro (Princípio II: nunca parcial que apague dado).
- O arquivo é enviado cru com `Content-Type` do arquivo (ou `application/octet-stream`), como em
  `src/media/`.

Fake para testes: `content/application/testing/fakeContentGateway.ts` (respostas programáveis,
registro das chamadas e corpos).
