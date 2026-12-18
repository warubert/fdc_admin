---

description: "Tarefas da etapa 9 — estoque de materiais"
---

# Tasks: Estoque de materiais — saldo, histórico, movimentos e disponibilidade

**Input**: Design documents from `specs/007-estoque-materiais/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: obrigatórios (constituição, Princípios VI e VIII). Em cada história, os testes vêm antes
da implementação e precisam falhar antes dela.

**Organization**: tarefas agrupadas por história de usuário (spec.md: US1 saldo e histórico, US2
registro, US3 disponibilidade, US4 acesso/troca de loja/sessão).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência pendente)
- **[Story]**: história atendida (US1…US4)
- Caminhos relativos à raiz do repositório; comandos `npm` executados em `frontend/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: nada a instalar nem gerar — contratos e tipos (`materials.ts`, `inventory.ts`) já
estão versionados (plan, Technical Context).

- [X] T001 Conferir em frontend/src/api/generated/materials.ts os caminhos `/api/v1/admin/inventory/materials/{material_id}/stock` e `/movements` e em frontend/src/api/generated/inventory.ts o caminho `/availability`; rodar `npm run api:generate` e confirmar `git diff --exit-code -- src/api/generated` sem diferença (nenhum contrato muda)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: tipos do domínio, aritmética decimal, porta, fake, slice registrado e permissões

**⚠️ CRITICAL**: nenhuma história começa antes desta fase

- [X] T002 Criar frontend/src/materialStock/domain/materialStock.ts com os tipos `MaterialBalance`, `MaterialMovement`, `MaterialMovementRequest`, `MaterialAvailability`, `MaterialReservation` conforme data-model.md (`MaterialBalance.quantity`, `MaterialMovement.quantityDelta`, `MaterialMovement.inputQuantity`, `MaterialMovement.inputUnit`, `MaterialMovement.balanceAfter`, `MaterialMovementRequest.quantity`, `MaterialMovementRequest.unitCode`, `MaterialMovementRequest.unitCost`, `MaterialAvailability.available`, `MaterialReservation.consumedQuantity`) e reexportar `MovementType`, `MOVEMENT_TYPES`, `MANUAL_REASONS`, `ManualReason`, `isManualReason` de frontend/src/inventory/domain/stock.ts (research R1)
- [X] T003 [P] Escrever testes de frontend/src/materialStock/domain/decimalText.test.ts: `isDecimalText` nos padrões do contrato (seis casas sem sinal, seis casas com sinal, casas livres com sinal da disponibilidade; recusa "01", "1.", ".5", "1,5", "1e3"); `addDecimalText` exata ("1.5"+"-0.25"="1.25", "0"+"-2.5"="-2.5", "0.000001"+"0.999999"="1", "-0"→"0", casas diferentes, valores grandes sem perda); `isNegativeDecimalText`; `formatSignedDecimalText` ("+1,5", "−2,5" com U+2212, "0" sem sinal, milhar "1.234,5") (research R4, R5)
- [X] T004 [P] Implementar frontend/src/materialStock/domain/decimalText.ts para passar T003 usando `BigInt` escalado e `formatDecimalText` de frontend/src/materials/domain/conversion.ts; sem `Number(`, `parseFloat`, `parseInt`, `toFixed`, `Intl.NumberFormat` (Princípio V)
- [X] T005 Criar frontend/src/materialStock/application/ports.ts com `MaterialStockGateway` e `MaterialStockDeps` (`materialStockGateway`, `requestScope`, `newIdempotencyKey`) conforme contracts/material-stock-gateway.md, reexportando `Result`/`PageRequest`
- [X] T006 [P] Criar frontend/src/materialStock/application/testing/fakeMaterialStockGateway.ts (respostas programáveis por método, registro das chamadas com chave e pedido, promessas controláveis para respostas atrasadas), no padrão de frontend/src/inventory/application/testing/fakeStockGateway.ts
- [X] T007 [P] Escrever testes de frontend/src/materialStock/state/materialStockSelectors.test.ts para as permissões: `selectCanReadMaterialStock` (`inventory.stock.read`), `selectCanAdjustMaterialStock` (`inventory.stock.adjust`), `selectCanSendMaterialUnitCost` (`inventory.costs.read` + `inventory.stock.adjust`), com membership ausente e com/sem cada permissão (research R10)
- [X] T008 [P] Escrever testes de frontend/src/materialStock/state/materialStockSlice.test.ts só para o estado inicial, `tenantContextReset` e `sessionEnded` (voltam ao inicial) (data-model.md, Estado)
- [X] T009 Implementar frontend/src/materialStock/state/materialStockSelectors.ts (permissões) e frontend/src/materialStock/state/materialStockSlice.ts (estado inicial e limpeza) para passar T007 e T008
- [X] T010 Registrar `materialStockSlice` em `combineSlices` em frontend/src/store/store.ts, com teste em frontend/src/store/store.test.tsx de que o slice existe e é limpo na troca de loja; `MaterialStockDeps` entra em `StoreDeps` e `makeStore` em T020, junto com o gateway HTTP
- [X] T011 Ajustar os auxiliares de teste frontend/src/materials/application/testing/materialsStore.ts, frontend/src/materials/ui/testing/renderMaterials.tsx e frontend/src/materials/ui/testing/twoStores.tsx para aceitar `materialStockGateway` falso e `newIdempotencyKey` determinístico, sem mudar o comportamento dos testes existentes (`npm test -- src/materials` continua verde)

