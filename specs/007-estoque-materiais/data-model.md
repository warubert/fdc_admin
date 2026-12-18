# Data Model: Estoque de materiais (etapa 9)

Todos os valores decimais são **texto** no formato do contrato (ponto decimal, sem separador de
milhar), nunca `number` (Princípio V). `UnitCode` = `'unit' | 'g' | 'kg' | 'cm' | 'm' | 'ml' | 'l'`
(`materials/domain/unit`).

## Domínio (`frontend/src/materialStock/domain`)

### MaterialBalance

| Campo | Tipo | Origem / regra |
| ----- | ---- | -------------- |
| `materialId` | string (UUID) | `material_id`; MUST ser o material pedido |
| `quantity` | string | `quantity`, `^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,6})?$` (nunca negativo) |
| `unit` | UnitCode | `unit` (unidade-base) |

`location_id`/`location_name` ("Principal") não são guardados (local único).

### MaterialMovement

| Campo | Tipo | Origem / regra |
| ----- | ---- | -------------- |
| `id` | string | `id` |
| `materialId` | string | MUST ser o material pedido |
| `type` | `MovementType` | `movement_type` ∈ inbound/outbound/adjustment; outro valor → resposta fora do formato |
| `quantityDelta` | string | `quantity_delta` (com sinal, na base) |
| `inputQuantity` | string | `input_quantity` (com sinal, na unidade informada) |
| `inputUnit` | UnitCode | `input_unit` |
| `baseUnit` | UnitCode | `base_unit` |
| `reason` | string | `reason`; valor desconhecido preservado e rotulado "Outro motivo" |
| `note` | string \| null | `note` |
| `balanceAfter` | string | `balance_after` (≥ 0, até 6 casas) |
| `occurredAt` | string (ISO UTC) | `occurred_at` |

`actor_user_id` não é exibido (dado pessoal sem leitura de equipe; Princípio IV).

### MaterialMovementRequest (pedido normalizado)

| Campo | Tipo | Regra |
| ----- | ---- | ----- |
| `type` | MovementType | obrigatório |
| `unitCode` | UnitCode | base ou conversão habilitada do material |
| `quantity` | string | entrada/saída: positiva; ajuste: com sinal, não nula; até 6 casas |
| `reason` | ManualReason | um dos sete motivos manuais |
| `note` | string \| null | trim; obrigatório com `other`; ≤ 500 caracteres; vazio → `null` (não enviado) |
| `unitCost` | string \| null | só entrada ou ajuste positivo, com permissão e campo preenchido; `^[0-9]+(\.[0-9]{1,6})?$` |

Corpo HTTP: `{ movement_type, quantity, unit_code, reason, note?, unit_cost? }` — `note` e
`unit_cost` omitidos quando `null`.

### MaterialMovementDraft (estado local do diálogo)

`{ type, unitCode, quantityText, reason: ManualReason | '', note, unitCostText }`. Erros por campo:
`quantity` (`required` | `invalid` | `negative` | `zero` | `too_many_decimals` | `too_large` |
`ambiguous_dot`), `unitCode` (`required` | `not_allowed`), `reason` (`required`), `note`
(`required_for_other` | `too_long`), `unitCost` (erros de `parseUnitCostInput`). Valor inicial:
tipo "Entrada", unidade-base, demais vazios.

### MaterialMovementIntent

`{ key: string (UUID), request: MaterialMovementRequest }` — regra em research R3.

### MaterialAvailability

| Campo | Tipo | Regra |
| ----- | ---- | ----- |
| `materialId` | string | MUST ser o material pedido |
| `baseUnit` | UnitCode | `base_unit` (fora do catálogo → fora do formato) |
| `onHand`, `reserved`, `available` | string | `^-?[0-9]+(\.[0-9]+)?$`; `available` pode ser negativo |
| `reservations` | MaterialReservation[] | mais antigas primeiro (ordem do servidor), ≤ 100 |
| `truncated` | boolean | `reservations_truncated` |

### MaterialReservation

`{ id, originKind: 'production_order' | string, originId, quantity, consumedQuantity, createdAt }`
— `remaining` é derivado na apresentação (`quantity − consumedQuantity`, exato).

## Estado (`state/materialStockSlice.ts`, slice `materialStock`)

```ts
type LoadStatus = 'idle' | 'loading' | 'ready' | 'failed'

interface Loadable<T> {
  status: LoadStatus
  data: T | null
  error: CatalogError | null
  requestId: string | null
}

interface MaterialStockState {
  materialId: string | null           // material da página aberta
  balance: Loadable<MaterialBalance>
  movements: {
    page: number                      // base 1
    status: LoadStatus
    items: MaterialMovement[]
    hasNext: boolean                  // página cheia (25)
    error: CatalogError | null
    requestId: string | null
  }
  availability: Loadable<MaterialAvailability>
}
```

Transições:

- `tenantContextReset`, `sessionEnded` → estado inicial.
- `*.pending` → grava `materialId` e `requestId`, `status: 'loading'`; se `materialId` mudou,
  limpa os dados do material anterior; o saldo mantém o valor anterior do mesmo material enquanto
  recarrega (US1 cenário 6: falha não apaga o exibido).
- `*.fulfilled` → aplica só se `requestId` for o atual.
- `*.rejected` → ignora `discarded` e `requestId` obsoleto; senão `failed` com o erro.
- `recordMaterialMovement.fulfilled` → saldo `{ quantity: balanceAfter, unit: baseUnit }` como
  `ready` (autoridade da mesma transação); a tela em seguida recarrega o histórico na página 1 e a
  disponibilidade.

Selectors: `selectMaterialBalance`, `selectMaterialMovements`, `selectMaterialAvailability`
(por `materialId`, retornando vazio se for outro material); permissões
`selectCanReadMaterialStock` (`inventory.stock.read`), `selectCanAdjustMaterialStock`
(`inventory.stock.adjust`), `selectCanSendMaterialUnitCost` (`inventory.costs.read` +
`inventory.stock.adjust`) sobre os selectors de identidade existentes.
