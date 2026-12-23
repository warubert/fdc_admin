# Data Model: Custo real e relatórios (Etapa 14)

Tipos de domínio (TypeScript, sem dependência de React, Next, Redux ou HTTP). Decimais são
`string` exatas (`Decimal = string`, padrão `^-?[0-9]+(\.[0-9]+)?$`); nulos do contrato viram
`null`. O DTO converte `snake_case` → `camelCase` e recusa formato inesperado (`unexpected`).

## costing/domain/actualCost.ts

```ts
type CostComponent = 'direct_material' | 'packaging' | 'material_loss' | 'labor' | 'machine' | 'overhead'
type CostComponents = Record<CostComponent | 'total', Decimal | null>

type ActualCostSourceKind = 'material_consumption' | 'material_loss' | 'labor_entry' | 'machine_entry'

interface ActualCostLine {
  component: CostComponent
  sourceKind: ActualCostSourceKind
  sourceId: string            // nunca exibido; chave de lista
  isRework: boolean
  value: Decimal | null
  materialId: string | null
  baseQuantity: Decimal | null
  overPlannedQuantity: Decimal | null
  employeeId: string | null
  machineId: string | null
  hours: Decimal | null
  workDate: string | null     // AAAA-MM-DD
  rate: Decimal | null
  // movement_id e rate_id são descartados pelo DTO (não exibidos, não usados)
}

type ActualCostIssueCode = 'material_without_cost' | 'labor_rate_missing' | 'machine_rate_missing' | 'overhead_rate_missing'
interface ActualCostIssue {
  code: ActualCostIssueCode   // código desconhecido → DTO inválido (unexpected)
  sourceId: string
  referenceId: string | null  // material, centro de trabalho ou máquina, conforme o código (R11)
  workDate: string | null
}

interface ActualCost {
  orderId: string
  orderNumber: number
  variantId: string
  status: string              // estado da ordem (rótulo pelo formatador de produção)
  isProvisional: boolean
  isComplete: boolean
  goodQuantity: number
  scrapQuantity: number
  components: CostComponents
  unitCost: Decimal | null
  reworkCost: Decimal | null
  frozenAt: string | null     // instante ISO
  lines: ActualCostLine[]
  issues: ActualCostIssue[]
}

interface Variance {
  orderId: string
  standardCostId: string
  isProvisional: boolean
  goodQuantity: number
  standardUnit: CostComponents
  standard: CostComponents
  actual: CostComponents
  variance: CostComponents
  variancePercent: CostComponents
  plannedSetupMinutes: Decimal
  reworkCost: Decimal | null
}
```

Regras puras (com testes):

- `COST_COMPONENTS` em ordem fixa de exibição: materiais diretos, embalagem, perdas de material,
  mão de obra, máquina, overhead; depois o total.
- `componentLabel(c)`, `sourceKindLabel(k)`, `issueText(issue, refs)` (R11).
- `percentText(percent, standard)`: `null` + padrão zero exato → "Sem percentual"; `null` nos
  demais → "Indisponível"; valor → `formatPercent`.
- `costText(value)`: `null` → "Indisponível"; valor → `formatMoney` (preserva casas).
- `isZeroDecimal(text)`: regex `^-?0+(\.0+)?$` (sem ponto flutuante).
- `actualCostState(cost)`: `'provisional' | 'frozen'` a partir de `isProvisional`.

## costing/domain/costReports.ts

```ts
interface ReportPage<T> { items: T[]; limit: number; offset: number; total: number }

interface OrderCostReportRow {
  orderId: string; orderNumber: number; variantId: string
  closedAt: string            // instante ISO
  goodQuantity: number; scrapQuantity: number; isComplete: boolean
  actualTotal: Decimal | null; unitCost: Decimal | null
  standardTotal: Decimal      // não nulo no contrato
  varianceTotal: Decimal | null
}

interface VariantCostReportRow {
  variantId: string; orders: number; incompleteOrders: number
  goodQuantity: number         // peças boas das ordens completas
  actualTotal: Decimal | null; averageUnitCost: Decimal | null
  currentStandardUnitCost: Decimal | null; varianceTotal: Decimal | null
}

interface CostReportQuery { from: string; to: string; variantId: string | null; page: number }
```

