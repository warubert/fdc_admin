# Data Model: Vitrine (etapa 22)

Tipos de domínio em `camelCase`, sem React, Next, Redux ou HTTP. Instantes em segundos Unix (UTC).
Os gateways convertem do contrato (`snake_case`) e recusam respostas fora do formato.

## Comuns

- `PublicationStatus = 'draft' | 'published' | 'scheduled'` (páginas e banners);
  `CollectionStatus = HomepageStatus = 'draft' | 'published'`.
- `ContentImage { id, contentType: 'image/jpeg'|'image/png'|'image/webp', sizeBytes, uploadedAt }`.
- `Seo { title: string | null; description: string | null }`.
- `Schedule { startsAt: number; endsAt: number | null }`; `ScheduleDraft { start: string; end:
  string }` (valores de `datetime-local`); `validateSchedule(draft, timeZone, nowSeconds)` →
  `{ value: Schedule } | { errors: { start?: 'required'|'invalid'; end?: 'invalid'|'before_start'|'past' } }`.
- `PublicationTrail { publishedAt, publishedByUserId, unpublishedAt, unpublishedByUserId }` (o id do
  usuário não é exibido).
- `ImageCheck = 'ok' | 'unsupported_type' | 'too_large'` (`checkImageFile`, ≤ 5 242 880 bytes).

## Content (`src/content/domain`)

### StoreInformation

```text
StoreInformation { displayName; description|null; contactEmail|null; contactPhone|null;
  address: Address|null; socialLinks: SocialLinks; seo: Seo; logo: ContentImage|null }
Address { street, number, complement, district, city, state, postalCode }  (todos string|null)
SocialLinks { instagramUrl, facebookUrl, tiktokUrl, whatsappUrl, youtubeUrl } (string|null)
StoreInformationView { draft: StoreInformation|null; published: StoreInformation|null;
  publishedAt: number|null; publishedByUserId: string|null }
```

- `StoreInformationDraft`: todos os campos como `string` (formulário); `emptyDraft()`,
  `draftFrom(info)`.
- `validateStoreInformationDraft(draft)`: nome obrigatório ≤ 120; descrição ≤ 500; e-mail ≤ 254 e
  com `@` e domínio; telefone `^[0-9 +()-]{8,20}$`; UF exatamente 2 letras (normalizada para
  maiúsculas) e exigida quando há cidade; CEP `^[0-9]{5}-?[0-9]{3}$`; demais campos de endereço ≤
  120; links `^https://` ≤ 2048; SEO título ≤ 70, descrição ≤ 160.
- `toStoreInformationInput(draft)`: texto aparado; vazio → `null`; endereço todo vazio → `null`;
  sem `logo`.
- `hasUnpublishedChanges(view)`: `draft !== null` e (`published === null` ou campos diferentes, logo
  comparado por `id`).

### Page

```text
Page { id; slug; draft: PageContent; published: PageContent|null; status: PublicationStatus;
  scheduledStartAt|null; scheduledEndAt|null; isLive: boolean; trail: PublicationTrail;
  createdAt; updatedAt }
PageContent { title; body; seo: Seo }
```

- `PageDraft { slug; title; body; seoTitle; seoDescription }`; validação: slug 1–80 (minúsculas,
  números e hífens, ajuda; o servidor decide o formato final), título 1–120, corpo 1–20 000, SEO.
