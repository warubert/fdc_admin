---

description: "Task list for feature implementation"
---

# Tasks: Indicadores de vendas

**Input**: Design documents from `/specs/018-indicadores-vendas/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: obrigatórios (constituição, Princípios VI e VIII — TDD): cada tarefa de teste vem antes
da implementação que cobre e precisa falhar antes dela.

**Organization**: tarefas agrupadas por história de usuário.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência pendente)
- **[Story]**: história do spec (US1–US4)
- Caminhos relativos à raiz do repositório; código em `frontend/src/`.

---

## Phase 1: Setup

- [X] T001 Conferir o ambiente a partir de `frontend/` (`npm ci`; `npm test` verde antes de mudar
  algo) e ler `node_modules/next/dist/docs/` sobre páginas do App Router e `useSearchParams` com
  `Suspense`, e os guias de `node_modules/@reduxjs/toolkit/skills/` citados em `frontend/AGENTS.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: domínio, porta, gateway, estado e ligação ao store, usados por todas as histórias.

### Testes (escrever primeiro, confirmar a falha)

- [X] T002 [P] Teste de `storeDate(instantMs, timeZone)` em
  `frontend/src/shared/domain/storeTime.test.ts`: devolve `AAAA-MM-DD` no fuso (ex.: 2026-12-30T01:30Z
  em `America/Sao_Paulo` → `2026-12-29`; 2026-12-29T12:00Z → `2026-12-29`) (research R4)
- [X] T003 [P] Testes de `parseMetricsParams`, `metricsSearch`, `metricsKey` e `topOptions` em
  `frontend/src/salesMetrics/domain/metricsQuery.test.ts`, cobrindo [data-model.md](data-model.md)
  `MetricsQuery.from`, `MetricsQuery.to` e `MetricsQuery.top`: padrão de 30 dias até `today`; `de`
  ou `ate` mal formado → padrão com `normalized`; `produtos` ausente → 10 sem `normalized`;
  `produtos` `0`, `51`, `abc`, `07` → 10 com `normalized`; período invertido → `from_after_to`;
  367 dias → `too_long`; 366 dias aceito; `metricsSearch` omite `produtos=10`; `topOptions(7)` →
  `[5, 7, 10, 20, 50]`
- [X] T004 [P] Testes de `dailyBarWidths` em `frontend/src/salesMetrics/domain/dailyBars.test.ts`
  ([data-model.md](data-model.md) `DailyBars`): maior total → 100; metade → 50; truncamento
  (`1.00` de `3.00` → 33); todos `0.00` → todos 0; valores acima de `Number.MAX_SAFE_INTEGER`
  centavos continuam corretos; nenhuma conversão para `number` do texto monetário
- [X] T005 [P] Testes do gateway em
  `frontend/src/salesMetrics/infrastructure/httpSalesMetricsGateway.test.ts` (fetch falso), conforme
  [contracts/sales-metrics-gateway.md](contracts/sales-metrics-gateway.md): consulta
  `GET /api/v1/admin/sales/metrics?from&to&top` com bearer e sem `tenant_id`; `200` do exemplo do
  contrato vira `SalesMetrics` em camelCase ([data-model.md](data-model.md) `SalesMetrics.*`,
  `StatusMetrics.*`, `DailyMetrics.*`, `TopProduct.*`); `average_order_value: null` aceito;
  `product_id: null` aceito; recusa inteira (`unexpected`) para campo ausente, `currency` ≠ BRL,
  `Money` sem duas casas, `orders` negativo ou fracionário, estado desconhecido, estado repetido ou
  faltando em `by_status`, data inválida, `product_id` não UUID; `403` → `forbidden`; `422` →
  `validation`; `429` com `Retry-After` → `unavailable` + `retryAfterSeconds`; `503` →
  `unavailable`; erro de rede → `network`; outro status → `unexpected`; `401` chama
  `onUnauthorized` (como em `orders/infrastructure/httpOrdersGateway.test.ts`)
- [X] T006 [P] Testes do slice e do selector em
  `frontend/src/salesMetrics/state/salesMetricsSlice.test.ts` ([data-model.md](data-model.md)
  "Estado"): `fulfilled` grava `{ key, data }`; `rejected` não altera; `tenantContextReset` e
  `sessionEnded` zeram; `selectSalesMetrics(state, key)` devolve `null` para outra chave