**Checkpoint**: domínio base, porta, fake, slice vazio registrado e permissões prontos

---

## Phase 3: User Story 1 - Consultar saldo e histórico de um material (Priority: P1) 🎯 MVP

**Goal**: página `/materiais/[materialId]/estoque` com saldo na unidade-base e histórico paginado,
acessível pela ação "Estoque" da página do material.

**Independent Test**: abrir o estoque de um material com movimentos em unidades diferentes e
conferir saldo, ordem, quantidades, equivalência, motivos e saldos (spec US1).

### Tests for User Story 1 ⚠️

- [X] T012 [P] [US1] Escrever testes de frontend/src/materialStock/domain/materialStockFormat.test.ts: `formatMaterialQuantity("12.5","m")` → "12,5 m", "0" → "0 m", milhar; `formatMovementQuantity("150","cm")` → "+150 cm", "-2.5" → "−2,5 m"; `baseEquivalent` só quando `inputUnit ≠ baseUnit` ("= +1,5 m"); `materialReasonLabel` para os sete manuais, `purchase_receipt` "Recebimento de compra", `production_consumption` "Consumo da produção", `production_loss` "Perda da produção", `production_return` "Devolução da produção" e desconhecido "Outro motivo" (data-model.md `MaterialMovement.reason`, contracts/ui-material-stock.md §4)
- [X] T013 [P] [US1] Escrever testes de frontend/src/materialStock/infrastructure/httpMaterialStockGateway.test.ts para `getBalance` e `listMovements`: URL e `limit`/`offset`; `200` mapeado (data-model.md `MaterialBalance.quantity`, `MaterialBalance.unit`, `MaterialMovement.inputUnit`, `MaterialMovement.quantityDelta`, `MaterialMovement.balanceAfter`); `401`/`403`/`404`/`422` mapeados; `429`/`500` → `unexpected`; rede → `network`; corpo fora do formato (quantidade com sete casas, unidade fora do catálogo, `material_id` diferente, tipo desconhecido, lista não array) → `unexpected`; motivo desconhecido preservado (contracts/material-stock-gateway.md)
- [X] T014 [P] [US1] Escrever testes de frontend/src/materialStock/application/materialStockThunks.test.ts para `loadMaterialBalance` e `loadMaterialMovements` (página → `offset`, `MOVEMENTS_PAGE_SIZE` 25, erro rejeita com o `CatalogError`, resposta após `tenantContextReset` descartada)
- [X] T015 [P] [US1] Acrescentar a frontend/src/materialStock/state/materialStockSlice.test.ts e materialStockSelectors.test.ts: saldo `loading`/`ready`/`failed` com `requestId` obsoleto ignorado e valor anterior do mesmo material mantido ao recarregar; troca de `materialId` limpa dados do anterior; histórico paginado com `hasNext` (página cheia); `discarded` ignorado; selectors por material
- [X] T016 [P] [US1] Escrever testes de frontend/src/materialStock/ui/MaterialMovementsTable.test.tsx: colunas e `data-label`, quantidade + equivalência, rótulos de produção e compra, "—" sem observação, carregando, vazio na página 1 e em página > 1, falha com "Tentar de novo", paginação "Mais recentes"/"Mais antigos"/"Página {n}" (contracts/ui-material-stock.md §4)
- [X] T017 [P] [US1] Escrever testes de frontend/src/materialStock/ui/MaterialStockScreen.test.tsx: com `materials.read` + `inventory.stock.read`, cabeçalho (nome, categoria, "Unidade-base: …", estado, "Voltar ao material"), saldo "12,5 m", histórico; falha do saldo com nova tentativa só do saldo; recarga pelo endereço mostra o mesmo material; id inválido sem consulta e `404` → "Este material não está disponível." (contracts/ui-material-stock.md §2)
- [X] T018 [P] [US1] Acrescentar a frontend/src/materials/ui/MaterialDetailScreen.test.tsx: link "Estoque" para `/materiais/{id}/estoque` só com `inventory.stock.read` (contracts/ui-material-stock.md §1)

