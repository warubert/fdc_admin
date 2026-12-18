---
description: "Task list for feature 004-precos-variantes (Etapa 6 — Preços)"
---

# Tasks: Preços — consultar e definir o preço em BRL de cada variante

**Input**: Design documents from `specs/004-precos-variantes/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: MANDATORY (constituição, Princípios VI e VIII — TDD). Em cada história, as tarefas de
teste vêm antes da implementação e MUST falhar antes de a implementação começar (confirme a falha
executando `npm test -- <arquivo>` a partir de `frontend/`).

**Organization**: tarefas agrupadas por história do spec (US1–US4).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência pendente)
- **[Story]**: história do spec (US1, US2, US3, US4)
- Caminhos relativos à raiz do repositório; comandos `npm` executados a partir de `frontend/`

---

## Phase 1: Setup

**Purpose**: confirmar a base antes de escrever código.

- [X] T001 Confirmar a base: em `frontend/`, rodar `npm ci` e `npm test` e registrar a contagem de testes de partida; conferir que `frontend/src/api/generated/catalog.ts` já contém `/api/v1/admin/catalog/variants/{variant_id}/price` (GET e PUT) — nenhum contrato ou tipo gerado é alterado nesta etapa (plan.md → Technical Context)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: domínio de dinheiro, porta, gateway HTTP, thunks e slice `prices`, usados por todas
as histórias do painel (US1–US3).

**⚠️ CRITICAL**: nenhuma história de UI começa antes desta fase.

### Domínio (TDD)

- [X] T002 [P] Escrever testes que falham para `parsePriceInput` em `frontend/src/pricing/domain/money.test.ts`, cobrindo cada regra de research.md R3 e os casos do spec (US2 cenários 1–3, Edge Cases): `"129,90"→"129.90"`, `"129"→"129"`, `"129,9"→"129.9"`, `"129.90"→"129.90"`, `"0,5"→"0.5"`, `"1.234,56"→"1234.56"`, `"1.234"→"1234"`, `"1.234.567"→"1234567"`, `" R$ 10,00 "→"10.00"`, `"r$5"→"5"`, `"007,10"→"7.10"`, `"999999999999,99"` intacto; erros `required` (`""`, `"  "`, `"R$"`), `negative` (`"-5"`), `too_many_decimals` (`"10,999"`, `"1.5555"`), `invalid` (`"abc"`, `"1,2,3"`, `"12,"`, `"1.23,45"`, `"12.34.5"`, `","`), `too_large` (`"1234567890123"`) — valores conforme data-model.md → `Amount` e `PriceInputError`
- [X] T003 Escrever testes que falham para `isAmount`, `isZeroAmount`, `formatBrl` e `toPriceInputValue` em `frontend/src/pricing/domain/money.test.ts` (mesmo arquivo, `describe` separado; executar após T002 se editado na mesma sessão): `formatBrl("129.90")="R$ 129,90"`, `"1234567.5"→"R$ 1.234.567,50"`, `"0"→"R$ 0,00"`, `"0.05"→"R$ 0,05"`, `"999999999999.99"→"R$ 999.999.999.999,99"`; `toPriceInputValue("129.90")="129,90"`, `"1234.5"→"1234,5"`, `"7"→"7"`; `isZeroAmount` verdadeiro para `"0"`, `"0.0"`, `"0.00"` e falso para `"0.01"`; `isAmount` recusa números JSON, `"1.234"` com três casas, `"-1"` e `""` (research.md R10, data-model.md → funções puras)
- [X] T004 Implementar `frontend/src/pricing/domain/price.ts` (`Amount`, `VariantPrice` com `variantId`/`amount`/`currency: 'BRL'`, `PriceInputError`) conforme data-model.md → `VariantPrice.variantId`, `VariantPrice.amount`, `VariantPrice.currency` e `PriceInputError`
- [X] T005 Implementar `frontend/src/pricing/domain/money.ts` só com manipulação de texto (sem `Number`, `parseFloat`, `toFixed`, `Intl.NumberFormat` ou aritmética) até T002–T003 passarem (research.md R2, R3, R10)

### Aplicação e infraestrutura

- [X] T006 Exportar `catalogThunkCreator` em `frontend/src/catalog/application/catalogThunk.ts` sem alterar `createCatalogThunk`, `createProductThunk` e `createVariantThunk` (research.md R1); rodar os testes de catálogo existentes para confirmar que nada mudou
- [X] T007 Criar `frontend/src/pricing/application/ports.ts` com `PriceGateway` (`get(variantId, signal?)`, `set(variantId, amount)`, nunca lançam) e `PricingDeps` (`priceGateway`, `requestScope`), reutilizando `Result` de `frontend/src/catalog/application/ports.ts` (data-model.md → Portas e dependências)
- [X] T008 [P] Criar o fake `frontend/src/pricing/application/testing/fakePriceGateway.ts` no padrão de `frontend/src/catalog/application/testing/fakeVariantGateway.ts` (mocks `get`/`set` controláveis; padrão: `get` → `{ ok: false, error: { kind: 'not_found' } }`, `set` → sucesso)
- [X] T009 [P] Escrever testes que falham para o gateway em `frontend/src/pricing/infrastructure/httpPriceGateway.test.ts`, cobrindo cada linha de contracts/price-gateway.md (URL e método; corpo exato `{"amount":"1234.5"}`; `200` válido → `VariantPrice` com `amount` texto; `200` com amount número, moeda ≠ BRL, `variant_id` diferente ou três casas → `unexpected`; `401/403/404/503`; `422` só no PUT; `429` e outros → `unexpected`; `TypeError` → `network`), no padrão de `frontend/src/catalog/infrastructure/httpVariantGateway.test.ts`
- [X] T010 Implementar `frontend/src/pricing/infrastructure/httpPriceGateway.ts` com `createAuthorizedClient<CatalogPaths>` e `attempt`/`errorFrom`/`COMMON_ERRORS`/`noContent`/`failure`/`isRecord` de `frontend/src/catalog/infrastructure/catalogHttp.ts`, validando a resposta com `isAmount` (data-model.md → `VariantPrice.amount`, `VariantPrice.currency`, `VariantPrice.variantId`) até T009 passar; nada é registrado em log
- [X] T011 [P] Escrever testes que falham para os thunks em `frontend/src/pricing/application/priceThunks.test.ts`: `loadVariantPrice` devolve `VariantPrice`; `not_found` → `null` (research.md R4); outros erros rejeitam com `CatalogError`; usa `requestScope.signal()`; resultado descartado (`meta.discarded`) quando `tenantContextVersion` muda durante a chamada; `setVariantPrice` chama `set` uma única vez mesmo com `network`/`unexpected`/`unauthorized` e rejeita com o erro; `403` dispara `handleForbidden` (via `settle`)
- [X] T012 Implementar `frontend/src/pricing/application/priceThunks.ts` (`createPricingThunk = catalogThunkCreator<PricingDeps>()`, `loadVariantPrice({ variantId })`, `setVariantPrice({ variantId, amount })`, com `settle` e `DISCARDED`) até T011 passar

### Estado

- [X] T013 [P] Escrever testes que falham para o slice e os selectors em `frontend/src/pricing/state/pricesSlice.test.ts` e `frontend/src/pricing/state/priceSelectors.test.ts`, cobrindo cada transição de data-model.md → Estado (`PriceEntry.status` `loading`/`priced`/`missing`/`failed`, `PriceEntry.requestId`): `requestId` obsoleto ignorado; rejeitado descartado ignorado; `setVariantPrice.fulfilled` grava `priced` com o valor enviado; `loadVariantPage.pending`, `tenantContextReset` e `sessionEnded` limpam `entries`; `selectPriceEntry` devolve `undefined` para variante não pedida
- [X] T014 Implementar `frontend/src/pricing/state/pricesSlice.ts` e `frontend/src/pricing/state/priceSelectors.ts` até T013 passar (valores monetários só como texto; data-model.md → `PriceEntry.amount`)
- [X] T015 Registrar `pricesSlice` em `combineSlices` e `priceGateway` (padrão `createHttpPriceGateway(http)`) em `frontend/src/store/store.ts`, com `StoreDeps = IdentityDeps & CatalogDeps & PricingDeps`; acrescentar um teste em `frontend/src/store/store.test.tsx` que confirma o estado inicial `prices.entries = {}`
- [X] T016 Fazer os auxiliares de teste injetarem o fake de preço por padrão: `frontend/src/catalog/ui/testing/renderProducts.tsx` e `frontend/src/catalog/ui/testing/twoStores.tsx` passam `priceGateway: createFakePriceGateway()` (e o expõem para os testes); rodar toda a suíte de catálogo e confirmar que continua verde

**Checkpoint**: domínio, gateway, thunks e slice prontos e testados; suíte existente verde.

---

## Phase 3: User Story 1 - Consultar o preço das variantes (Priority: P1) 🎯 MVP

**Goal**: a tabela de variantes mostra o preço vigente de cada variante ("R$ 129,90"), "Sem preço",
carregamento ou falha com nova tentativa por linha.

**Independent Test**: abrir a página de um produto com variantes com e sem preço e conferir cada
linha, sem alterar nada (spec US1).

### Tests for User Story 1 ⚠️

- [X] T017 [P] [US1] Escrever testes que falham para `frontend/src/pricing/ui/priceMessages.test.ts`: textos de célula e de erro de contracts/ui-price.md (carregando, "Sem preço", "Preço indisponível.", erros do campo e mensagens gerais), sem texto do servidor
- [X] T018 [P] [US1] Escrever testes que falham para `frontend/src/pricing/ui/VariantPriceCell.test.tsx`: para cada situação da tabela "Conteúdo da célula" de contracts/ui-price.md, texto e papéis; `aria-busy` no carregamento; botão "Tentar carregar o preço de {SKU}" na falha despacha `loadVariantPrice` só daquela variante
- [X] T019 [P] [US1] Escrever testes que falham para a coluna "Preço" em `frontend/src/catalog/ui/VariantTable.test.tsx`: cabeçalho "Preço" entre "Opções" e "Estado", `data-label="Preço"` nas células, preço de variante arquivada exibido
- [X] T020 [US1] Escrever testes de integração que falham em `frontend/src/catalog/ui/ProductDetailScreen.prices.test.tsx` (padrão de `ProductDetailScreen.variants.test.tsx`): ao carregar as variantes, `get` é chamado uma vez por variante da página; "R$ 129,90", "Sem preço" (404) e "R$ 0,00" ("0") exibidos; uma falha isolada não afeta as outras linhas nem a lista; "Tentar de novo" refaz só aquela consulta; trocar de página de variantes descarta os preços anteriores (FR-001–FR-006, FR-018, SC-005)

### Implementation for User Story 1

- [X] T021 [P] [US1] Implementar `frontend/src/pricing/ui/priceMessages.ts` até T017 passar, reaproveitando `FORBIDDEN`, `SESSION`, `UNAVAILABLE` de `frontend/src/catalog/ui/productMessages.ts`
- [X] T022 [US1] Implementar `frontend/src/pricing/ui/VariantPriceCell.tsx` (Client Component; `useAppSelector(selectPriceEntry)`, `formatBrl`) até T018 passar; combinações de classe novas e reutilizadas vão para `frontend/src/pricing/ui/priceStyles.ts` (ADR-024, tokens existentes)
- [X] T023 [US1] Alterar `frontend/src/catalog/ui/VariantTable.tsx` para receber `renderPrice(variant)` e exibir a coluna "Preço" até T019 passar, sem mudar o comportamento das colunas e ações existentes
- [X] T024 [US1] Alterar `frontend/src/catalog/ui/ProductVariantsSection.tsx` para despachar `loadVariantPrice` para cada variante quando a página do produto aberto ficar `ready` (research.md R7; só há página do produto com `catalog.products.read`, FR-002) e passar `renderPrice` com `VariantPriceCell` até T020 passar

**Checkpoint**: US1 completa e testável sozinha (somente leitura funciona).

---

## Phase 4: User Story 2 - Definir ou alterar o preço de uma variante (Priority: P1)

**Goal**: "Definir preço"/"Alterar preço" abre um diálogo que valida, normaliza e envia o valor
exato; zero exige confirmação; erros mantêm o valor.

**Independent Test**: definir o preço de uma variante sem preço, recarregar e ver o mesmo valor;
alterar e confirmar (spec US2).

### Tests for User Story 2 ⚠️

- [X] T025 [P] [US2] Escrever testes que falham para `frontend/src/pricing/ui/PriceFormDialog.test.tsx`: títulos "Definir preço"/"Alterar preço" com o SKU; campo "Preço (R$)" com `inputMode="decimal"` e valor inicial `toPriceInputValue` ("129,90"); cada erro de entrada da tabela de contracts/ui-price.md bloqueia o envio (nenhuma chamada a `set`) com `aria-invalid` e foco no campo; envio de `"1.234,5"` chama `set(variantId, "1234.5")` uma vez, mesmo com duplo clique/Enter; formulário `aria-busy` e botão desabilitado durante o envio; zero mostra "A variante ficará com preço R$ 0,00." e só "Confirmar preço zero" envia `"0"`, "Voltar" mantém o valor sem envio; salvar sem alteração em "Alterar preço" fecha sem envio; `422` → mensagem no campo com o valor mantido; `forbidden`/`unavailable`/`unauthorized` (sessão ativa) → mensagem geral com o valor mantido; `network`/`unexpected` → aviso de resultado incerto, sem reenvio, e nova consulta do preço da linha; `not_found` → chama `onUnavailable` com "Esta variante não está mais disponível."; com valor alterado, fechar pede descarte (`useConfirmDiscard`)
- [X] T026 [P] [US2] Escrever testes que falham para as ações na tabela em `frontend/src/catalog/ui/VariantTable.test.tsx`: "Definir preço de {SKU}" com situação `missing`, "Alterar preço de {SKU}" com `priced`; ausentes em variante arquivada, com situação carregando/falha e sem `canWrite` (FR-007, FR-008)
- [X] T027 [US2] Escrever testes de integração que falham em `frontend/src/catalog/ui/ProductDetailScreen.prices.test.tsx`: definir "129,90" numa variante sem preço → corpo `"129.90"`, linha "R$ 129,90" e status "Preço salvo."; alterar para "1.234,5" → linha "R$ 1.234,50"; `not_found` fecha o diálogo, anuncia a indisponibilidade e recarrega a lista; foco volta ao botão de origem (FR-012, FR-014, SC-001)

### Implementation for User Story 2

- [X] T028 [US2] Implementar `frontend/src/pricing/ui/PriceFormDialog.tsx` no padrão de `frontend/src/catalog/ui/VariantFormDialog.tsx` (`Dialog`, `useUnsavedChanges`, `useConfirmDiscard`, `submittingRef`, estilos de `frontend/src/shared/ui/styles.ts`), usando `parsePriceInput`, `isZeroAmount` e `setVariantPrice` (data-model.md → Estado local do diálogo; research.md R8) até T025 passar
- [X] T029 [US2] Alterar `frontend/src/catalog/ui/VariantTable.tsx` para receber `priceAction(variant)` (rótulo e callback, ou nada) e exibir o botão antes de "Editar"/"Arquivar" até T026 passar
- [X] T030 [US2] Alterar `frontend/src/catalog/ui/ProductVariantsSection.tsx`: `DialogState` ganha `{ kind: 'price', variant }`; `priceAction` só para variante ativa com situação `priced`/`missing` e `canWrite`; abrir `PriceFormDialog` com o valor atual; sucesso fecha e chama `onStatus('Preço salvo.')`; `onUnavailable` fecha, anuncia e recarrega a lista; até T027 passar

**Checkpoint**: US1 + US2 entregam a jornada "definir preço" do gate de entrega.

---

## Phase 5: User Story 3 - Perfil somente leitura, sessão e troca de loja (Priority: P2)

**Goal**: somente leitura vê preços sem ações; troca de loja e fim de sessão descartam preços e
respostas pendentes; `401` segue o fluxo de renovação.

**Independent Test**: conta somente leitura sem ações de preço; troca de loja com consulta lenta
sem vazamento (spec US3).

### Tests for User Story 3 ⚠️

- [X] T031 [P] [US3] Escrever testes em `frontend/src/catalog/ui/ProductDetailScreen.readonly.test.tsx` (acrescentar casos): com só `catalog.products.read`, preços exibidos e nenhum "Definir preço"/"Alterar preço" (SC-007, FR-007)
- [X] T032 [P] [US3] Escrever testes em `frontend/src/catalog/ui/ProductDetailScreen.tenantSwitch.test.tsx` (acrescentar casos, com `twoStores`): consulta de preço da Loja Alfa pendente, troca para a Beta, resposta atrasada chega → nenhum preço da Alfa na Beta; diálogo de preço com valor alterado pede descarte antes da troca (FR-017, SC-006)
- [X] T033 [P] [US3] Escrever testes em `frontend/src/catalog/ui/ProductDetailScreen.session.test.tsx` (acrescentar casos): `403` ao salvar mostra "Você não tem permissão para esta ação." com o valor mantido; `401` com renovação recusada na consulta ou na gravação leva ao login e a gravação não é repetida (FR-019, US3 cenários 2 e 4)

### Implementation for User Story 3

- [X] T034 [US3] Corrigir o que T031–T033 revelarem em `frontend/src/pricing/state/pricesSlice.ts`, `frontend/src/pricing/ui/PriceFormDialog.tsx` ou `frontend/src/catalog/ui/ProductVariantsSection.tsx` (por exemplo, sair sem mensagem quando `unauthorized` e a sessão já terminou, como em `VariantFormDialog.handleFailure`), até os testes passarem; se já passarem sem mudança, registrar isso no relatório

**Checkpoint**: requisitos de segurança e isolamento de loja cobertos.

---

## Phase 6: User Story 4 - Arquivo de exclusões do repositório (Priority: P3)

**Goal**: `.gitignore` da raiz ignora artefatos gerados sem ignorar arquivos versionados.

**Independent Test**: comandos da seção "Arquivo de exclusões" de quickstart.md.

- [X] T035 [US4] Verificar o `.gitignore` da raiz (research.md R11): depois de `npm ci`, `npm test` e `npm run build` em `frontend/`, `git status --short` não lista `node_modules/`, `.vite/`, `.vitest-cache/`, `.next/`, `*.tsbuildinfo` nem `.env`; `git ls-files -ci --exclude-standard` sai vazio; ajustar `.gitignore` só se algum desses critérios falhar (SC-009, FR-023)

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T036 [P] Conferir que nenhum módulo de `frontend/src/pricing/` usa `Number(`, `parseFloat`, `parseInt`, `toFixed` ou `Intl.NumberFormat` sobre valores monetários (`grep -rnE "Number\(|parseFloat|parseInt|toFixed|NumberFormat" frontend/src/pricing`), nem `console.` (FR-005, Princípio IV)
- [X] T037 [P] Conferir a tela estreita: `VariantTable` usa o layout empilhado existente com `data-label="Preço"` e o diálogo usa `Dialog` sem larguras fixas; ajustar classes em `frontend/src/pricing/ui/priceStyles.ts` se necessário (FR-022)
- [X] T038 Rodar `npm run format` e depois todos os gates de quickstart.md → "Gates automatizados" a partir de `frontend/` (`npm ci`, `npm run lint`, `npm run format:check`, `npm test`, `npm run api:generate`, `git ls-files --error-unmatch …`, `git diff --exit-code -- src/api/generated`, `npm run build`) e corrigir falhas
- [X] T039 Executar o roteiro manual de quickstart.md contra o backend local se ele estiver disponível (sem bootstrap em base compartilhada); caso contrário, registrar o bloqueio no relatório (executado em 18/12/2026 após o implement, com as contas A/B: 13 de 13 linhas passaram; ver "Evidências da etapa 6" no plano do Admin)
- [X] T040 Acrescentar "### Evidências da etapa 6" em `docs/frontend_admin_plano.md` (spec em `specs/004-precos-variantes/`, resultados reais dos gates de T038, resultado ou bloqueio do roteiro de T039, o `.gitignore` da raiz) sem marcar a etapa 6 como concluída na tabela "Etapas" (só após o aceite do lojista)

---

## Dependencies & Execution Order

- **Setup (T001)** → **Foundational (T002–T016)** → histórias.
- Dentro da fundação: T002/T003 → T004/T005; T006 e T007 → T011 → T012; T009 → T010; T013 →
  T014 (depende de T012 e de `loadVariantPage`); T015 depende de T010/T014; T016 depende de T008/T015.
- **US1 (T017–T024)** depende da fundação.
- **US2 (T025–T030)** depende de US1 (a ação usa a situação da linha e a coluna de preço).
- **US3 (T031–T034)** depende de US1 e US2.
- **US4 (T035)** independe das demais (pode rodar a qualquer momento após T001).
- **Polish (T036–T040)** por último; T040 depende de T038/T039.

### Parallel Opportunities

- Fundação: T002 ∥ T008 ∥ T009 (arquivos diferentes; T003 segue T002 no mesmo arquivo); depois T011 ∥ T013.
- US1: T017 ∥ T018 ∥ T019; T021 em paralelo com T022.
- US2: T025 ∥ T026.
- US3: T031 ∥ T032 ∥ T033.
- T035 em paralelo com qualquer fase.

## Parallel Example: User Story 1

```text
T017 priceMessages.test.ts   ∥   T018 VariantPriceCell.test.tsx   ∥   T019 VariantTable.test.tsx
→ T020 (integração) → T021 ∥ T022 → T023 → T024
```

## Implementation Strategy

1. **MVP**: Setup + Foundational + US1 → preços visíveis (somente leitura).
2. **Incremento 2**: US2 → definir e alterar preço (aceite da etapa: valor exato à API).
3. **Incremento 3**: US3 → segurança e isolamento verificados.
4. US4 e Polish → higiene do repositório, gates e evidências.
5. Cada incremento termina com `npm test` verde; nenhuma verificação é enfraquecida.

## Phase 8: Convergence

- [X] T041 Bloquear o campo (`readOnly`) e o botão "Cancelar" de `frontend/src/pricing/ui/PriceFormDialog.tsx` enquanto a gravação está em andamento, com teste em `PriceFormDialog.test.tsx`, per FR-015 (partial)