- [X] T007 [P] Testes do thunk em
  `frontend/src/salesMetrics/application/salesMetricsThunks.test.ts` com
  `fakeSalesMetricsGateway`: chama o gateway com a consulta e o sinal do escopo; resposta de outra
  versão de contexto é descartada (`meta.discarded`) e não grava; `403` aciona a releitura de
  permissões; `429` marca `retryUntil` pelo `clock`; nunca repete a chamada
- [X] T008 [P] Teste da navegação em `frontend/src/identity/domain/navigation.test.ts`: área
  "Indicadores" (`/indicadores`) logo após "Pedidos", visível só com `sales.orders.read`;
  `isAreaActive` em `/indicadores`

### Implementação

- [X] T009 [P] `storeDate` em `frontend/src/shared/domain/storeTime.ts` (faz T002 passar)
- [X] T010 [P] Tipos `SalesMetrics`, `StatusMetrics`, `DailyMetrics`, `TopProduct`,
  `SalesMetricsError` e `hasSales` em `frontend/src/salesMetrics/domain/salesMetrics.ts`
  ([data-model.md](data-model.md) `SalesMetrics.*`, `StatusMetrics.*`, `DailyMetrics.*`,
  `TopProduct.*`), reutilizando `Money`, `OrderStatus` e
  `ORDER_STATUSES` de `frontend/src/orders/domain/order.ts`
- [X] T011 [P] `parseMetricsParams`, `metricsSearch`, `metricsKey`, `DEFAULT_TOP`, `TOP_OPTIONS` e
  `topOptions` em `frontend/src/salesMetrics/domain/metricsQuery.ts`
  ([data-model.md](data-model.md) `MetricsQuery.from`, `MetricsQuery.to`, `MetricsQuery.top`),
  sobre `shared/domain/reportPeriod.ts` (faz T003 passar)
- [X] T012 [P] `dailyBarWidths` com `BigInt` em `frontend/src/salesMetrics/domain/dailyBars.ts`
  ([data-model.md](data-model.md) `DailyBars`; research R6) (faz T004 passar)
- [X] T013 Porta `SalesMetricsGateway` e `SalesMetricsDeps` em
  `frontend/src/salesMetrics/application/ports.ts` e o fake configurável (respostas e chamadas
  registradas) em `frontend/src/salesMetrics/application/testing/fakeSalesMetricsGateway.ts`
- [X] T014 Gateway HTTP com validação estrita e conversão para camelCase em
  `frontend/src/salesMetrics/infrastructure/httpSalesMetricsGateway.ts`
  ([data-model.md](data-model.md) `SalesMetrics.*`, `StatusMetrics.status`, `StatusMetrics.orders`,
  `StatusMetrics.total`, `DailyMetrics.date`, `DailyMetrics.orders`, `DailyMetrics.total`,
  `TopProduct.productId`, `TopProduct.productName`, `TopProduct.units`, `TopProduct.revenue`;
  regras em [contracts/sales-metrics-gateway.md](contracts/sales-metrics-gateway.md)), usando
  `createAuthorizedClient`, os tipos de `src/api/generated/orders.ts` e `attempt`/`COMMON_ERRORS`
  de `catalog/infrastructure/catalogHttp.ts` (faz T005 passar)
- [X] T015 Slice `salesMetrics` e `selectSalesMetrics` em
  `frontend/src/salesMetrics/state/salesMetricsSlice.ts` e
  `frontend/src/salesMetrics/state/salesMetricsSelectors.ts` (faz T006 passar)
- [X] T016 Thunk `loadSalesMetrics` com `gatewayThunks` em
  `frontend/src/salesMetrics/application/salesMetricsThunks.ts` (faz T007 passar)
- [X] T017 Registrar o slice em `combineSlices`, `SalesMetricsDeps` em `StoreDeps` e
  `salesMetricsGateway: deps.salesMetricsGateway ?? createHttpSalesMetricsGateway(http)` em
  `frontend/src/store/store.ts`; os testes de tela passam o fake por `makeStore({ salesMetricsGateway })` via
  `frontend/src/test/renderWithStore.tsx` (alterar esse auxiliar só se ele não aceitar deps)