- `isSlugLocked(page)` = `page.status !== 'draft'` (contrato: "The slug only changes while the page
  is a draft").

### Banner

```text
Banner { id; placement: 'home_hero'|'home_secondary'; sortOrder; hasImage; draft: BannerContent;
  published: BannerContent|null; status; scheduledStartAt|null; scheduledEndAt|null; isLive;
  trail; createdAt; updatedAt }
BannerContent { title; subtitle|null; targetUrl|null; image: ContentImage|null }
```

- `BannerDraft { placement; sortOrder: string; title; subtitle; targetUrl }`; validação: ordem
  inteira 0–1000; título 1–120; subtítulo ≤ 500; destino vazio ou `^https://` ou começando com um
  único `/` (não `//`), ≤ 2048.

### Transições (`content/domain/publication.ts`)

| Situação | Publicar | Agendar | Retirar | Excluir |
| --- | --- | --- | --- | --- |
| `draft` | sim (banner: com imagem) | sim (banner: com imagem) | não | sim |
| `scheduled` | sim (idem) | sim (idem) | sim | não |
| `published` | só "Publicar alterações" se houver | sim (idem) | sim | não |

## Storefront (`src/storefront/domain`)

### Collection

```text
CollectionSummary { id; name; slug; description|null; productCount; status: CollectionStatus;
  trail; createdAt; updatedAt }
Collection { ...sem productCount; productIds: string[] }   (até 200)
```

- `CollectionDraft { name; slug; description }`; validação nome 1–120, slug 1–80, descrição ≤ 500.
- `isCollectionSlugLocked(c)` = `c.status === 'published'`.
- `canAddProduct(c)` = `productIds.length < 200`.

### Homepage

```text
Section = { id; position; kind: 'hero_banners'; bannerPlacement }
        | { id; position; kind: 'featured_collection'; collectionId; title|null }
        | { id; position; kind: 'featured_products'; productIds (1–24, distintos); title|null }
        | { id; position; kind: 'text'; title|null; body }
SectionInput = Section sem id e position
Homepage { draftSections: Section[]; publishedSections: Section[]; status: HomepageStatus; trail }
```

- `SectionDraft` por tipo; `validateSectionDraft` (coleção obrigatória; 1–24 produtos distintos;
  corpo 1–20 000; títulos ≤ 120); `toSectionInput`.
- `hasUnpublishedHomepageChanges(h)`: sequências de `draftSections` e `publishedSections` diferentes
  comparando tipo e conteúdo (sem `id`/`position`); `status === 'draft'` com seções no rascunho
  também conta.
- `MAX_SECTIONS = 30`.

### Ordem (`shared/domain/order.ts`)

- `moveItem(ids, from, to)`, `sameOrder(a, b)`; a permutação enviada é sempre a lista completa.

### Settings e Domain

```text
StorefrontSettings { publicSlug; isOpen; currency: 'BRL'; timezone; updatedAt|null }
Domain { id; hostname; status: 'pending'|'verified'; createdAt }
```

- `BRAZIL_TIME_ZONES` (research R12) com rótulos; `timeZoneOptions(current)` inclui o atual se
  estiver fora da lista.
- `validateHostname(text)` → `ok` | `required` | `has_scheme_path_or_port` | `ip_or_localhost` |
  `wildcard` | `invalid`; normaliza (aparar, minúsculas). `MAX_DOMAINS = 5`.

### Nomes de produto (`productNames.ts`)

- `ProductNameEntry { name: string | null; visible: boolean }`; `resolveNames(ids, published,
  catalogLookup)`; ausente → `{ name: null, visible: false }` ("Produto fora da vitrine").

## Estado

### Slice `content`

```text
information: { status, data: StoreInformationView|null, error, requestId }
pages:      { status, query: { status?, page }, items: Page[], error, requestId }
page:       { id|null, status, data: Page|null, error, requestId }
banners:    { status, query: { status?, placement?, page }, items: Banner[], error, requestId }
banner:     { id|null, status, data: Banner|null, error, requestId }
```

### Slice `storefront` (acréscimos)

```text
settings:     { status, data: StorefrontSettings|null, error, requestId }
domains:      { status, items: Domain[], error, requestId }
collections:  { status, query: { status?, page }, items: CollectionSummary[], error, requestId }
collection:   { id|null, status, data: Collection|null, error, requestId }
homepage:     { status, data: Homepage|null, error, requestId }
collectionOptions: { status, items: CollectionSummary[], error }   (select e resumos da homepage)
productNames: { status, entries: Record<string, ProductNameEntry>, error }
```

- Ambos voltam ao estado inicial em `tenantContextReset` e `sessionEnded` (a lista de publicados
  mantém o comportamento `firstPageRequired` da etapa 20).
- Leituras com `requestId`: respostas antigas são ignoradas; mutações aplicam o recurso devolvido
  quando o id corresponde ao aberto.
- Formulários, intenções de diálogo, ordem local e URLs de objeto das imagens ficam no componente
  (ADR-013); só dados compartilhados entre telas ficam no store.
