# Data Model: Ficha técnica e roteiro por variante

Modelo do domínio `frontend/src/engineering/` (sem React, Next, Redux ou HTTP) e do estado. Nomes
em inglês no código, rótulos em português na UI. Decimais são sempre `string` (Princípio V).

## Domínio (`engineering/domain/`)

### `specification.ts`

```text
VersionStatus  = 'draft' | 'approved' | 'obsolete'
VersionOrigin  = 'empty' | 'revision' | 'copy'
ItemKind       = 'direct_material' | 'packaging'
UnitCode       = reexport de materials/domain/unit

SpecificationVersionSummary {
  id, variantId, versionNumber (int ≥ 1), status, revision (int ≥ 1), origin,
  sourceVersionId: string | null, notes: string | null,
  createdAt (ISO), approvedAt: ISO | null, obsoletedAt: ISO | null
}   # created_by/approved_by/obsoleted_by são validados no DTO e não guardados (não exibidos)

SpecificationItem {
  position (int ≥ 1), materialId, kind, quantity, unit, baseUnit, baseQuantity,
  plannedLossPercent, grossBaseQuantity
}

SpecificationOperation {
  sequence (int), name, workCenterId, machineId: string | null,
  setupMinutes, runMinutesPerUnit
}

SpecificationVersion = SpecificationVersionSummary & {
  items: SpecificationItem[]          # ordem de position
  operations: SpecificationOperation[] # ordem crescente de sequence
}

ItemInput      { materialId, kind, quantity, unit, plannedLossPercent }
OperationInput { sequence, name, workCenterId, machineId: string | null, setupMinutes, runMinutesPerUnit }
ContentRequest { revision, notes: string | null, items: ItemInput[], operations: OperationInput[] }
CreateVersionRequest { sourceVersionId: string | null, notes: string | null }
```

Regras puras:

- `isEditable(version)` ⇔ `status === 'draft'` (FR-014).
- `canCreateVersion(variantStatus, versions)` → `'ok' | 'archived' | 'draft_open'` (FR-006). O
  rascunho aberto é detectado pela página de versões carregada (qualquer item com `status ===
'draft'`); fora dela, a recusa `draft_already_exists` do servidor prevalece.
- `currentFirst(versions, currentId)` ordena a lista do diálogo de cópia com a vigente no topo.

### `specificationContent.ts` (R4)

- `toContentRequest(version)` → `ContentRequest` com o conteúdo salvo (itens sem campos
  derivados, ordem preservada).
- `withItemAdded(req, item)`, `withItemReplaced(req, index, item)`, `withItemRemoved(req, index)`,
  `withOperationAdded(req, op)`, `withOperationReplaced(req, index, op)`,
  `withOperationRemoved(req, index)`, `withNotes(req, notes)`. Puras, não mutam a entrada.

### `specificationDraft.ts` (validação dos diálogos, FR-010)

```text
ItemDraft      { materialId: string | null, kind: ItemKind, quantity: string (digitado),
                 unit: UnitCode | null, plannedLossPercent: string (padrão "0") }
OperationDraft { sequence: string, name: string, workCenterId: string | null,
                 machineId: string | null, setupMinutes: string, runMinutesPerUnit: string }
NotesDraft     { notes: string }
```

- `validateItemDraft(draft, { otherMaterialIds, allowedUnits, itemCount })` → erros por campo:
  `materialId: 'required' | 'duplicate'`; `quantity: DecimalInputError | 'not_positive'`;
  `unit: 'required' | 'not_allowed'`; `plannedLossPercent: DecimalInputError | 'too_high'`;
  `form: 'too_many_items'` (inclusão com 200 itens).
- `validateOperationDraft(draft, { otherSequences, operationCount })` → `sequence: 'required' |
'invalid' | 'out_of_range' | 'duplicate'`; `name: 'required' | 'too_long' | 'invalid_chars'`
  (espaços nas pontas são removidos antes; caracteres de controle recusados); `workCenterId:
'required'`; `setupMinutes`/`runMinutesPerUnit: DecimalInputError`; `form:
'both_times_zero' | 'too_many_operations'`.
- `validateNotes` → `'too_long'` (> 1.000). Observação vazia/só espaços → `null`.
- `toItemInput(draft)`, `toOperationInput(draft)` → valores normalizados (decimal com ponto,
  sequência inteira, `trim` no nome) ou `null` se inválidos.