- [X] T018 Área "Indicadores" em `frontend/src/identity/domain/navigation.ts` e ícone
  `ChartColumn` em `AREA_ICONS` de `frontend/src/identity/ui/AdminShell.tsx` (faz T008 passar)

**Checkpoint**: domínio, gateway, estado e menu prontos; testes de T002–T008 verdes.

---

## Phase 3: User Story 1 - Ver os números de vendas de um período (Priority: P1) 🎯 MVP

**Goal**: página `/indicadores` com período no endereço, aviso, resumo e período vazio.

**Independent Test**: com o fake, a tela mostra os números do exemplo do contrato exatamente
formatados; mudar as datas consulta o novo período; período sem vendas aparece sem erro.

### Testes (escrever primeiro, confirmar a falha)

- [X] T019 [P] [US1] Testes de textos em `frontend/src/salesMetrics/ui/metricsText.test.ts`:
  `metricsErrorMessage` para `validation`, `unavailable` com e sem espera, `network` e
  `unexpected` (research R9); o aviso contém "não indicam dinheiro recebido"
- [X] T020 [P] [US1] Testes da tela em `frontend/src/salesMetrics/ui/SalesMetricsScreen.test.tsx`
  (`renderWithStore`, fake, roteador e `useSearchParams` simulados como nos testes de
  `OrdersScreen`): sem parâmetros, consulta os últimos 30 dias até `storeDate(clock)` com `top=10`
  e substitui o endereço; mostra "Vendas (pedidos confirmados)", "Total das vendas", "Subtotal dos
  itens", "Descontos", "Frete dos pedidos" e "Ticket médio" com `formatMoney` dos valores do
  fake (sem soma nem arredondamento: usar valores cujo recálculo daria outro resultado); mostra a
  linha "Período … · Fuso: …" com `from`/`to` em `formatDateText` e `timezone` da resposta;
  endereço com período invertido mostra as datas com o erro no formulário e não consulta; enviar o formulário com
  novas datas faz `router.push` com `de`/`ate` e consulta o novo período; data final anterior à
  inicial ou 367 dias mostram o erro no campo e não chamam o gateway; `422` mostra a mensagem no
  formulário mantendo as datas; período sem vendas mostra zeros, "Sem vendas no período" no ticket
  médio e "Nenhuma venda no período.", sem `role="alert"`; carregamento mostra "Carregando
  indicadores…" sem números
- [X] T021 [P] [US1] Teste de termos proibidos em
  `frontend/src/salesMetrics/ui/SalesMetricsScreen.terms.test.tsx`: com dados e com período vazio,
  o texto da página (sem a frase do aviso) não casa com a expressão de palavras inteiras de
  research R8 (FR-009, SC-002), e "Aguardando pagamento" continua presente (não é falso positivo)

### Implementação

- [X] T022 [P] [US1] Rótulos, aviso e `metricsErrorMessage` em
  `frontend/src/salesMetrics/ui/metricsText.ts`, e `SALES_METRICS_PATH` em
  `frontend/src/salesMetrics/ui/salesMetricsRoute.ts` (faz T019 passar)
