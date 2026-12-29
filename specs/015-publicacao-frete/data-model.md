# Data Model: Publicação de produto e frete

Tipos do frontend (camelCase), derivados de `openapi-admin-storefront.yaml` e
`openapi-admin-shipping.yaml`. Dinheiro é sempre texto decimal (`Amount`), nunca `number`.

## Vitrine (`storefront/domain/publication.ts`)

### ProductPublication

| Campo | Tipo | Origem | Regra |
| --- | --- | --- | --- |
| productId | string (uuid) | `product_id` | |
| published | boolean | `published` | |
| publishedAt | number \| null | `published_at` | segundos Unix |
| catalogStatus | `'draft' \| 'active' \| 'archived'` | `catalog_status` | fora do enum → resposta `unexpected` |
| visible | boolean | `visible` | publicado **e** ativo (vem do servidor) |

`publicationView(p)`: `'not_published'` se `!published`; `'visible'` se `published && visible`;
`'hidden'` se `published && !visible`.

`canOfferPublish(p)`: `!published && catalogStatus === 'active'`. `canOfferUnpublish(p)`:
`published`. Ambas só orientam a interface.

### PublishedProduct (item da lista)

| Campo | Tipo | Origem |
| --- | --- | --- |
| productId | string | `product_id` |
| name | string | `name` |
| slug | string | `slug` |
| catalogStatus | enum acima | `catalog_status` |
| publishedAt | number | `published_at` |
| visible | boolean | `visible` |

`PublishedProductPage = { items: PublishedProduct[]; total: number }`.

### StorefrontError

`{ kind: CatalogErrorKind; reason?: 'product_not_publishable' | 'invalid_transition' }`.

## Frete (`shipping/domain/`)

### ShippingSettings (lida/salva)

| Campo | Tipo | Origem | Regra |
| --- | --- | --- | --- |
| version | number | `version` | 0 = nunca salvo |
| preparationDays | number | `preparation_days` | 0–30 |
| regions | ShippingRegion[] | `regions` | ordem do servidor |
| updatedAt | string \| null | `updated_at` | RFC 3339 |
| updatedByUserId | string \| null | `updated_by_user_id` | não exibido |

**ShippingRegion**: `name`, `postalCodeStart` (8 dígitos), `postalCodeEnd` (8 dígitos),
`methods: ShippingMethod[]`.

**ShippingMethod**: `code` (posição, do servidor), `name`, `fee: Amount`,
`freeShippingMinSubtotal: Amount | null`, `transitMinDays`, `transitMaxDays`.

A moeda (`BRL`) é conferida na leitura (diferente → `unexpected`) e acrescentada no corpo do `PUT`.

### ShippingDraft (formulário, texto digitado)

```text
ShippingDraft { preparationDays: string; regions: RegionDraft[] }
RegionDraft   { key: string; name: string; postalCodeStart: string; postalCodeEnd: string; methods: MethodDraft[] }
MethodDraft   { key: string; name: string; fee: string; freeShippingMinSubtotal: string; transitMinDays: string; transitMaxDays: string }
```

- `toShippingDraft(settings, newKey)`: CEP formatado `00000-000`, valores em reais com vírgula
  (`toPriceInputValue`), subtotal nulo → `''`, números como texto.
- `emptyRegionDraft(newKey)` (uma modalidade vazia), `emptyMethodDraft(newKey)`.
- `isDraftEqual(a, b)`: compara ignorando `key` (para "alterações não salvas").

### Validação (`validateShippingDraft(draft) → ShippingDraftErrors`)

| Campo | Erros |
| --- | --- |
| preparationDays | `required`, `not_integer`, `out_of_range` (0–30) |
| regions (lista) | `too_many` (> 200) |
| region.name | `required`, `too_long` (> 80, após `trim`), `duplicate` (igual a outra após `trim`, por igualdade exata; o servidor continua a autoridade) |
| region.postalCodeStart / End | `required`, `invalid` (não casa `^\s*\d{5}-?\d{3}\s*$`) |
| region.range | `inverted` (início > fim), `overlap` (com `withRegions: string[]`) |
| region.methods (lista) | `too_many` (> 5) — o mínimo de 1 é garantido pela interface (não remove a última) |
| method.name | `required`, `too_long` (> 60), `duplicate` (na mesma região) |
| method.fee | `required` + erros de `parsePriceInput` + `too_large` (> 9999999.99) |
| method.freeShippingMinSubtotal | vazio permitido; senão como `fee` |
| method.transitMinDays / MaxDays | `required`, `not_integer`, `out_of_range` (0–60) |
| method.transit | `inverted` (mínimo > máximo) |

`hasErrors(errors)`; erros indexados por `key` de região/modalidade.

### Sobreposição (`findOverlaps(ranges) → Map<key, string[]>`)

Entrada: regiões com CEPs válidos e não invertidos, normalizados para 8 dígitos. Ordenar por
início (comparação de texto de tamanho fixo); varrer mantendo as faixas abertas; para cada par com
`start_b <= end_a`, registrar a sobreposição nos dois sentidos com o nome da outra região.
Faixas fechadas: um CEP de borda compartilhado é sobreposição.

### Corpo do PUT (`toShippingInput(draft) → ShippingSettingsInput`)

Só chamado sem erros. `preparation_days` inteiro; CEPs só dígitos; `fee: { amount, currency:
'BRL' }`; `free_shipping_min_subtotal: { amount, currency } | null`; prazos inteiros; nomes com
`trim`. Nenhum `code` nem `key`.

### ShippingError

`{ kind: CatalogErrorKind; reason?: 'shipping_regions_overlap' | 'payload_too_large' }`.

## Estado

### Slice `storefront`

```text
StorefrontState {
  publication: { productId: string | null; status: 'idle'|'loading'|'ready'|'failed';
                 data: ProductPublication | null; error: StorefrontError | null; requestId: string | null }
  published:   { status: 'idle'|'loading'|'ready'|'failed'; page: number;
                 items: PublishedProduct[]; total: number; error: StorefrontError | null; requestId: string | null }
}
```

- `loadPublication.pending` grava `productId` e `requestId`; `fulfilled`/`rejected` só valem para
  o `requestId` atual; `publishProduct.fulfilled`/`unpublishProduct.fulfilled` substituem `data`
  quando `productId` coincide.
- `loadPublishedProducts` análogo para `published`.
- `tenantContextReset` e `sessionEnded` → estado inicial.

Selectors: `selectCanReadStorefront` (`storefront.content.read`), `selectCanManageStorefront`
(`storefront.content.manage`), `selectProductPublication(state, productId)`,
`selectPublishedProducts`.

### Slice `shipping`

```text
ShippingState {
  settings: { status: 'idle'|'loading'|'ready'|'failed'; data: ShippingSettings | null;
              error: ShippingError | null; requestId: string | null }
}
```

- `saveShippingSettings.fulfilled` substitui `data` pela resposta.
- `tenantContextReset` e `sessionEnded` → estado inicial.

Selectors: `selectCanReadShipping` (`shipping.read`), `selectCanManageShipping`
(`shipping.manage`), `selectShippingSettings`.

O estado da gravação (enviando, erro da gravação) fica no componente do formulário, como nos
diálogos existentes.