### Implementation for User Story 1

- [X] T019 [P] [US1] Implementar frontend/src/materialStock/domain/materialStockFormat.ts para passar T012, reutilizando `formatOccurredAt`/`movementTypeLabel` de frontend/src/inventory/domain/stockFormat.ts, `UNIT_SYMBOLS` e `formatSignedDecimalText`
- [X] T020 [US1] Implementar `getBalance` e `listMovements` em frontend/src/materialStock/infrastructure/httpMaterialStockGateway.ts (cliente tipado `materials.ts`, utilitários de frontend/src/catalog/infrastructure/catalogHttp.ts, validação por `isDecimalText` e `isUnitCode`) conforme data-model.md `MaterialBalance.materialId`, `MaterialBalance.quantity`, `MaterialBalance.unit`, `MaterialMovement.id`, `MaterialMovement.materialId`, `MaterialMovement.type`, `MaterialMovement.quantityDelta`, `MaterialMovement.inputQuantity`, `MaterialMovement.inputUnit`, `MaterialMovement.baseUnit`, `MaterialMovement.reason`, `MaterialMovement.note`, `MaterialMovement.balanceAfter`, `MaterialMovement.occurredAt` para passar T013; acrescentar `MaterialStockDeps` a `StoreDeps` e `materialStockGateway: deps.materialStockGateway ?? createHttpMaterialStockGateway(http)` a `makeStore` em frontend/src/store/store.ts
- [X] T021 [US1] Implementar `loadMaterialBalance` e `loadMaterialMovements` em frontend/src/materialStock/application/materialStockThunks.ts (sobre `catalogThunkCreator`/`settle`/`DISCARDED`, `pageOffset`) para passar T014
- [X] T022 [US1] Implementar os casos de saldo e histórico em frontend/src/materialStock/state/materialStockSlice.ts e os selectors em materialStockSelectors.ts para passar T015
- [X] T023 [P] [US1] Criar frontend/src/materialStock/ui/materialStockMessages.ts (textos de contracts/ui-material-stock.md §2 e §4) com teste em frontend/src/materialStock/ui/materialStockMessages.test.ts, e frontend/src/materialStock/ui/materialStockRoute.ts (`materialStockHref(id)`)
- [X] T024 [US1] Implementar frontend/src/materialStock/ui/MaterialMovementsTable.tsx (para passar T016) e frontend/src/materialStock/ui/MaterialBalanceSummary.tsx (saldo, carregando, falha com nova tentativa; coberto pelos cenários de saldo de T017)
- [X] T025 [US1] Implementar frontend/src/materialStock/ui/MaterialStockScreen.tsx (material por `loadMaterial` de frontend/src/materials/application/materialThunks.ts, saldo e histórico em paralelo, research R2) para passar T017
- [X] T026 [US1] Criar a rota frontend/src/app/(painel)/materiais/[materialId]/estoque/page.tsx (Suspense + `MaterialStockScreen`, padrão de frontend/src/app/(painel)/materiais/[materialId]/page.tsx) e acrescentar o link "Estoque" em frontend/src/materials/ui/MaterialDetailScreen.tsx para passar T018

**Checkpoint**: US1 funcional e testável sozinha

---

## Phase 4: User Story 2 - Registrar entrada, saída ou ajuste na unidade escolhida (Priority: P1)

**Goal**: diálogo "Registrar movimento" com unidade, quantidade decimal exata, motivos manuais,
observação, custo unitário opcional e chave de idempotência por intenção.

**Independent Test**: entrada de 150 cm num material em metros; conferir corpo, `Idempotency-Key`,
novo saldo e nova linha (spec US2).

### Tests for User Story 2 ⚠️

