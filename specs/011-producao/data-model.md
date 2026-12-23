# Data Model: Produção (frontend)

Tipos de domínio em `frontend/src/production/domain/` (camelCase), mapeados dos DTOs de
[`openapi-admin-production.yaml`](../../docs/openapi-admin-production.yaml) v1.2.0 por
`infrastructure/productionDto.ts`. Decimais são `DecimalText` (string exata). Ids de usuário
(`*_user_id`, `Actor.user_id`) são mapeados só como instante (`at`) — nunca exibidos.

## Enumerações

| Tipo | Valores | Rótulo (pt-BR) |
| --- | --- | --- |
| `OrderStatus` | `draft`, `planned`, `released`, `in_progress`, `paused`, `completed`, `closed`, `cancelled` | Rascunho, Planejada, Liberada, Em produção, Pausada, Concluída, Encerrada, Cancelada |
| `OperationStatus` | `pending`, `in_progress`, `paused`, `completed` | Pendente, Em andamento, Pausada, Concluída |
| `MaterialKind` | `direct_material`, `packaging` | Matéria-prima, Embalagem |
| `ReservationStatus` | `active`, `released` | Ativa, Liberada |
| `RecordKind` | `consumption`, `loss`, `labor`, `machine`, `scrap` | Consumo, Perda, Mão de obra, Máquina, Refugo |

`RecordKind` → caminho: `material-consumptions`, `material-losses`, `labor-entries`,
`machine-entries`, `scrap-entries`.

## Entidades

### OrderSummary (lista)

`id`, `number`, `variantId`, `quantity` (inteiro), `dueDate: CivilDate | null`, `status`,
`specificationVersionId`, `specificationVersionNumber`, `createdAt`.

### Order (detalhe) = OrderSummary +

- `note: string | null`, `revision: number`, `hasStandardCost: boolean` (de `standard_cost_id !==
  null`; o id não é exibido)
- `materials: PlannedMaterial[]` — `position`, `materialId`, `kind`, `baseQuantity`, `baseUnit`,
  `plannedLossPercent`, `requiredQuantity` (vazio até planejar)
- `operations: OrderOperation[]` — `id`, `sequence`, `name`, `workCenterId`, `machineId | null`,
  `setupMinutes`, `perUnitMinutes`, `plannedMinutes`, `status`, `startedAt`, `completedAt`,
  `statusChangedAt`
- `reservations: Reservation[]` — `id`, `materialId`, `quantity`, `consumedQuantity`, `status`,
  `createdAt`, `releasedAt`
- `createdAt`, `plannedAt | null`, `releasedAt | null`, `cancelled: { at, reason } | null`,
  `startedAt | null`, `pauses: { pausedAt, reason, resumedAt | null }[]`
- `goodQuantity`, `scrapQuantity`, `completedAt | null`, `completionReason | null`,
  `closedAt | null`, `closingNote | null`

### OrderAvailability

`releasable: boolean`, `materials: { materialId, requiredQuantity, onHand, reservedByOthers,
reservedForOrder, availableForOrder (pode ser negativo), shortage }[]`.

### Records (apontamentos) — base comum

`id`, `recordedAt`, `reversal: { at, reason } | null` (de `reversed`, `reversed_at`,
`reversal_reason`; ids de movimento e de usuário descartados).

- `MaterialConsumption`: `materialId`, `quantity`, `unitCode`, `baseQuantity`,
  `fromReservationQuantity`, `overPlannedQuantity`, `reason | null`, `isRework`
- `MaterialLoss`: `materialId`, `quantity`, `unitCode`, `baseQuantity`, `reason`
- `LaborEntry`: `operationId`, `employeeId`, `workCenterId`, `hours`, `workDate`, `isRework`,
  `hasRate`
- `MachineEntry`: `operationId`, `machineId`, `workCenterId`, `hours`, `workDate`, `isRework`,
  `hasRate`
- `ScrapEntry`: `operationId | null`, `quantity` (inteiro), `reason`