## production/domain/outputReport.ts

```ts
interface OutputReportRow { day: string; variantId: string; goodQuantity: number; scrapQuantity: number }
interface OutputReportQuery { from: string; to: string; variantId: string | null; page: number }
```

(`ReportPage<T>` reaproveitado de um módulo compartilhado de relatórios — ver abaixo.)

## shared/domain/reportPeriod.ts e shared/domain/reportPagination.ts

Usados pelos dois domínios (por isso em `shared/domain`):

```ts
const MAX_REPORT_DAYS = 366
const REPORT_PAGE_SIZE = 50
type PeriodError = 'from_required' | 'to_required' | 'invalid_date' | 'from_after_to' | 'too_long'

parseReportDate(text): string | null                    // AAAA-MM-DD real (29/02 só em bissexto)
inclusiveDays(from, to): number                         // aritmética inteira de calendário
validateReportPeriod(from, to): PeriodError | null
defaultReportPeriod(todayUtc: string): { from, to }     // from = todayUtc − 29 dias
addDays(date, n): string
reportOffset(page): number                              // (page − 1) × 50
lastReportPage(total): number                           // max(1, ceil(total / 50)) e ≤ página do offset 10.000
hasNextReportPage(page, count, total): boolean
reportQueryKey(query): string                           // estável: from|to|variant|page
```

`todayUtc` é injetado (relógio na borda da UI) para os testes serem determinísticos.

## Estado

### `actualCosts` (costing/state/actualCostsSlice.ts)

```ts
type Loadable<T> = { status: 'idle' | 'loading' | 'succeeded' | 'failed'; value: T | null; error: CostingError | null; requestId: string | null }
interface ActualCostsState { byOrder: Record<string, { actualCost: Loadable<ActualCost>; variance: Loadable<Variance> }> }
```

- `loadActualCost(orderId)` e `loadVariance(orderId)`: `pending` marca `loading` com o
  `requestId`; `fulfilled` só aplica se o `requestId` for o atual; `rejected` com `not_started` vira
  `failed` + erro `{ kind: 'conflict', code: 'not_started' }`, que a UI exibe como estado
  informativo ("ainda não iniciada"), não como falha.
- Limpo em `tenantContextReset` e `sessionEnded`.
- Selectors: `selectActualCostEntry(orderId)`, `selectVarianceEntry(orderId)`,
  `selectCanSeeActualCost`.

### `costReports` (costing/state/costReportsSlice.ts)

```ts
interface ReportEntry<T> { status; queryKey: string | null; page: ReportPage<T> | null; error; requestId }
interface CostReportsState { orders: ReportEntry<OrderCostReportRow>; variants: ReportEntry<VariantCostReportRow> }
```

- Resposta aplicada só se `requestId` e `queryKey` forem os atuais; limpo na troca de loja e no
  fim da sessão. Selectors: `selectOrderCostReport`, `selectVariantCostReport`,
  `selectCanReadCostReports`.

### `outputReports` (production/state/outputReportsSlice.ts)

- Mesmo formato com uma entrada `output`; selectors `selectOutputReport`,
  `selectCanReadOutputReport`.

## Permissões (funções puras)

- `costing/domain/costingPermissions.ts`: `canSeeActualCost`, `canReadCostReports`
  (`costing.read` ∧ `production.read`).
- `production/domain/productionPermissions.ts`: `canReadOutputReport` (`production.read`).

## Erros

- `CostingConflictCode` ganha `'not_started'`, documentado só para `getActualCost` e
  `getVariance`: `409` com `error.code = "not_started"` vira `{ kind: 'conflict', code:
  'not_started' }`. `CatalogErrorKind` não muda. Predicado puro `isNotStarted(error)`.