- [X] T027 [P] [US2] Escrever testes de frontend/src/materialStock/domain/materialMovementDraft.test.ts: quantidade por tipo via `parseMaterialQuantityInput` (positiva em entrada/saída; com sinal e não nula no ajuste; "1.234,5" → "1234.5"; "0,000001"; recusa "0", "1,1234567", "abc", vazio, "1.234", negativo em entrada), unidade obrigatória e dentro de `unitOptions` (base + habilitadas, `conversionRows`), motivo obrigatório entre os sete manuais, observação obrigatória com `other` e ≤ 500, custo só em entrada/ajuste positivo, com permissão e preenchido (`parseUnitCostInput`), `signedQuantity`, `projectedBalance` só na unidade-base (`null` em outra unidade, negativo permitido) (data-model.md `MaterialMovementRequest.quantity`, `MaterialMovementRequest.unitCode`, `MaterialMovementRequest.note`, `MaterialMovementRequest.unitCost`, `MaterialMovementDraft`)
- [X] T028 [P] [US2] Escrever testes de frontend/src/materialStock/domain/materialIntent.test.ts: `nextMaterialIntent` reutiliza a chave com pedido igual e gera nova se mudar qualquer campo, inclusive `unitCode` (research R3)
- [X] T029 [P] [US2] Acrescentar a frontend/src/materialStock/infrastructure/httpMaterialStockGateway.test.ts os testes de `record`: cabeçalho `Idempotency-Key`; corpo exato `{movement_type, quantity, unit_code, reason}` com `note`/`unit_cost` só quando não nulos; `201` e `200` como sucesso; `409` → `conflict`; `422` → `validation`; `401`/`403`/`404`; `429`/`5xx` → `unexpected`; rede → `network`; nunca repete a chamada
- [X] T030 [P] [US2] Acrescentar a frontend/src/materialStock/application/materialStockThunks.test.ts e materialStockSlice.test.ts: `recordMaterialMovement` envia a chave recebida uma única vez, rejeita com o erro sem repetir, e no sucesso o saldo vira `balanceAfter` na unidade-base (data-model.md `MaterialMovement.balanceAfter`)
- [X] T031 [P] [US2] Escrever testes de frontend/src/materialStock/ui/MaterialMovementDialog.test.tsx: campos e rótulos; unidades da base e habilitadas; dica e saldo previsto no ajuste na base e aviso em outra unidade; custo visível só com permissão e só em entrada/ajuste positivo, rótulo "por {símbolo}"; erros de campo (tabela de contracts/ui-material-stock.md §5) sem envio; mensagens de `conflict`, `validation`, `forbidden`, `unauthorized`, `unavailable`, `network`/`unexpected` mantendo os dados; nova tentativa com os mesmos dados reutiliza a chave e após editar gera nova; um envio por confirmação; descarte ao fechar com dados
- [X] T032 [P] [US2] Escrever testes de frontend/src/materialStock/ui/MaterialStockScreen.record.test.tsx: "Registrar movimento" só com `inventory.stock.adjust`, material ativo e saldo pronto; material inativo mostra o aviso e não a ação; sucesso anuncia "Movimento registrado.", saldo de `balance_after`, histórico na página 1 e foco no botão; resultado incerto recarrega saldo e histórico; `validation` reconsulta o material; `not_found` fecha e anuncia indisponibilidade

### Implementation for User Story 2

- [X] T033 [P] [US2] Implementar frontend/src/materialStock/domain/materialMovementDraft.ts para passar T027, reutilizando `parseMaterialQuantityInput` (frontend/src/materials/domain/materialQuantity.ts), `parseUnitCostInput` e `NOTE_MAX_LENGTH` (frontend/src/inventory/domain), `conversionRows` e `addDecimalText`, conforme data-model.md `MaterialMovementDraft` (rascunho inicial: Entrada, unidade-base) e `MaterialMovementRequest.type`, `MaterialMovementRequest.unitCode`, `MaterialMovementRequest.quantity`, `MaterialMovementRequest.reason`, `MaterialMovementRequest.note`, `MaterialMovementRequest.unitCost`
- [X] T034 [P] [US2] Implementar frontend/src/materialStock/domain/materialIntent.ts para passar T028
- [X] T035 [US2] Implementar `record` em frontend/src/materialStock/infrastructure/httpMaterialStockGateway.ts para passar T029, serializando data-model.md `MaterialMovementRequest.type` → `movement_type`, `MaterialMovementRequest.quantity`, `MaterialMovementRequest.unitCode` → `unit_code`, `MaterialMovementRequest.reason`, `MaterialMovementRequest.note` (omitido se `null`) e `MaterialMovementRequest.unitCost` → `unit_cost` (omitido se `null`)
- [X] T036 [US2] Implementar `recordMaterialMovement` em frontend/src/materialStock/application/materialStockThunks.ts e o caso `fulfilled` no slice para passar T030; a chave vem de `issueIdempotencyKey` (frontend/src/inventory/application/stockThunks.ts)
- [X] T037 [US2] Implementar frontend/src/materialStock/ui/MaterialMovementDialog.tsx (componentes `Dialog`, `useUnsavedChanges`/`useConfirmDiscard` existentes; textos em materialStockMessages.ts) para passar T031
- [X] T038 [US2] Integrar o diálogo em frontend/src/materialStock/ui/MaterialStockScreen.tsx para passar T032

