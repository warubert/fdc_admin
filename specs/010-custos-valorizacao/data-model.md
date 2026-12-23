# Data Model: Custos e valorização do estoque (Etapa 12)

Modelos do frontend (domínio e estado). Todos os decimais são `string` no formato do contrato;
nenhum campo é `number` exceto inteiros de contagem, posição, sequência e número de versão.

## Compartilhado

- `formatFixedDecimal(text: string, places: number): string` — agrupa milhar, vírgula decimal,
  completa a fração com zeros até `places`, nunca corta nem arredonda; negativo com "−".
- `formatCost(text)` = `formatFixedDecimal(text, 6)`; `formatMoney(text)` = `"R$ " +
formatFixedDecimal(text, 2)` (negativo: `"−R$ 1,00"`); `formatPercent(text)` =
  `formatFixedDecimal(text, 2) + " %"`.
- `formatDateText("YYYY-MM-DD")` → `"DD/MM/AAAA"`.

## Domínio `costing`

### `CostEstimate`

| Campo                        | Tipo                                                       | Regra                        |
| ---------------------------- | ---------------------------------------------------------- | ---------------------------- |
| `status`                     | `'complete' \| 'incomplete' \| 'no_current_specification'` |                              |
| `referenceDate`              | `string` (data)                                            | exibida por `formatDateText` |
| `specificationVersionId`     | `string \| null`                                           | nulo sem ficha vigente       |
| `specificationVersionNumber` | `number \| null`                                           |                              |
| `items`                      | `ItemCostLine[] \| null`                                   | nulo sem ficha vigente       |
| `operations`                 | `OperationCostLine[] \| null`                              |                              |
| `overhead`                   | `OverheadLine \| null`                                     |                              |
| `totals`                     | `ComponentTotals \| null`                                  |                              |
| `pendencies`                 | `Pendency[]`                                               | ordem da API, sem deduplicar |

- `ItemCostLine`: `position`, `materialId`, `kind` (`direct_material` "Material direto" \|
  `packaging` "Embalagem"), `baseQuantity`, `baseUnit` (`UnitCode`), `plannedLossPercent`,
  `grossQuantity`, `averageUnitCost: string | null`, `cost: string | null`.
- `OperationCostLine`: `sequence`, `name`, `workCenterId`, `machineId: string | null`,
  `setupMinutes`, `perUnitMinutes`, `laborRate: AppliedRate | null`, `laborCost: string | null`,
  `machineRate: AppliedMachineRate | null`, `machineCost: string | null`.
  Exibição do custo de máquina: `machineId === null` → "Sem máquina"; `machineCost === null` →
  "Indisponível"; senão `formatCost`.
- `AppliedRate`: `rateId`, `hourlyRate`, `effectiveFrom`. `AppliedMachineRate` acrescenta
  `depreciationPerHour`, `energyPerHour`, `maintenancePerHour`.
- `OverheadLine`: `directLaborMinutes`, `directLaborHours`, `rate: AppliedRate | null`,
  `cost: string | null`.
- `ComponentTotals`: `directMaterial`, `packaging`, `labor`, `machine`, `overhead`, `total`, todos
  `string | null`.
- `Pendency`: `kind` (`material_without_cost` \| `labor_rate_missing` \| `machine_rate_missing` \|
  `overhead_rate_missing`), `materialId`, `workCenterId`, `machineId` (`string | null`).

### `Margin`, `Price`, `VariantCost`

- `Margin`: `amount: string | null` (BRL), `percent: string | null`.
- `Price`: `amount: string`, `currency: 'BRL'`.
- `VariantCost`: `variantId`, `productId`, `variantStatus` (`active` \| `archived`), `estimate`,
  `currentStandardCost: StandardCostSummary | null`, `price: Price | null`, `estimatedMargin`,
  `standardMargin`.
- `marginUnavailableReason(kind: 'estimated' | 'standard', cost: VariantCost, field: 'amount' |
'percent')` → `'no_price' | 'incomplete' | 'no_specification' | 'no_standard' | 'zero_price' |
null` (só para escolher o texto; não recalcula a margem).

### `StandardCostSummary` / `StandardCost`

- Resumo: `id`, `variantId`, `specificationVersionId`, `specificationVersionNumber`,
  `specificationVersionIsCurrent`, `isCurrent`, `referenceDate`, `totalCost`, `createdAt`
  (`createdByUserId` é lido mas não exibido).
- Completo: resumo + `items`, `operations`, `overhead` (não nulos), `totals`.

### `ProductCostSummary`

- `productId`, `referenceDate`, `variants: VariantCostRow[]` (≤ 100), `minEstimatedCost`,
  `maxEstimatedCost`, `minStandardCost`, `maxStandardCost` (`string | null`), `incompleteCount`,
  `withoutSpecificationCount`, `withoutStandardCount`, `truncated`.
- `VariantCostRow`: `variantId`, `sku`, `variantStatus`, `estimateStatus`, `estimatedCost`,
  `standardCost` (`string | null`), `price: Price | null`, `estimatedMargin`, `standardMargin`.

### `OverheadRate`

- `id`, `hourlyRate`, `effectiveFrom` (data), `status` (`active` \| `cancelled`), `createdAt`,
  `cancelledAt: string | null`.
- `EffectiveOverheadRate`: `date` (hoje UTC no servidor), `rate: OverheadRate | null`.
- `overheadRateState(rate, effectiveId, todayUtc)` — `todayUtc` = `EffectiveOverheadRate.date`; → `'cancelled' | 'current' | 'future' |
'ended'` (R10). Rótulos: "Cancelada", "Vigente", "Futura", "Encerrada".
- `derivedEnd(rates, index, hasNext)` → `string | 'open' | 'unknown'` (próxima ativa; sem fim;
  desconhecido quando a sucessora pode estar na próxima página).
