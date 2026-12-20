# Data Model: Recursos produtivos (Etapa 10)

Modelo do cliente (domínio e estado). O formato de transporte é o do
[contrato](../../docs/openapi-admin-resources.yaml); o gateway converte snake_case → camelCase e
valida cada resposta (fora do formato → `unexpected`).

## Domínio (`frontend/src/resources/domain`)

### Tipos comuns

| Tipo                   | Definição                                                                    |
| ---------------------- | ---------------------------------------------------------------------------- |
| `ResourceStatus`       | `'active' \| 'inactive'`                                                     |
| `ResourceStatusFilter` | `ResourceStatus \| null` (null = Todos); no endereço `estado=ativo\|inativo` |
| `CivilDate`            | texto `AAAA-MM-DD`, entre `2000-01-01` e `9999-12-31`                        |
| `RateValue`            | texto decimal `^[0-9]{1,9}(\.[0-9]{1,6})?$` (BRL por hora)                   |
| `ResourceError`        | `{ kind: CatalogErrorKind; reason?: ResourceConflictReason }` (research R2)  |

### WorkCenter (centro de trabalho)

| Campo                    | Tipo             | Regras                                                                           |
| ------------------------ | ---------------- | -------------------------------------------------------------------------------- |
| `id`                     | UUID             |                                                                                  |
| `name`                   | string           | 1–100 após `trim`                                                                |
| `code`                   | string           | 1–30 após `trim`, sem caracteres de controle; único na loja sem caixa (servidor) |
| `description`            | string \| null   | até 500; vazio → `null`                                                          |
| `status`                 | `ResourceStatus` |                                                                                  |
| `createdAt`, `updatedAt` | ISO              | não exibidos                                                                     |

`WorkCenterInput = { name, code, description }` (substituição completa em criar e editar).

### Machine (máquina)

| Campo            | Tipo             | Regras                                         |
| ---------------- | ---------------- | ---------------------------------------------- |
| `id`             | UUID             |                                                |
| `name`           | string           | 1–100                                          |
| `code`           | string           | 1–30, mesma regra do centro; unicidade própria |
| `workCenterId`   | UUID             | centro ativo da loja ao criar ou trocar        |
| `workCenterCode` | string           | exibido na lista e na página                   |
| `status`         | `ResourceStatus` |                                                |

`MachineInput = { name, code, workCenterId }`.

### JobFunction (função)

| Campo    | Tipo             | Regras                         |
| -------- | ---------------- | ------------------------------ |
| `id`     | UUID             |                                |
| `name`   | string           | 1–100; único na loja sem caixa |
| `status` | `ResourceStatus` |                                |

`JobFunctionInput = { name }`.

### Employee (colaborador) — dado pessoal

| Campo              | Tipo             | Regras                                                         |
| ------------------ | ---------------- | -------------------------------------------------------------- |
| `id`               | UUID             |                                                                |
| `name`             | string           | 1–200                                                          |
| `jobFunctionId`    | UUID             | função ativa ao criar ou trocar                                |
| `jobFunctionName`  | string           | exibido na lista                                               |
| `registrationCode` | string \| null   | até 30, mesma regra do código; vazio → `null`; único sem caixa |
| `status`           | `ResourceStatus` |                                                                |

`EmployeeInput = { name, jobFunctionId, registrationCode }`. Nunca registrado em log nem no
endereço.

### Rascunhos e validação (`resourceDraft.ts`)

- `validateWorkCenterDraft`, `validateMachineDraft`, `validateJobFunctionDraft`,
  `validateEmployeeDraft` → erros por campo: `required`, `too_long`, `control_chars`
  (código e matrícula), `reference_required` (centro, função).
- `toWorkCenterInput`, `toMachineInput`, `toJobFunctionInput`, `toEmployeeInput`: `trim` dos
  textos; descrição e matrícula vazias → `null`.
- `referenceOptions(index, currentId)` → opções ativas + a atual inativa marcada
  (`{ id, label, inactive: boolean }`), ordenadas por código (centros) ou nome (funções).

### Taxas