- [X] T023 [P] [US1] `MetricsSummary` (lista de definição do resumo, ticket médio nulo como "Sem
  vendas no período") em `frontend/src/salesMetrics/ui/MetricsSummary.tsx`
  ([data-model.md](data-model.md) `SalesMetrics.averageOrderValue`)
- [X] T024 [US1] `SalesMetricsScreen` em `frontend/src/salesMetrics/ui/SalesMetricsScreen.tsx`:
  `parseMetricsParams` com `storeDate(clock.now(), STORE_TIME_ZONE)`, `router.replace` quando
  `normalized`, `ReportPeriodForm` (legenda "Datas no fuso da loja; período de até 366 dias.",
  `apiError` do `422`), `useLoad` com `loadSalesMetrics`, `selectSalesMetrics(metricsKey)`, aviso
  fixo, linha do período e `MetricsSummary`, conforme [contracts/ui-routes.md](contracts/ui-routes.md)
  (faz T020 e T021 passar)
- [X] T025 [US1] Página `frontend/src/app/(painel)/indicadores/page.tsx` com `Suspense` e
  `SalesMetricsScreen`, como `app/(painel)/pedidos/page.tsx`

**Checkpoint**: US1 funcional e testada isoladamente.

---

## Phase 4: User Story 4 - Acesso, erros e troca de loja (Priority: P1)

**Goal**: permissão, erros com mensagem própria e descarte na troca de loja.

**Independent Test**: sem `sales.orders.read`, a página nega acesso sem consultar; `403`, `429`,
`503` e rede têm mensagens próprias; trocar de loja nunca mostra números da anterior.

### Testes (escrever primeiro, confirmar a falha)

- [X] T026 [P] [US4] Testes de acesso e erros em
  `frontend/src/salesMetrics/ui/SalesMetricsScreen.errors.test.tsx`: sem `sales.orders.read`
  mostra `AccessDenied` e o gateway não é chamado; `403` mostra `AccessDenied`; `429` mostra
  "Muitas requisições. Tente de novo em N s." com "Tentar de novo" desabilitado até a espera;
  `503`, rede e resposta fora do contrato mostram a mensagem e "Tentar de novo", que consulta de
  novo só ao clicar; nenhuma repetição automática
- [X] T027 [P] [US4] Teste de troca de loja em
  `frontend/src/salesMetrics/ui/SalesMetricsScreen.tenant.test.tsx`: com os números da loja A na
  tela, disparar a troca; os números somem, a resposta atrasada da loja A (fake com promessa
  pendente) é descartada e a tela mostra os números da loja B; durante `selectIsSwitchingTenant`
  nada é consultado
- [X] T028 [P] [US4] Teste de papéis em `frontend/src/salesMetrics/ui/rolePermissions.test.tsx`:
  proprietário, administrador, gestor de clientes e auditor veem o item "Indicadores" e a página;
  gestor de catálogo e gestor de estoque não veem o item e recebem `AccessDenied`

### Implementação

- [X] T029 [US4] Em `SalesMetricsScreen.tsx`, separar `SalesMetricsScreen` (permissão via
  `selectCanReadOrders`) de `Content key={contextVersion}`; mensagens de erro e "Tentar de novo"
  com `useLoad.waiting`; `forbidden` → `AccessDenied` (faz T026–T028 passar)

**Checkpoint**: US1 + US4 = MVP aceitável.

---

## Phase 5: User Story 2 - Pedidos por estado e evolução diária (Priority: P2)

**Goal**: tabelas de estados e diária com barras.

**Independent Test**: com o fake (quatro estados e três dias, um com zero), as tabelas mostram os
valores do servidor na ordem dele e as barras com larguras 100/x/0.

### Testes (escrever primeiro, confirmar a falha)

- [X] T030 [P] [US2] Testes de `StatusMetricsTable` em
  `frontend/src/salesMetrics/ui/StatusMetricsTable.test.tsx`: quatro linhas com
  `ORDER_STATUS_LABELS`, quantidade e `formatMoney(total)`, na ordem recebida
  ([data-model.md](data-model.md) `StatusMetrics.status`)
- [X] T031 [P] [US2] Testes de `DailyMetricsTable` em
  `frontend/src/salesMetrics/ui/DailyMetricsTable.test.tsx`: uma linha por dia com data
  `dd/mm/aaaa` (`formatDateText` de `shared/domain/dateText.ts`), vendas e total; barra `aria-hidden` com `width` de `dailyBarWidths`; dias zero com
  largura 0; cabeçalho acessível "Proporção do total" visualmente oculto
  ([data-model.md](data-model.md) `DailyMetrics.date`, `DailyMetrics.total`)

### Implementação

- [X] T032 [P] [US2] `StatusMetricsTable` em `frontend/src/salesMetrics/ui/StatusMetricsTable.tsx`
  (faz T030 passar), reutilizando `DataTable` ou os estilos de tabela existentes em
  `frontend/src/shared/ui/`
- [X] T033 [P] [US2] `DailyMetricsTable` em `frontend/src/salesMetrics/ui/DailyMetricsTable.tsx`
  com trilho `bg-brand-soft` e barra `bg-brand` por `style={{ width }}` (research R7), sem rolagem
  horizontal da página em 360 px (faz T031 passar)
- [X] T034 [US2] Montar as duas tabelas em `SalesMetricsScreen.tsx` e acrescentar ao
  `SalesMetricsScreen.test.tsx` a verificação de que o período vazio mostra os quatro estados e
  todos os dias com zero (FR-011)

---

## Phase 6: User Story 3 - Produtos mais vendidos (Priority: P2)

**Goal**: lista de produtos com quantidade escolhida e link condicional.

**Independent Test**: com o fake, a lista segue a ordem do servidor; mudar para 5 consulta com
`top=5` e grava `produtos=5`; produto sem id ou usuário sem leitura de catálogo não tem link.

### Testes (escrever primeiro, confirmar a falha)

- [X] T035 [P] [US3] Testes de `TopProductsTable` em
  `frontend/src/salesMetrics/ui/TopProductsTable.test.tsx`: ordem recebida, unidades e "Valor dos
  itens" com `formatMoney`; link `/produtos/{id}` só com `productId` e `canReadProducts`; sem
  itens → "Nenhum produto vendido no período."; nenhum custo ou margem
  ([data-model.md](data-model.md) `TopProduct.productId`, `TopProduct.revenue`)
- [X] T036 [P] [US3] Testes do seletor em `SalesMetricsScreen.test.tsx`
  (`frontend/src/salesMetrics/ui/SalesMetricsScreen.test.tsx`): "Produtos na lista" com 5, 10, 20,
  50; `produtos=7` no endereço aparece como opção; mudar para 5 faz `router.push` com `produtos=5`
  mantendo o período e consulta com `top=5` ([data-model.md](data-model.md) `MetricsQuery.top`)

### Implementação

- [X] T037 [P] [US3] `TopProductsTable` em `frontend/src/salesMetrics/ui/TopProductsTable.tsx`
  (faz T035 passar)
- [X] T038 [US3] Seletor "Produtos na lista" (`topOptions`) e `TopProductsTable` com
  `selectCanReadProducts` em `SalesMetricsScreen.tsx` (faz T036 passar)

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T039 Conferir a tela pequena (360 px, 366 dias) no navegador ou, sem backend, pela revisão
  das classes responsivas de `frontend/src/salesMetrics/ui/` (sem largura fixa que force rolagem)
- [X] T040 `npm run format` e gates completos a partir de `frontend/`: `npm run lint`,
  `npm run format:check`, `npm test`, `npm run api:generate`, `git ls-files --error-unmatch` dos
  oito tipos gerados, `git diff --exit-code -- src/api/generated`, `npm run build`; apagar
  `frontend/.vitest/` se criado
- [X] T041 Roteiro manual de [quickstart.md](quickstart.md) com o backend local (SC-007); se o
  backend não estiver disponível, registrar o bloqueio
- [X] T042 Atualizar `docs/frontend_admin_plano.md`: etapa 23 "(concluída)" na tabela só se o
  aceite foi validado, e a seção "Evidências da etapa 23" (arquivos, testes, gates, resultado do
  roteiro manual ou bloqueio), no formato das evidências das etapas 21 e 22

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 (bloqueia tudo) → US1 → US4 → US2 e US3 (independentes entre si; ambas
  editam `SalesMetricsScreen.tsx` em T034 e T038, então rodam em sequência nessa tarefa) → Polish.
- Dentro de cada fase: testes primeiro (falhando), depois a implementação correspondente.
- T013 antes de T007/T016 rodarem verdes; T010 antes de T014–T016; T017 antes dos testes de tela.

## Parallel Example: Phase 2

```text
T002, T003, T004, T005, T006, T007, T008 (testes, arquivos diferentes)
T009, T010, T011, T012 (domínio, arquivos diferentes)
```

## Parallel Example: User Story 2

```text
T030 e T031; depois T032 e T033
```

## Implementation Strategy

1. MVP: Phases 1–4 (US1 + US4): números do período, vazio, permissões, erros e troca de loja.
2. Incremento: US2 (estados e diário com barras) e US3 (produtos).
3. Polish: gates, roteiro manual e evidências no plano.

---

## Phase 8: Convergence

- [X] T043 Fazer o link do produto em "Indicadores" abrir a página do produto já no primeiro clique
  depois de escolher ou trocar de loja: a tela limpa a marca de troca de loja do catálogo
  (`productListApplied`, como `ProductsScreen`, PB-001), com teste primeiro em
  `frontend/src/salesMetrics/ui/SalesMetricsScreen.tenant.test.tsx` per FR-008 (partial)
