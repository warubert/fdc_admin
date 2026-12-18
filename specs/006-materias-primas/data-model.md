# Data Model: Matérias-primas (etapa 8)

Tipos do domínio `frontend/src/materials/domain/` (sem React, Next, Redux ou HTTP) e do estado.
Transporte conforme [contrato de matérias-primas](../../docs/openapi-admin-materials.yaml) v1.2.0.

## Domínio

### UnitCode / Dimension / Unit (`unit.ts`)

- `UnitCode = 'unit' | 'g' | 'kg' | 'cm' | 'm' | 'ml' | 'l'`; `isUnitCode(value)`.
- `Dimension = 'count' | 'mass' | 'length' | 'volume'`.
- `Unit { code: UnitCode; dimension: Dimension }` — de `GET /units` (`name` e
  `factor_to_reference` não são exibidos; R3).
- `UNIT_LABELS: Record<UnitCode, string>` ("Metro (m)"), `UNIT_SYMBOLS: Record<UnitCode, string>`
  ("m", "un"), `DIMENSION_LABELS: Record<Dimension, string>` ("Contagem", "Massa", "Comprimento",
  "Volume").
- `unitsByDimension(units)` → grupos na ordem count, mass, length, volume (para o select da
  unidade-base).

### MaterialCategory (`materialCategory.ts`)

- `MaterialCategory { id: string; name: string }`.
- `MaterialCategoryDraft { name: string }`; `validateMaterialCategoryDraft` → `{ name?: 'required'
  | 'too_long' }` (após `trim`; máximo 100 caracteres); `toMaterialCategoryInput(draft)` →
  `{ name: draft.name.trim() }`.

### Material (`material.ts`)

- `MaterialStatus = 'active' | 'inactive'`.
- `Material { id; name; categoryId; categoryName; baseUnit: UnitCode; status: MaterialStatus }`.
- `MaterialDetails { material: Material; conversions: Conversion[] }`.
- `MaterialDraft { name: string; categoryId: string | null; baseUnit: UnitCode | null }`.
- `validateMaterialDraft(draft, mode: 'create' | 'edit')` → `{ name?: 'required' | 'too_long';
  categoryId?: 'required'; baseUnit?: 'required' }` (nome após `trim`, máximo 200; `baseUnit` só
  em `create`).
- `toMaterialCreateInput(draft)` → `{ name, categoryId, baseUnit }`; `toMaterialUpdateInput(draft)`
  → `{ name, categoryId }` (nunca unidade-base; FR-009).
- `draftFromMaterial(material)`; `isMaterialDraftDirty(draft, baseline)`.
- `isMaterialId(value)` → UUID válido (página com id inválido não consulta).
- `nextStatus(status)` → `inactive` ↔ `active`.

### Conversion (`conversion.ts`)

- `Conversion { unitCode: UnitCode; baseUnit: UnitCode; factorToBase: string }` (texto decimal
  exato `^[0-9]+(\.[0-9]+)?$`); `isFactorText`.
- `formatDecimalText(text)` → formato brasileiro exato (R4).
- `describeConversion(conversion)` → "1 cm = 0,01 m".
- `sortConversions(conversions, baseUnit)` → unidade-base primeiro, depois a ordem do catálogo.
- `compatibleUnits(units, baseUnit, conversions)` → unidades da mesma dimensão da unidade-base que
  ainda não estão habilitadas (a base nunca aparece).
- `isRemovable(conversion, baseUnit)` → `unitCode !== baseUnit`.

### Quantidade de material (`materialQuantity.ts`)

- `parseMaterialQuantityInput(text, { sign: 'positive' | 'signed' })` →
  `{ ok: true; quantity: string } | { ok: false; error: MaterialQuantityError }` (R5).
- `MaterialQuantityError = 'required' | 'invalid' | 'negative' | 'zero' | 'too_many_decimals' |
  'too_large' | 'ambiguous_dot'`.
- `MATERIAL_QUANTITY_PATTERN = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]{1,6})?$/`.

### Paginação e endereços (`materialsPagination.ts`)

- `MATERIAL_PAGE_SIZE = 25`, `MATERIAL_CATEGORY_PAGE_SIZE = 25`, `MATERIAL_CATEGORY_INDEX_PAGE_SIZE
  = 100`, `MATERIAL_CATEGORY_INDEX_MAX_PAGES = 10`.
- `MATERIALS_PATH = '/materiais'`, `MATERIAL_CATEGORIES_PATH = '/materiais/categorias'`.
- `parseMaterialStatusParam(raw)` (`ativo`/`inativo`; desconhecido → `null` + `normalized`),
  `materialsHref({ page, status })`, `materialCategoriesHref(page)`, `materialHref(id)`.

### Erros

- `CatalogError` / `CatalogErrorKind` reutilizados (R2): `unauthorized`, `forbidden`, `not_found`,
  `conflict`, `validation`, `unavailable`, `network`, `unexpected`; `isUncertain`.

## Estado (Redux, só em memória)

### Slice `materialCategories`

```text
page:  { status: idle|loading|ready|failed, number, items: MaterialCategory[], error, requestId,
         firstPageRequired }
index: { status, items: MaterialCategory[], truncated, error, requestId }
```

- `tenantContextReset` → inicial (`page.firstPageRequired = reason === 'switch'`);
  `sessionEnded` → inicial; ação `materialCategoriesFirstPageApplied`.
- Thunks: `loadMaterialCategoryPage({ page })`, `loadMaterialCategoryIndex()`,
  `createMaterialCategory(input)`, `renameMaterialCategory({ id, input })`,
  `deleteMaterialCategory({ id })`.

### Slice `materials`

```text
units:   { status, items: Unit[], error, requestId }
page:    { status, number, filter: MaterialStatus | null, items: Material[], error, requestId,
           firstPageRequired }
current: { id: string | null, status, details: MaterialDetails | null, error, requestId }
listRequired: boolean   // após trocar de loja, a página do material volta a /materiais
```

- `tenantContextReset` → inicial com `listRequired = reason === 'switch'` e
  `page.firstPageRequired = reason === 'switch'`; `sessionEnded` → inicial; ações
  `materialListApplied` (zera `listRequired`) e `materialsFirstPageApplied`.
- Mutações confirmadas que devolvem `MaterialDetails` substituem `current.details` quando o id
  coincide; `enableConversion.fulfilled` anexa a conversão; `removeConversion.fulfilled` retira a
  conversão.
- Thunks: `loadMaterialUnits()`, `loadMaterialPage({ page, status })`, `loadMaterial({ id })`,
  `createMaterial(input)`, `updateMaterial({ id, input })`, `changeMaterialStatus({ id, status })`,
  `enableConversion({ id, unitCode })`, `removeConversion({ id, unitCode })`.

### Selectors (`materialSelectors.ts`)

- `MATERIALS_READ = 'materials.read'`, `MATERIALS_MANAGE = 'materials.manage'`;
  `selectCanReadMaterials`, `selectCanManageMaterials` (orientam a interface).
- `selectMaterialUnits`, `selectMaterialPage`, `selectCurrentMaterial`, `selectMaterialListRequired`,
  `selectMaterialCategoryPage`, `selectMaterialCategoryIndex`, `selectCompatibleUnits` (derivado
  de unidades + material aberto).

## Transições de estado do material

```text
active  --(Inativar, confirmação, PUT status inactive)--> inactive
inactive --(Reativar, confirmação, PUT status active)--> active
```

Unidade-base: definida na criação, imutável. Conversão: habilitada (`POST`) → removida (`DELETE`,
recusada com `409` se base ou em uso).