`hasRate` não é exibido como custo; quando `false`, a linha mostra "Sem taxa vigente" (informativo).

### ProductionOutput (entrega)

`id`, `quantity`, `recordedAt`, `reversal: { at, reason } | null`. Página: `items`, `total`.

### MaterialUsageLine

`materialId`, `inSnapshot`, `baseUnitCode`, `requiredQuantity`, `reservedQuantity`,
`consumedFromReservation`, `remainingReserved`, `overPlannedConsumed`, `lostQuantity`.

## Pedidos (domínio → corpo)

| Pedido | Campos | Validação no cliente |
| --- | --- | --- |
| `CreateOrderRequest` | `variantId`, `quantity`, `dueDate \| null`, `note \| null` | quantidade `^\d{1,7}$` em 1..1.000.000; data válida; nota `trim` ≤ 1.000 (vazia → `null`) |
| `UpdateOrderRequest` | `revision`, `quantity`, `dueDate`, `note` | idem |
| `RevisionRequest` | `revision` | — |
| `ReasonRequest` (cancelar, pausar, estornar) | `reason` | `trim` 1..500 |
| `ConsumptionRequest` | `materialId`, `quantity`, `unitCode`, `reason?`, `isRework` | decimal > 0, ≤ 6 casas; unidade entre base e conversões; motivo vazio → omitido; ≤ 500 |
| `LossRequest` | `materialId`, `quantity`, `unitCode`, `reason` | decimal; motivo obrigatório |
| `LaborRequest` | `operationId`, `employeeId`, `hours`, `workDate`, `isRework` | horas decimal > 0 ≤ 6 casas; data ≤ hoje UTC; operação iniciada |
| `MachineRequest` | `operationId`, `machineId`, `hours`, `workDate`, `isRework` | idem; máquina do centro da operação |
| `ScrapRequest` | `quantity`, `reason`, `operationId?` | inteiro 1..1.000.000; motivo |
| `OutputRequest` | `quantity` | inteiro 1..1.000.000 |
| `CompleteRequest` | `reason?` | obrigatório (1..500) se `goodQuantity < quantity` |
| `CloseRequest` | `note?` | ≤ 500; vazia → corpo sem `note` |

Campos opcionais vazios são omitidos do corpo (nunca string vazia).

## Intenção (idempotência)

`ProductionIntent<R> = { key: string; request: R }`; `nextProductionIntent(previous, request,
newKey)` reutiliza `previous` se todos os campos primitivos forem iguais; senão gera chave nova.

## Estado (Redux)

```text
productionOrders
  general:   Loadable<{ page, filters: { status|null, dueFrom|null, dueTo|null }, items: OrderSummary[], hasNext }>
  byVariant: Record<variantId, Loadable<{ page, items, hasNext }>>
  orders:    Record<orderId, Loadable<Order>>
  availability: Record<orderId, Loadable<OrderAvailability>>
  usage:     Record<orderId, Loadable<MaterialUsageLine[]>>
  writing:   Record<orderId, boolean>      // transição em curso
productionRecords
  records:   Record<`${orderId}:${RecordKind}`, Loadable<{ page, items, hasNext }>>
  outputs:   Record<orderId, Loadable<{ page, items, total, hasNext }>>
```

`Loadable<T> = { status: 'idle'|'loading'|'ready'|'failed'; value?; error?: ProductionError;
requestId? }`. Ambos os slices voltam ao inicial em `tenantContextReset` e `sessionEnded`.

## Transições (ADR-023)

```text
draft ──plan──▶ planned ──release──▶ released ──start──▶ in_progress ◀─resume── paused
  │               │                    │                    │  └──pause──▶ paused
  └──cancel──▶ cancelled ◀──cancel─────┴────cancel          ├──complete / última entrega──▶ completed ──close──▶ closed
```

Operação: `pending ─start▶ in_progress ─pause▶ paused ─resume▶ in_progress ─complete▶ completed`
(só com ordem `in_progress`).
