---
description: "Task list for feature 005-estoque-variantes (Etapa 7 — Estoque)"
---

# Tasks: Estoque — saldo, histórico e movimentos de cada variante

**Input**: Design documents from `specs/005-estoque-variantes/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: MANDATORY (constituição, Princípios VI e VIII — TDD). Em cada história, as tarefas de
teste vêm antes da implementação e MUST falhar antes de a implementação começar (confirme a falha
executando `npm test -- <arquivo>` a partir de `frontend/`).

**Organization**: tarefas agrupadas por história do spec (US1–US5).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência pendente)
- **[Story]**: história do spec (US1–US5)
- Caminhos relativos à raiz do repositório; comandos `npm` executados a partir de `frontend/`

---

## Phase 1: Setup

**Purpose**: confirmar a base antes de escrever código.

- [X] T001 Confirmar a base: em `frontend/`, rodar `npm ci` e `npm test` e registrar a contagem de testes de partida; conferir que `frontend/src/api/generated/inventory.ts` já contém `/api/v1/admin/inventory/variants/{variant_id}/stock` (GET) e `/movements` (GET e POST com `Idempotency-Key`) — nenhum contrato ou tipo gerado é alterado nesta etapa (plan.md → Technical Context)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: domínio de estoque, analisador decimal compartilhado, porta, gateway HTTP, thunks,
slice `stock` e registro no store, usados por US1–US4.

**⚠️ CRITICAL**: nenhuma história de UI começa antes desta fase.

### Domínio (TDD)

- [X] T002 [P] Escrever testes que falham para `parseDecimalInput` em `frontend/src/shared/domain/decimalInput.test.ts`, com tabela por opções (research.md R3): `{ maxFractionDigits: 2, dotThreeDigits: 'thousands' }` reproduz todos os casos de `frontend/src/pricing/domain/money.test.ts`; `{ maxFractionDigits: 6, dotThreeDigits: 'ambiguous' }`: `"12,345678"→"12.345678"`, `"1.234,5"→"1234.5"`, `"0,000001"→"0.000001"`, `"12.5"→"12.5"`, `"12.3456"→"12.3456"`, `"R$ 3,10"→"3.10"`, `"0"→"0"`; erros `ambiguous_dot` (`"1.234"`, `"0.125"`), `too_many_decimals` (`"1,1234567"`), `negative` (`"-1"`), `invalid` (`"abc"`, `"1,2,3"`), `too_large` (13 dígitos inteiros), `required` (`""`)
- [X] T003 Implementar `frontend/src/shared/domain/decimalInput.ts` só com manipulação de texto (sem `Number`, `parseFloat`, `toFixed` ou `Intl.NumberFormat`) até T002 passar; depois fazer `parsePriceInput` de `frontend/src/pricing/domain/money.ts` delegar a ele com `{ maxFractionDigits: 2, dotThreeDigits: 'thousands' }`, mantendo `PriceParseResult` e os erros de `PriceInputError`; `money.test.ts` deve continuar passando sem alteração (plan.md → Complexity Tracking; decisoes-autonomas.md D5)
- [X] T004 [P] Criar `frontend/src/inventory/domain/stock.ts` com os tipos de data-model.md: `MovementType`, `ManualReason`, `MANUAL_REASONS` (ordem da tabela de motivos), `RecordedReason`, `StockBalance.variantId`/`StockBalance.quantity`, `StockMovement.id`/`.variantId`/`.type`/`.delta`/`.reason`/`.note`/`.balanceAfter`/`.occurredAt`, `UnitCost`, `MovementRequest.type`/`.quantity`/`.reason`/`.note`/`.unitCost`, e `isManualReason`
- [X] T005 [P] Escrever testes que falham para `parseUnitCostInput` e `isUnitCost` em `frontend/src/inventory/domain/unitCost.test.ts` (data-model.md → `UnitCost`, padrão `^\d+(\.\d{1,6})?$`; research.md R3; spec US3 cenários 12–13, SC-010)
- [X] T006 Implementar `frontend/src/inventory/domain/unitCost.ts` sobre `parseDecimalInput` (6 casas, `'ambiguous'`) até T005 passar
- [X] T007 [P] Escrever testes que falham para `validateMovementDraft`, `signedDelta`, `projectedBalance` e `acceptsUnitCost` em `frontend/src/inventory/domain/movementDraft.test.ts`, cobrindo a tabela de erros de data-model.md → Validação: `MovementDraft.type` (regras de quantidade e de custo por tipo), `MovementDraft.quantityText` (`required`, `invalid` para `"1,5"`/`"abc"`/`"1.000"`, `zero`, `negative_not_allowed` em entrada/saída com `"-1"` e `"−1"`, `too_large` com 10 dígitos; ajuste aceita `"+5"`, `"-2"`, `"−2"`, `" 3 "`), `MovementDraft.reason` (`required`), `MovementDraft.note` (`required_for_other` com vazio/espaços; `too_long` com 501 caracteres; vazio → `MovementRequest.note = null`; `trim`), `MovementDraft.unitCostText` (só em entrada ou ajuste positivo e com `canSendUnitCost`; caso contrário ignorado e `MovementRequest.unitCost = null`; erros do T005 mapeados ao campo `unitCost`); `projectedBalance(10, saída 3) = 7`, `(10, ajuste -12) = -2`
- [X] T008 Implementar `frontend/src/inventory/domain/movementDraft.ts` com o tipo `MovementDraft` (data-model.md → `MovementDraft.type`, `MovementDraft.quantityText`, `MovementDraft.reason`, `MovementDraft.note`, `MovementDraft.unitCostText`) e a saída `MovementRequest` (data-model.md → `MovementRequest.quantity` inteiro ≠ 0 até 9 dígitos, `MovementRequest.note` ≤ 500 ou `null`, `MovementRequest.unitCost` ou `null`) até T007 passar (sem React, Redux ou HTTP)
- [X] T009 [P] Escrever testes que falham para `nextIntent` e `sameRequest` em `frontend/src/inventory/domain/idempotency.test.ts` (data-model.md → `MovementIntent.key`, `MovementIntent.request`; research.md R2): sem intenção anterior → chave nova; pedido igual → mesma chave e mesma instância; qualquer campo diferente (tipo, quantidade, motivo, observação, custo) → chave nova; `newKey` chamado só quando necessário
- [X] T010 Implementar `frontend/src/inventory/domain/idempotency.ts` (data-model.md → `MovementIntent.key`, `MovementIntent.request`) até T009 passar
- [X] T011 [P] Escrever testes que falham para `formatQuantity` ("12 un.", "0 un.", "1.234 un."), `formatDelta` ("+10", "−3" com U+2212), `movementTypeLabel`, `reasonLabel` (tabela de data-model.md → `ManualReason`/`RecordedReason`, desconhecido → "Outro motivo") e `formatOccurredAt` (`"2026-12-18T17:05:00Z"` → "18/12/2026, 14:05" em `America/Sao_Paulo`, `STORE_TIME_ZONE`) em `frontend/src/inventory/domain/stockFormat.test.ts` (research.md R6)
- [X] T012 Implementar `frontend/src/inventory/domain/stockFormat.ts` até T011 passar

### Aplicação e infraestrutura

- [X] T013 Criar `frontend/src/inventory/application/ports.ts` com `StockGateway` (`getBalance`, `listMovements`, `record`, nunca lançam; contracts/stock-gateway.md) e `InventoryDeps` (`stockGateway`, `requestScope`, `newIdempotencyKey: () => string`), reutilizando `Result` e `PageRequest` de `frontend/src/catalog/application/ports.ts`
- [X] T014 [P] Criar o fake `frontend/src/inventory/application/testing/fakeStockGateway.ts` no padrão de `frontend/src/pricing/application/testing/fakePriceGateway.ts` (padrões: `getBalance` → `{ quantity: 0 }`, `listMovements` → `[]`, `record` → movimento coerente com o pedido; registro das chamadas, inclusive da chave)
- [X] T015 [P] Escrever testes que falham para o gateway em `frontend/src/inventory/infrastructure/httpStockGateway.test.ts`, cobrindo cada linha de contracts/stock-gateway.md: URLs, métodos, `limit`/`offset`; cabeçalho `Idempotency-Key`; corpo exato do `POST` com e sem `note`/`unit_cost` (`unit_cost` texto); `201` e `200` válidos; respostas fora do formato (data-model.md → `StockMovement.delta` ≠ 0 e inteiro, `StockMovement.balanceAfter` ≥ 0, `StockMovement.type` no enum, `StockMovement.occurredAt` válido, `StockMovement.variantId` igual ao pedido, `StockBalance.quantity` inteiro ≥ 0) → `unexpected`; motivo desconhecido preservado; `401/403/404/409/422/503`; `429` → `unexpected`; `TypeError` → `network`; `401` do `POST` com uma única requisição
- [X] T016 Implementar `frontend/src/inventory/infrastructure/httpStockGateway.ts` com `createAuthorizedClient<InventoryPaths>` e os auxiliares de `frontend/src/catalog/infrastructure/catalogHttp.ts` até T015 passar; nada é registrado em log
- [X] T017 [P] Escrever testes que falham para os thunks em `frontend/src/inventory/application/stockThunks.test.ts`: `loadVariantStock({ variantId })`, `loadStockMovements({ variantId, page })` (`offset = (page-1)*25`, `limit = 25`), `recordStockMovement({ variantId, request, idempotencyKey })` chama `record` uma única vez mesmo com `network`/`unexpected`/`unauthorized`; usa `requestScope.signal()` nas consultas; descarte (`meta.discarded`) quando `tenantContextVersion` muda; `403` dispara `handleForbidden` (via `settle`); `issueIdempotencyKey()` é um thunk síncrono que devolve `extra.newIdempotencyKey()` ao ser despachado
- [X] T018 Implementar `frontend/src/inventory/application/stockThunks.ts` (`catalogThunkCreator<InventoryDeps>()`, `settle`, `DISCARDED`) e `issueIdempotencyKey` (thunk síncrono tipado sobre `InventoryDeps`) até T017 passar

### Estado e store

- [X] T019 [P] Escrever testes que falham para `frontend/src/inventory/state/stockSlice.test.ts` e `frontend/src/inventory/state/stockSelectors.test.ts`, cobrindo cada transição de data-model.md → Estado (`StockState.balances`, `StockState.movements`, `StockEntry.status`, `StockEntry.quantity`, `StockEntry.error`, `StockEntry.requestId`, `MovementsState.variantId`, `MovementsState.page`, `MovementsState.status`, `MovementsState.items`, `MovementsState.hasNext`, `MovementsState.error`, `MovementsState.requestId`): `requestId` obsoleto e rejeitado descartado ignorados; `loadVariantPage.pending` limpa só `balances`; `tenantContextReset`/`sessionEnded` limpam tudo; `recordStockMovement.fulfilled` grava `balanceAfter`; `hasNext` com 25 itens; selectors `selectCanReadStock`, `selectCanAdjustStock`, `selectCanSendUnitCost` (exige `inventory.costs.read` e `inventory.stock.adjust`), `selectStockEntry`, `selectStockMovements`
- [X] T020 Implementar `frontend/src/inventory/state/stockSlice.ts` e `frontend/src/inventory/state/stockSelectors.ts` com os campos de data-model.md → `StockEntry.status`/`.quantity`/`.error`/`.requestId` e `MovementsState.variantId`/`.page`/`.status`/`.items`/`.hasNext`/`.error`/`.requestId` até T019 passar
- [X] T021 Registrar `stockSlice` em `combineSlices` e `InventoryDeps` em `StoreDeps` em `frontend/src/store/store.ts` (`stockGateway` HTTP e `newIdempotencyKey: () => crypto.randomUUID()` por padrão); atualizar `frontend/src/store/store.test.tsx` (chave `stock`), `frontend/src/identity/application/testing/recordingStore.ts` e `frontend/src/catalog/ui/testing/renderProducts.tsx`/`twoStores.tsx` para aceitar `stockGateway` falso e `newIdempotencyKey` determinístico, sem remover verificações

**Checkpoint**: domínio, gateway, thunks e slice testados; UI pode começar.

---

## Phase 3: User Story 1 — Consultar o saldo das variantes (P1) 🎯 MVP

**Goal**: coluna "Estoque" com o saldo de cada variante para quem tem `inventory.stock.read`.

**Independent Test**: página do produto com variantes com e sem movimentos mostra "N un."; sem a
permissão, sem coluna e sem consultas.

### Tests (escrever primeiro)

- [X] T022 [P] [US1] Testes que falham em `frontend/src/inventory/ui/stockMessages.test.ts` para os textos da seção 1 de contracts/ui-stock.md ("Carregando estoque…", "Estoque indisponível.")
- [X] T023 [P] [US1] Testes que falham em `frontend/src/inventory/ui/VariantStockCell.test.tsx`: cada situação da tabela da seção 1 de contracts/ui-stock.md, `aria-busy`, "Tentar de novo" com `aria-label`, link "Estoque" com `href` e `aria-label="Estoque de {SKU}"`
- [X] T024 [P] [US1] Teste que falha em `frontend/src/catalog/ui/VariantTable.test.tsx`: com `renderStock`, cabeçalho "Estoque" entre "Preço" e "Estado"; sem `renderStock`, colunas atuais inalteradas
- [X] T025 [US1] Testes que falham em `frontend/src/catalog/ui/ProductDetailScreen.stock.test.tsx`: com `inventory.stock.read`, uma consulta de saldo por variante após a lista carregar e "12 un."/"0 un." nas linhas; falha isolada numa linha com nova tentativa; sem a permissão, nenhuma coluna e nenhuma chamada a `getBalance`; trocar de página de variantes descarta saldos anteriores (spec US1 cenários 1–5, FR-001–FR-003, FR-018)

### Implementation

- [X] T026 [P] [US1] Criar `frontend/src/inventory/ui/stockMessages.ts` (textos da seção 1) e `frontend/src/inventory/ui/stockRoute.ts` (`variantStockHref(productId, variantId)`) até T022 passar
- [X] T027 [US1] Implementar `frontend/src/inventory/ui/VariantStockCell.tsx` até T023 passar
- [X] T028 [US1] Adicionar `renderStock?(variant)` em `frontend/src/catalog/ui/VariantTable.tsx` até T024 passar
- [X] T029 [US1] Em `frontend/src/catalog/ui/ProductVariantsSection.tsx`, com `selectCanReadStock`, despachar `loadVariantStock` por variante da página pronta e passar `renderStock` com `VariantStockCell` até T025 passar

**Checkpoint**: saldo visível na página do produto.

---

## Phase 4: User Story 2 — Histórico de movimentos (P1)

**Goal**: página de estoque da variante com saldo e histórico paginado.

**Independent Test**: abrir `/produtos/{id}/variantes/{vid}/estoque` pelo link e pelo endereço;
ver movimentos manuais e da produção, paginar, ver "Esta variante não está disponível." para ids
inválidos.

### Tests (escrever primeiro)

- [X] T030 [P] [US2] Testes que falham em `frontend/src/catalog/application/variantThunks.test.ts` e `frontend/src/catalog/state/variantsSlice.test.ts` para `locateVariant({ productId, variantId })` (research.md R4; data-model.md → `variantsSlice.located.status`, `variantsSlice.located.variant`, `variantsSlice.located.error`): achada na 1ª e na 2ª página (`limit` 100); página incompleta sem a variante → `not_found`; para no deslocamento 10.000; descartada na troca de loja; `located` limpo em `tenantContextReset`/`sessionEnded`
- [X] T031 [P] [US2] Testes que falham em `frontend/src/inventory/ui/StockMovementsTable.test.tsx` (seção 3 de contracts/ui-stock.md): colunas e `data-label`, sinais, rótulos de motivo inclusive produção e desconhecido, "—" sem observação, carregando, vazio na página 1 e em página > 1, falha com nova tentativa, navegação "Mais recentes"/"Mais antigos" e `hasNext`
- [X] T032 [US2] Testes que falham em `frontend/src/inventory/ui/VariantStockScreen.test.tsx` (seção 2 de contracts/ui-stock.md; spec US2 cenários 1–8): cabeçalho com SKU, produto, opções e estado; saldo; histórico página 1; "Mais antigos" pede `offset=25`; ids inválidos, produto `404` e variante não localizada → "Esta variante não está disponível."; "Voltar ao produto"; sem `inventory.stock.read` ou sem `catalog.products.read` → acesso negado; nenhuma consulta de estoque antes de localizar a variante

### Implementation

- [X] T033 [US2] Implementar `locateVariant` em `frontend/src/catalog/application/variantThunks.ts`, `located` (data-model.md → `variantsSlice.located.status` `idle`/`loading`/`found`/`failed`, `variantsSlice.located.variant`, `variantsSlice.located.error`) em `frontend/src/catalog/state/variantsSlice.ts` e `selectLocatedVariant` em `frontend/src/catalog/state/variantSelectors.ts` até T030 passar
- [X] T034 [US2] Implementar `frontend/src/inventory/ui/StockMovementsTable.tsx` (e `frontend/src/inventory/ui/stockStyles.ts` só para combinações reutilizadas) até T031 passar
- [X] T035 [US2] Implementar `frontend/src/inventory/ui/VariantStockScreen.tsx` (carrega produto com `loadProduct`, localiza a variante, depois `loadVariantStock` e `loadStockMovements`; página do histórico em estado local) até T032 passar
- [X] T036 [US2] Criar a rota `frontend/src/app/(painel)/produtos/[produtoId]/variantes/[varianteId]/estoque/page.tsx` (Suspense + `VariantStockScreen`, no padrão de `frontend/src/app/(painel)/produtos/[produtoId]/page.tsx`), consultando antes `node_modules/next/dist/docs/` sobre rotas dinâmicas aninhadas

**Checkpoint**: saldo e histórico consultáveis por variante.

---

## Phase 5: User Story 3 — Registrar entrada, saída ou ajuste (P1)

**Goal**: diálogo "Registrar movimento" com chave de idempotência por intenção; saldo e histórico
atualizados após a confirmação.

**Independent Test**: entrada de 10 com "Estoque inicial", saída recusada por conflito, ajuste de
−2; nova tentativa após resultado incerto reutiliza a chave.

### Tests (escrever primeiro)

- [X] T037 [P] [US3] Testes que falham em `frontend/src/inventory/ui/stockMessages.test.ts` para os erros de campo e as mensagens gerais da seção 4 de contracts/ui-stock.md (`movementFieldMessage`, `movementSaveMessage` com `uncertain` para `network`/`unexpected`)
- [X] T038 [US3] Testes que falham em `frontend/src/inventory/ui/MovementFormDialog.test.tsx` (seção 4; spec US3 cenários 1–15): campos e dicas por tipo; saldo previsto e aviso de negativo no ajuste; select só com motivos manuais; observação obrigatória em "Outro" e contador; custo só com permissão e em entrada/ajuste positivo, enviado como texto exato e omitido quando vazio; erros de campo bloqueiam o envio; corpo do pedido por tipo; um envio por confirmação; `conflict`/`validation`/`forbidden`/`unavailable` mantêm os dados; resultado incerto reutiliza a chave na nova tentativa com os mesmos dados e usa chave nova depois de editar um campo (SC-001); descarte de alterações
- [X] T039 [US3] Testes que falham em `frontend/src/inventory/ui/VariantStockScreen.record.test.tsx`: "Registrar movimento" só com `inventory.stock.adjust`, variante ativa e saldo pronto; sucesso → "Movimento registrado.", saldo = `balanceAfter`, histórico recarregado na página 1, foco no botão; resultado incerto recarrega saldo e histórico; `not_found` fecha, anuncia "Esta variante não está mais disponível." e relocaliza a variante (FR-013–FR-015)

### Implementation

- [X] T040 [US3] Completar `frontend/src/inventory/ui/stockMessages.ts` até T037 passar
- [X] T041 [US3] Implementar `frontend/src/inventory/ui/MovementFormDialog.tsx` com `Dialog`, `useUnsavedChanges`/`useConfirmDiscard`, `validateMovementDraft` e `nextIntent` (intenção guardada no estado local do diálogo; chave nova obtida com `dispatch(issueIdempotencyKey())`, passada a `nextIntent` como `newKey`) até T038 passar
- [X] T042 [US3] Integrar o diálogo em `frontend/src/inventory/ui/VariantStockScreen.tsx` até T039 passar

**Checkpoint**: jornada "registrar estoque → conferir saldo e histórico" completa.

---

## Phase 6: User Story 4 — Perfis, sessão e troca de loja (P2)

**Goal**: somente leitura sem ações; nada da loja anterior após a troca; sessão expirada volta ao
login.

### Tests (escrever primeiro)

- [X] T043 [P] [US4] Testes que falham em `frontend/src/inventory/ui/VariantStockScreen.readonly.test.tsx`: auditor (`inventory.stock.read` sem `adjust`) vê saldo e histórico sem "Registrar movimento"; `forbidden` no registro mantém os dados com "Você não tem permissão para esta ação."; variante arquivada sem a ação (spec US4 cenários 1–2, Edge Cases)
- [X] T044 [P] [US4] Testes que falham em `frontend/src/inventory/ui/VariantStockScreen.tenantSwitch.test.tsx` e `frontend/src/catalog/ui/ProductDetailScreen.stock.test.tsx` (com `twoStores`): consultas de saldo e de histórico atrasadas descartadas na troca; a página de estoque volta à lista de produtos da nova loja; nenhum SKU, saldo ou movimento da loja anterior (spec US4 cenário 3, SC-006)
- [X] T045 [P] [US4] Testes que falham em `frontend/src/inventory/ui/VariantStockScreen.session.test.tsx`: `401` com renovação recusada volta ao login, sem repetir o `POST` (spec US4 cenário 4, FR-019)

### Implementation

- [X] T046 [US4] Ajustar `frontend/src/inventory/ui/VariantStockScreen.tsx` (saída para a lista após a troca de loja, como `ProductDetailScreen`) e o que mais os testes T043–T045 exigirem; registrar em `decisoes-autonomas.md` se algum teste passar sem mudança de código

**Checkpoint**: segurança de perfil e de tenant comprovada.

---

## Phase 7: User Story 5 — Documentação do plano (P3)

- [X] T047 [US5] Conferir em `docs/frontend_admin_plano.md` que a linha "6. Preços" está "(concluída)" e que "Evidências da etapa 6" traz o aceite de 18/12/2026 (já aplicado nesta branch; spec US5, FR-023); rodar `npx prettier --check ../docs/frontend_admin_plano.md` a partir de `frontend/`
- [X] T048 [US5] Atualizar em `docs/frontend_admin_plano.md` os pontos 3 (etapa 7 acessa o estoque pela página do produto; localização de variantes sem leitura de catálogo pendente com o backend antes da etapa 15) e 6 (custo unitário incluído na etapa 7, só com `inventory.costs.read`) de "Pontos a resolver" (FR-024)

---

## Phase 8: Polish & Cross-Cutting

- [X] T049 [P] Conferir 320 px e acessibilidade com os testes de UI (papéis, rótulos, `aria-invalid`, `aria-busy`) e ajustar classes com os tokens existentes (ADR-024); `npm run format` para a ordem do Tailwind
- [X] T050 [P] Conferir que nenhum módulo de `frontend/src/inventory/` e `frontend/src/shared/domain/decimalInput.ts` usa `console`, e que o custo unitário não passa por `Number`, `parseFloat`, `parseInt`, `toFixed` ou `Intl.NumberFormat` (`grep`)
- [X] T051 Rodar os gates de quickstart.md a partir de `frontend/` (`npm ci`, `lint`, `format:check`, `npm test`, `api:generate`, `git ls-files --error-unmatch` dos três tipos gerados, `git diff --exit-code -- src/api/generated`, `build`) e corrigir o que falhar
- [X] T052 Executar o roteiro manual de quickstart.md contra o backend local quando houver backend e credenciais disponíveis; sem eles, registrar o bloqueio em `decisoes-autonomas.md` e manter as linhas como pendentes
- [X] T053 Registrar "Evidências da etapa 7" em `docs/frontend_admin_plano.md` (spec, gates com contagem de testes, resultado do roteiro ou bloqueio, decisões D1–D5), sem marcar a etapa 7 como concluída antes do aceite do lojista

---

## Dependencies & Execution Order

- Setup (T001) → Foundational (T002–T021) → US1 (T022–T029) → US2 (T030–T036) → US3 (T037–T042)
  → US4 (T043–T046) → Polish (T049–T053). US5 (T047–T048) é só documentação e pode rodar a
  qualquer momento.
- US2 depende de US1 só pelo link "Estoque" (`stockRoute.ts`, T026); US3 depende da página de US2;
  US4 testa as telas de US1–US3.
- Dentro de cada fase, os testes [P] vêm antes das implementações correspondentes.

## Parallel Example

```text
# Foundational, depois de T004:
T005 (unitCost.test), T007 (movementDraft.test), T009 (idempotency.test), T011 (stockFormat.test)
# Depois de T013:
T014 (fake), T015 (gateway.test), T017 (thunks.test), T019 (slice.test)
# US1:
T022, T023, T024 em paralelo; depois T025
```

## Implementation Strategy

1. MVP: Setup + Foundational + US1 (saldo na tabela).
2. Incremento: US2 (página e histórico) → US3 (registro com idempotência) — fecha o aceite da
   etapa.
3. US4 (segurança de perfil e tenant) antes de declarar pronto; US5 e Polish por último.