- Limites: `ITEM_MAX = 200`, `OPERATION_MAX = 100`, `NAME_MAX = 100`, `NOTES_MAX = 1000`,
  `SEQUENCE_MIN = 1`, `SEQUENCE_MAX = 9999`, quantidade/minutos 6 casas, perda 4 casas.

### `decimalRange.ts` (R3)

- `isPositiveDecimalText(text)`, `isBelowHundred(text)`; só texto.

### `versionIntent.ts` (R6)

```text
VersionIntent { key: string, request: { variantId, sourceVersionId: string | null, notes: string | null } }
nextVersionIntent(previous, request, newKey) → reutiliza se igual, senão chave nova
```

### `engineeringError.ts` (R2)

```text
EngineeringConflictCode = 'duplicate_material' | 'duplicate_sequence' | 'quantity_precision'
  | 'too_many_entries' | 'draft_already_exists' | 'invalid_transition' | 'stale_revision'
  | 'inactive_reference' | 'archived_variant' | 'unit_not_allowed'
  | 'machine_work_center_mismatch' | 'incomplete_specification' | 'idempotency_key_reused'
EngineeringError { kind: CatalogErrorKind | EngineeringConflictCode, message?: string (só inactive_reference) }
```

### `engineeringPermissions.ts` (R10)

`ENGINEERING_READ`, `ENGINEERING_MANAGE`, `canReadSpecifications(perms)`,
`canManageSpecifications(perms)`.

### `specificationFormat.ts`

Rótulos (estado, origem, tipo), `formatQuantity(text, unit)` ("1,5 m"), `formatLoss(text)`
("5 %"), `formatMinutes(text)` ("12,5 min"), `shortId(id)` (8 primeiros caracteres) e
`referenceLabel(ref | undefined, id)` ("CORTE — Corte" / "Tecido azul" / "a1b2c3d4 (não
carregado)", com " (inativo)" quando inativo).

## Estado (`engineering/state/`)

### `specificationsSlice`

```text
{
  list: { variantId: string | null, page: number, items: SpecificationVersionSummary[],
          status: 'idle'|'loading'|'ready'|'failed', error: EngineeringError | null, requestId },
  current: { variantId: string | null, version: SpecificationVersion | null | undefined,
             status, error, requestId },          # undefined = não carregada; null = sem vigente
  version: { id: string | null, value: SpecificationVersion | null, status, error, requestId },
  writing: boolean
}
```

- `loadVersionPage` (pending/fulfilled/rejected com `requestId` obsoleto ignorado e descarte por
  `meta.discarded`), `loadCurrentVersion`, `loadVersion`.
- Escritas (`createVersion`, `replaceSpecificationContent`, `approveVersion`, `obsoleteVersion`,
  `deleteDraft`): no sucesso, substituem `version.value` pela resposta (exceto exclusão, que limpa)
  e marcam `list`/`current` como `idle` para recarga.
- `tenantContextReset` e `sessionEnded` → estado inicial.

### `specificationReferencesSlice` (R7)

```text
{ materials: ReferenceIndex<Material>, workCenters: ReferenceIndex<WorkCenter>,
  machines: ReferenceIndex<Machine> }
ReferenceIndex<T> { items: T[], truncated: boolean, load: 'idle'|'loading'|'ready'|'failed',
                    error, requestId }
```

- `loadMaterialReferences`, `loadWorkCenterReferences`, `loadMachineReferences`.
- `tenantContextReset`/`sessionEnded` → inicial.

### Selectors (`specificationSelectors.ts`)

`selectCanReadSpecifications`, `selectCanManageSpecifications`, `selectVersionList`,
`selectCurrentVersion`, `selectOpenVersion`, `selectHasOpenDraft` (rascunho na página carregada),
`selectMaterialOptions` (ativos + atual inativo, ordem por nome), `selectWorkCenterOptions`,
`selectMachineOptions(workCenterId, currentMachineId)` (ativas do centro + atual),
`selectReferenceLookup` (mapas id → referência para exibição).

## Transições de estado (servidor)

```text
(nenhuma) --create(empty|revision|copy)--> draft
draft --replace content--> draft (revision + 1)
draft --approve--> approved   (vigente anterior --> obsolete)
draft --delete--> (removida; número não reaproveitado)
approved --obsolete--> obsolete
```

Somente `draft` aceita edição, exclusão e aprovação; somente `approved` aceita obsolescência.