| Tipo                 | Campos                                                                                                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `LaborRate`          | `id`, `workCenterId`, `hourlyRate: RateValue`, `effectiveFrom: CivilDate`, `status: 'active' \| 'cancelled'`, `createdAt`, `cancelledAt: string \| null`                 |
| `MachineRate`        | `id`, `machineId`, `depreciationPerHour`, `energyPerHour`, `maintenancePerHour`, `hourlyRate` (total do servidor), `effectiveFrom`, `status`, `createdAt`, `cancelledAt` |
| `Rate`               | `LaborRate \| MachineRate` (união discriminada por `ownerKind`)                                                                                                          |
| `EffectiveRate`      | `{ date: CivilDate; rate: Rate \| null }` (null = "Sem taxa vigente")                                                                                                    |
| `LaborRateRequest`   | `{ hourlyRate: RateValue; effectiveFrom: CivilDate }`                                                                                                                    |
| `MachineRateRequest` | `{ depreciationPerHour; energyPerHour; maintenancePerHour; effectiveFrom }` (sem total)                                                                                  |
| `RateOwner`          | `{ kind: 'work_center' \| 'machine'; id: string }`                                                                                                                       |

`currency` (`BRL`) e `time_unit` (`hour`) são validados no DTO e não guardados.

### Linha do tempo (`rateTimeline.ts`)

`RateRow = { rate: Rate; endsOn: CivilDate | null; situation: 'current' | 'future' | 'ended' |
'cancelled'; cancellable: boolean }`.

- Ordena por `effectiveFrom` ascendente (o servidor já envia assim; a função não depende disso).
- Para cada taxa não cancelada, `endsOn = previousDay(next.effectiveFrom)` da próxima não
  cancelada; a última não cancelada tem `endsOn = null`. Canceladas: `endsOn = null`.
- `situation`: `cancelled` se cancelada; `future` se `effectiveFrom > today`; `current` se é a
  não cancelada de maior início `≤ today`; senão `ended`.
- `cancellable = situation === 'future'`.
- `minimumStart(rates, today)`: sem não canceladas → `2000-01-01`; senão
  `max(nextDay(latest.effectiveFrom), today)`.

### Rascunho de taxa (`rateDraft.ts`)

- Campos de texto: `hourlyRateText` (centro) ou `depreciationText`, `energyText`,
  `maintenanceText` (máquina); `effectiveFromText`.
- `validateLaborRateDraft` / `validateMachineRateDraft` → `LaborRateRequest | MachineRateRequest`
  ou erros por campo (`RateInputError` de R4; data: `required`, `invalid`, `out_of_range`).
- `machineRatePreview(draft)` → texto do total (`addDecimalText` dos três) ou `null` se algum
  componente for inválido.

### Intenção (`rateIntent.ts`)

`RateIntent = { key: string; owner: RateOwner; request: LaborRateRequest | MachineRateRequest }`;
`nextRateIntent(previous, owner, request, newKey)` reutiliza `previous.key` quando dono e pedido
normalizado são iguais; senão usa `newKey`.

### Formatação (`resourceFormat.ts`)

- `formatRateBrl(value)` → "R$ 25,50" (mínimo 2, até 6 casas, sem arredondar; milhar com ponto).
- `formatCivilDate(date)` → "01/12/2026".
- `statusLabel(status)` → "Ativo"/"Inativo"; `rateSituationLabel(situation)` → "Vigente",
  "Futura", "Encerrada", "Cancelada"; `formatRateEnd(endsOn)` → "até 31/12/2026" / "sem fim".

### Paginação e endereços (`resourcesPagination.ts`)

`RESOURCE_PAGE_SIZE = 25`, `RESOURCE_INDEX_PAGE_SIZE = 100`, `RESOURCE_INDEX_MAX_PAGES = 10`,
`RATE_HISTORY_PAGE_SIZE = 100`, `RATE_HISTORY_MAX_PAGES = 10`, `RATE_ROWS_PER_PAGE = 25`;
caminhos `/recursos`, `/recursos/centros`, `/recursos/maquinas`, `/recursos/funcoes`,
`/recursos/colaboradores`; `workCentersHref({ page, status })`, `machinesHref({ page, status,
workCenterId })`, `workCenterHref(id)`, `machineHref(id)`, `jobFunctionsHref`, `employeesHref`;
`parseResourceStatusParam`, `isResourceId` (UUID).