- `canCancel(rate, todayUtc)` → ativa e `effectiveFrom > todayUtc`.
- `OverheadRateDraft` `{ hourlyRate: string; effectiveFrom: string }` → `validateOverheadRate`
  → `{ ok: true, request: { hourly_rate, effective_from } } | { ok: false, errors }`; erros:
  `hourlyRate`: `required` \| `invalid` \| `too_many_decimals` \| `too_large`; `effectiveFrom`:
  `required` \| `out_of_range`.

### `CostingIntent`

- `{ key: string; body: string }` (corpo serializado). `intentFor(previous, body, newKey)`
  reutiliza a chave se o corpo for igual; senão gera nova. Fixar padrão usa corpo `""`.

### `CostingError`

- `{ kind: 'unauthenticated' | 'forbidden' | 'not_found' | 'validation' | 'conflict' |
'unavailable' | 'network' | 'unexpected'; code?: CostingConflictCode }`;
  `CostingConflictCode` = `incomplete_estimate` \| `no_current_specification` \|
  `archived_variant` \| `idempotency_key_reused` \| `rate_not_after_latest` \|
  `rate_before_today` \| `rate_already_effective`.

### Permissões

- `canReadCosting(m)` = `costing.read`; `canManageCosting(m)` = `costing.read` + `costing.manage`;
  `canSeeVariantCost(m)` = `catalog.products.read` + `costing.read`.

## Domínio `valuation`

### `ItemValuation`

| Campo             | Tipo                      | Regra                                                     |
| ----------------- | ------------------------- | --------------------------------------------------------- |
| `itemKind`        | `'variant' \| 'material'` |                                                           |
| `itemId`          | `string`                  |                                                           |
| `quantity`        | `string`                  | inteiro (variante) ou decimal na unidade-base (material)  |
| `unit`            | `string`                  | `unit` ou código da unidade-base                          |
| `hasCost`         | `boolean`                 |                                                           |
| `stockValue`      | `string \| null`          | nulo junto com `averageUnitCost` quando `hasCost = false` |
| `averageUnitCost` | `string \| null`          |                                                           |

- `canOpeningValue(v)` = `!hasCost` e quantidade > 0; `canRevalue(v)` = `hasCost` e quantidade
  > 0 (comparação textual exata, sem `Number`).

### `ValuationEntry`

- `id`, `entryType` (`movement` \| `opening_valuation` \| `revaluation`), `source` (`manual` \|
  `automatic` \| ausente), `originMovementId`, `movementReason`, `reason`, `itemKind`, `itemId`,
  `quantityDelta`, `valueDelta`, `unitCost`, `stockValueAfter`, `averageUnitCostAfter`
  (`string | null`), `occurredAt`, `replayed?: boolean`.
- `entryTypeLabel(entry, itemKind)`: "Movimento — {motivo}" (motivo por `reasonLabel` ou
  `materialReasonLabel`), "Valorização inicial manual", "Valorização inicial automática",
  "Reavaliação".

### `ValuationList`

- `items: ItemValuation[]`, `totals: { stockValue: string; valuedItems: number; uncostedItems:
number }`.

### Rascunhos

- `OpeningValuationDraft { unitCost: string; unitCode?: UnitCode }` → `validateOpeningValuation`
  → request `{ unit_cost, unit_code? }` (omitir `unit_code` quando for a unidade-base ou
  variante); erros `unitCost`: `required` \| `invalid` \| `too_many_decimals`.
- `RevaluationDraft { stockValue: string; reason: string }` + valor atual →
  `validateRevaluation` → request `{ stock_value, reason }` (`reason` com `trim`); erros
  `stockValue`: `required` \| `invalid` \| `too_many_decimals` \| `unchanged`; `reason`:
  `required` \| `too_long` (> 500).

### `ValuationError`

- Mesmos `kind` de `CostingError`; `code?: string` (código recebido em `409`, R6).

### Permissões

- `canReadValuation(m)` = `inventory.stock.read` + `inventory.costs.read`;
  `canWriteValuation(m)` = `inventory.stock.adjust` + `inventory.costs.read`.

## Estado (Redux)

### `variantCosts` (costing)

```text
{
  costs: Record<variantId, Loadable<VariantCost>>
  standardHistory: Record<variantId, Loadable<{ page: number; items: StandardCostSummary[]; hasNext: boolean }>>
  standardCosts: Record<standardCostId, Loadable<StandardCost>>
  productSummaries: Record<productId, Loadable<ProductCostSummary>>
}
Loadable<T> = { status: 'idle' | 'loading' | 'ready' | 'failed'; value?: T; error?: CostingError; requestId?: string }
```

### `overheadRates` (costing)

```text
{ effective: Loadable<EffectiveOverheadRate>; history: Loadable<{ page; items; hasNext }> }
```

### `valuations` (valuation)

```text
{
  items: Record<`${kind}:${id}`, Loadable<ItemValuation>>
  entries: Record<`${kind}:${id}`, Loadable<{ page; items: ValuationEntry[]; hasNext }>>
  tenant: Loadable<{ totals: ValuationTotals }>
  materialList: Loadable<{ page; hasCost: boolean | null; items: ItemValuation[]; hasNext; totals }>
}
```

Todos voltam ao estado inicial em `tenantContextReset` e `sessionEnded`. Mutações não ficam no
store (intenção no diálogo); após sucesso, o thunk de consulta é despachado de novo.