**Checkpoint**: US1 e US2 funcionais

---

## Phase 5: User Story 3 - Consultar a disponibilidade com as reservas da produção (Priority: P2)

**Goal**: seção "Disponibilidade" com físico, reservado, disponível (negativo como falta) e
reservas ativas.

**Independent Test**: material sem reservas e com disponibilidade negativa simulada (spec US3).

### Tests for User Story 3 ⚠️

- [X] T039 [P] [US3] Acrescentar a frontend/src/materialStock/infrastructure/httpMaterialStockGateway.test.ts os testes de `getAvailability`: URL do contrato de estoque; mapeamento (data-model.md `MaterialAvailability.onHand`, `MaterialAvailability.reserved`, `MaterialAvailability.available`, `MaterialAvailability.truncated`, `MaterialReservation.quantity`, `MaterialReservation.consumedQuantity`, `MaterialReservation.originKind`); negativo e casas livres aceitos; `401`/`403`/`404`/`422`; `503` → `unavailable`; fora do formato → `unexpected`
- [X] T040 [P] [US3] Acrescentar a materialStockThunks.test.ts, materialStockSlice.test.ts e materialStockSelectors.test.ts: `loadMaterialAvailability` (`loading`/`ready`/`failed`, `requestId` obsoleto e descartado ignorados)
- [X] T041 [P] [US3] Acrescentar a frontend/src/materialStock/domain/materialStockFormat.test.ts: `reservationRemaining` (exato por `addDecimalText`), `reservationOriginLabel` ("Ordem de produção"; outro → "Outra origem")
- [X] T042 [P] [US3] Escrever testes de frontend/src/materialStock/ui/MaterialAvailabilitySection.test.tsx: totais na unidade-base; negativo "−2,5 m" com "Falta" e sem `role="alert"`; reservas com colunas e datas no fuso; "Nenhuma reserva ativa."; truncada; carregando; falha com nova tentativa só da disponibilidade (contracts/ui-material-stock.md §3)
- [X] T043 [P] [US3] Acrescentar a frontend/src/materialStock/ui/MaterialStockScreen.record.test.tsx: após registro com sucesso e após resultado incerto, a disponibilidade é reconsultada

### Implementation for User Story 3

- [X] T044 [US3] Implementar `getAvailability` em frontend/src/materialStock/infrastructure/httpMaterialStockGateway.ts (cliente tipado `inventory.ts`) para passar T039, conforme data-model.md `MaterialAvailability.materialId`, `MaterialAvailability.baseUnit`, `MaterialAvailability.onHand`, `MaterialAvailability.reserved`, `MaterialAvailability.available`, `MaterialAvailability.reservations`, `MaterialAvailability.truncated`, `MaterialReservation.id`, `MaterialReservation.originKind`, `MaterialReservation.originId`, `MaterialReservation.quantity`, `MaterialReservation.consumedQuantity`, `MaterialReservation.createdAt`
- [X] T045 [US3] Implementar `loadMaterialAvailability` nos thunks, slice e selectors para passar T040
- [X] T046 [P] [US3] Implementar `reservationRemaining` e `reservationOriginLabel` em frontend/src/materialStock/domain/materialStockFormat.ts para passar T041
- [X] T047 [US3] Implementar frontend/src/materialStock/ui/MaterialAvailabilitySection.tsx e integrá-la em MaterialStockScreen.tsx (carga junto com saldo e histórico; recarga após registro) para passar T042 e T043

**Checkpoint**: US1, US2 e US3 funcionais

---

## Phase 6: User Story 4 - Acesso, troca de loja e sessão (Priority: P1)

**Goal**: permissões, isolamento entre lojas, sessão e 320 px.

**Independent Test**: perfis sem leitura/escrita, troca de loja com consultas lentas, sessão
encerrada (spec US4).

### Tests for User Story 4 ⚠️

