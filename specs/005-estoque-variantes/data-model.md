# Data Model: Estoque — saldo, histórico e movimentos de cada variante

Todos os tipos são serializáveis e vivem só em memória (ADR-013). Quantidades e saldos são
inteiros (`number`, sempre `Number.isSafeInteger`); custo unitário é texto decimal.

## Domínio (`frontend/src/inventory/domain`)

### `MovementType`

`'inbound' | 'outbound' | 'adjustment'` — rótulos "Entrada", "Saída", "Ajuste".

### `ManualReason` / `RecordedReason`

- `ManualReason`: `'opening_stock' | 'inventory_count' | 'damage' | 'loss' | 'internal_use' |
  'return' | 'other'` (`MANUAL_REASONS`, na ordem de exibição).
- `RecordedReason`: `ManualReason | 'production_output' | 'production_output_reversal'`.
- `StockMovement.reason` é `string`: motivo desconhecido é preservado e exibido como "Outro
  motivo" (`reasonLabel`).

| Motivo | Rótulo |
| ------ | ------ |
| `opening_stock` | Estoque inicial |
| `inventory_count` | Contagem de inventário |
| `damage` | Avaria |
| `loss` | Perda |
| `internal_use` | Uso interno |
| `return` | Devolução |
| `other` | Outro |
| `production_output` | Entrada da produção |
| `production_output_reversal` | Estorno de entrada da produção |
| (desconhecido) | Outro motivo |

### `StockBalance`

`{ variantId: string; quantity: number }` (local único "Principal", não exibido).

### `StockMovement`

`{ id, variantId, type: MovementType, delta: number (≠ 0), reason: string, note: string | null,
balanceAfter: number (≥ 0), occurredAt: string (ISO UTC) }`. `actor_user_id` e `location_id` não
são guardados (não exibidos nesta etapa).

### `UnitCost`

Texto `^\d+(\.\d{1,6})?$` (marca de tipo como `Amount` do preço).

### `MovementDraft` (estado local do diálogo)

`{ type: MovementType; quantityText: string; reason: ManualReason | ''; note: string;
unitCostText: string }`.

### `MovementRequest` (resultado da validação)

`{ type: MovementType; quantity: number; reason: ManualReason; note: string | null; unitCost:
UnitCost | null }`.

- `quantity`: entrada/saída > 0; ajuste ≠ 0 (com sinal). Até 9 dígitos.
- `note`: `trim()`; vazio → `null`; obrigatório com `other`; ≤ 500 caracteres.
- `unitCost`: só quando `canSendUnitCost` e `acceptsUnitCost(type, quantity)` (entrada, ou ajuste
  positivo); texto vazio → `null`.

### Validação (`validateMovementDraft(draft, { canSendUnitCost })`)

Devolve `{ ok: true, request }` ou `{ ok: false, errors }`, com `errors` por campo:

| Campo | Erros |
| ----- | ----- |
| `quantity` | `required`, `invalid` (letras, decimais, separadores), `zero`, `negative_not_allowed` (entrada/saída), `too_large` (> 9 dígitos) |
| `reason` | `required` |
| `note` | `required_for_other`, `too_long` |
| `unitCost` | `invalid`, `negative`, `too_many_decimals`, `too_large`, `ambiguous_dot` |

Sinais aceitos na quantidade do ajuste: "+", "-" e "−" (U+2212), com espaços nas extremidades.
Em entrada e saída, "+" é aceito e "-"/"−" geram `negative_not_allowed`.

### `projectedBalance(current, request)`

`current + signedDelta(request)`, onde `signedDelta` é `+q` (entrada), `−q` (saída) ou `q`
(ajuste). Só orientação no diálogo; um resultado negativo é exibido como aviso "O saldo ficaria
negativo." sem bloquear (o servidor decide, Princípio I).

### `MovementIntent` e `nextIntent`

`MovementIntent = { key: string; request: MovementRequest }`.
`nextIntent(previous: MovementIntent | null, request, newKey: () => string)`: devolve `previous`
quando `sameRequest(previous.request, request)`; senão `{ key: newKey(), request }`.

## Estado (`frontend/src/inventory/state/stockSlice.ts`)

```ts
type StockEntry =
  | { status: 'loading'; requestId: string }
  | { status: 'ready'; quantity: number; requestId: string }
  | { status: 'failed'; error: CatalogError; requestId: string }

interface MovementsState {
  variantId: string | null
  page: number            // 1-based
  status: 'idle' | 'loading' | 'ready' | 'failed'
  items: StockMovement[]
  hasNext: boolean
  error: CatalogError | null
  requestId: string | null
}

interface StockState {
  balances: Record<string, StockEntry>   // por variantId
  movements: MovementsState
}
```

Transições:

- `tenantContextReset`, `sessionEnded` → estado inicial.
- `loadVariantPage.pending` → `balances = {}` (lista mudou; `movements` intacto).
- `loadVariantStock.pending/fulfilled/rejected` → entrada da variante, ignorando `requestId`
  obsoleto e rejeição descartada.
- `loadStockMovements.pending` → `{ variantId, page, status: 'loading', items: [], hasNext:
  false, error: null, requestId }` (zera os itens para não misturar páginas ou variantes).
- `loadStockMovements.fulfilled` → `ready`, `items`, `hasNext = items.length === limit`, se
  `requestId` atual.
- `loadStockMovements.rejected` (não descartado, `requestId` atual) → `failed`.
- `recordStockMovement.fulfilled` → `balances[variantId] = { status: 'ready', quantity:
  movement.balanceAfter }`.

## Catálogo (`variantsSlice.located`)

```ts
located:
  | { status: 'idle' }
  | { status: 'loading'; productId: string; variantId: string; requestId: string }
  | { status: 'found'; productId: string; variant: Variant }
  | { status: 'failed'; productId: string; variantId: string; error: CatalogError }
```

Limpo em `tenantContextReset` e `sessionEnded`; `not_found` quando a lista se esgota sem a
variante.

## Selectors

- `selectCanReadStock`, `selectCanAdjustStock`, `selectCanSendUnitCost` (`inventory.costs.read`
  **e** `inventory.stock.adjust`).
- `selectStockEntries`, `selectStockEntry(state, variantId)`, `selectStockMovements`.
- `selectLocatedVariant`.