### Áreas internas (`resourceAreas.ts`)

`RESOURCE_SECTIONS = [centros (resources.read), maquinas (resources.read), funcoes
(resources.read), colaboradores (resources.employees.read)]`; `visibleSections(membership)`;
`firstVisibleSection(membership)`.

### Permissões (`resourcePermissions.ts`)

Funções puras sobre a membership ativa: `canReadResources`, `canManageResources`,
`canReadEmployees`, `canManageEmployees`, `canReadRates` (`resources.read` e
`inventory.costs.read`), `canManageRates` (`resources.manage` e `inventory.costs.read`).

## Estado (`frontend/src/resources/state`)

Todos os slices voltam ao estado inicial em `tenantContextReset` e `sessionEnded`.

### `workCenters`

```text
{
  list: { page, status, items: WorkCenter[], hasNext, load: 'idle'|'loading'|'ready'|'failed',
          error: ResourceError | null, requestId: string | null },
  index: { items: WorkCenter[], truncated: boolean, load, error, requestId },
  current: { id: string | null, item: WorkCenter | null, load, error, requestId },
  listRequired: boolean
}
```

Reducers: `listApplied` (descarta `listRequired`), resultados dos thunks (aplicados só com o
`requestId` corrente), `workCenterSaved` (atualiza `current`, a linha da lista e o índice com o
devolvido).

### `machines`

Mesmo formato, com `list.workCenterId` no filtro; sem `index`.

### `jobFunctions`

`{ list, index }` (sem `current`).

### `employees`

`{ list }` (sem `current` nem índice). Só preenchido com `resources.employees.read`.

### `resourceRates`

```text
{
  owner: RateOwner | null,
  history: { rates: Rate[], truncated: boolean, load, error, requestId },
  effective: { value: EffectiveRate | null, load, error, requestId }
}
```

Trocar de dono (abrir outro centro ou máquina) limpa o histórico e a taxa vigente.

### Selectors

`selectWorkCenterList`, `selectWorkCenterIndexOptions(currentId)`, `selectCurrentWorkCenter`,
`selectWorkCenterListRequired`, os equivalentes de máquinas, funções e colaboradores,
`selectRateRows(today)` (memoizado sobre `rateTimeline`), `selectRatePage(page, today)`,
`selectMinimumStart(today)`, `selectEffectiveRate`.

## Aplicação (`frontend/src/resources/application`)

- `ports.ts`: `WorkCenterGateway` (list, get, create, update, setStatus, listLaborRates,
  getEffectiveLaborRate, addLaborRate(key, request), cancelLaborRate), `MachineGateway` (mesmas,
  com rates de máquina), `JobFunctionGateway` (list, get, create, update, setStatus),
  `EmployeeGateway` (list, get, create, update, setStatus); deps por agregado — `WorkCenterDeps`,
  `MachineDeps`, `JobFunctionDeps`, `EmployeeDeps` (cada uma com seu gateway + `requestScope`,
  `clock`, `newIdempotencyKey`) — e `ResourcesDeps` como interseção, registradas no store à
  medida que cada história implementa seu gateway.
- Thunks: `loadWorkCenterPage`, `loadWorkCenterIndex`, `loadWorkCenter`, `createWorkCenter`,
  `updateWorkCenter`, `setWorkCenterStatus`; `loadMachinePage`, `loadMachine`, `createMachine`,
  `updateMachine`, `setMachineStatus`; `loadJobFunctionPage`, `loadJobFunctionIndex`,
  `createJobFunction`, `updateJobFunction`, `setJobFunctionStatus`; `loadEmployeePage`,
  `createEmployee`, `updateEmployee`, `setEmployeeStatus`; `loadRateHistory(owner)`,
  `loadEffectiveRate(owner, date)`, `addRate(owner, intent)`, `cancelRate(owner, rateId)`,
  `issueRateIdempotencyKey`.
- `testing/`: gateways falsos e `resourcesStore` para os testes.

## Transições de estado

- Recurso: `active ⇄ inactive` por `PUT .../status`; mesmo estado → `200` sem mudança.
- Taxa: `active → cancelled` só se `effectiveFrom > hoje (UTC)`; `cancelled` é final; cancelar
  de novo → `200` sem mudança. Taxas nunca são editadas.