- [X] T048 [P] [US4] Escrever testes de frontend/src/materialStock/ui/MaterialStockScreen.readonly.test.tsx: auditor (leitura sem `inventory.stock.adjust`) vê saldo, histórico e disponibilidade sem "Registrar movimento" e sem custo; `production_manager` (fixture com `materials.read` e `inventory.stock.read`, sem `inventory.stock.adjust` — premissa de decisoes-autonomas.md D1) idem; sem `inventory.stock.read` → acesso negado e nenhuma chamada ao gateway; sem `materials.read` → acesso negado e nenhuma consulta (research R10)
- [X] T049 [P] [US4] Escrever testes de frontend/src/materialStock/ui/MaterialStockScreen.tenantSwitch.test.tsx com `twoStores`: consultas atrasadas e troca de loja → volta a `/materiais`, nenhuma resposta atrasada aplicada, nenhum dado da loja anterior; troca para loja sem `inventory.stock.read` também volta (research R7); diálogo aberto impede a troca
- [X] T050 [P] [US4] Escrever testes de frontend/src/materialStock/ui/MaterialStockScreen.session.test.tsx: `sessionEnded` limpa o slice; `401` na consulta com renovação recusada volta ao login; o registro não é repetido após `401`
- [X] T051 [P] [US4] Escrever frontend/src/materialStock/ui/rolePermissions.test.tsx com os perfis `owner`, `inventory_manager`, `auditor`, `production_manager`, `materials_manager` e `procurement_manager`: quem vê a ação "Estoque", a página e "Registrar movimento", conforme ADR-003/ADR-007

### Implementation for User Story 4

- [X] T052 [US4] Implementar em frontend/src/materialStock/ui/MaterialStockScreen.tsx o componente externo com a verificação de permissões (`AccessDenied`) e o hook local de saída após a troca de loja (`selectMaterialListRequired`/`materialListApplied` de frontend/src/materials/state), no padrão de MaterialDetailScreen.tsx, para passar T048–T051
- [X] T053 [US4] Conferir que a navegação mantém "Materiais" ativa em `/materiais/{id}/estoque` (teste em frontend/src/identity/domain/navigation.test.ts; ajustar só se falhar)

**Checkpoint**: todas as histórias funcionais

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T054 [P] Rodar `npm run format` e conferir 320 px nos componentes novos (classes sem largura fixa; tabelas empilhadas com `data-label`)
- [X] T055 [P] Verificar `grep -rnE "console|Number\(|parseFloat|parseInt|toFixed|Intl\.NumberFormat" frontend/src/materialStock` vazio
- [X] T056 Rodar os gates em `frontend/`: `npm ci` (ou `npm ci --dry-run` se `node_modules` estiver em uso), `npm run lint`, `npm run format:check`, `npm test`, `npm run api:generate`, `git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts`, `git diff --exit-code -- src/api/generated`, `npm run build` (rota `/materiais/[materialId]/estoque` listada)
- [X] T057 Atualizar docs/frontend_admin_plano.md: ponto 6 de "Pontos a resolver" resolvido também para materiais (decisão do clarify); nova seção "Evidências da etapa 9" com o resumo da entrega, gates (contagem real de arquivos e testes), decisões em decisoes-autonomas.md e a indicação de que o roteiro de quickstart.md com o backend local fica pendente; NÃO marcar a etapa 9 como concluída (aguarda aceite do lojista)

---

## Dependencies & Execution Order

- Setup (T001) → Foundational (T002–T011) → US1 (T012–T026) → US2 (T027–T038) → US3 (T039–T047) →
  US4 (T048–T053) → Polish (T054–T057).
- US2 e US3 dependem da página de US1 (T025). US3 é independente de US2, exceto T043 (recarga após
  registro), que depende de T038. US4 depende da página (T025) e cobre as três histórias.
- Dentro de cada história: testes (falhando) → domínio → gateway → thunks/slice → UI → integração.

## Parallel Example: User Story 1

```text
T012 materialStockFormat.test.ts   T013 httpMaterialStockGateway.test.ts
T014 materialStockThunks.test.ts   T016 MaterialMovementsTable.test.tsx
T017 MaterialStockScreen.test.tsx  T018 MaterialDetailScreen.test.tsx
```

## Implementation Strategy

1. MVP = Setup + Foundational + US1 (consulta), validável sozinho.
2. US2 (registro) completa o aceite de idempotência e motivos.
3. US3 (disponibilidade) completa o aceite de disponibilidade negativa.
4. US4 endurece permissões, troca de loja e sessão; Polish roda os gates e atualiza o plano.
