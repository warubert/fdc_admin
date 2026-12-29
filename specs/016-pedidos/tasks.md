---

description: "Tarefas dos pedidos (etapa 21)"
---

# Tasks: Pedidos

**Input**: Design documents from `/specs/016-pedidos/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/orders-gateway.md,
contracts/notifications-gateway.md, contracts/ui-routes.md, quickstart.md

**Tests**: obrigatórios (constituição, Princípios VI e VIII — TDD). Cada tarefa de teste é escrita
primeiro e precisa falhar antes da implementação correspondente.

**Organization**: tarefas agrupadas por história do spec (US1 consultar, US2 confirmar e cancelar,
US3 expedir e rastreio, US4 aviso e estoque).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência pendente)
- **[Story]**: história do spec (US1 a US4)
- Caminhos relativos à raiz do repositório; código em `frontend/src/`

---

## Phase 1: Setup

**Purpose**: tipos gerados de avisos e leitura das referências antes de codificar

- [X] T001 Acrescentar `openapi-typescript ../docs/openapi-admin-notifications.yaml -o src/api/generated/notifications.ts` ao script `api:generate` de `frontend/package.json`, rodar `npm run api:generate` (gera `frontend/src/api/generated/notifications.ts`; nenhum outro tipo pode mudar) e acrescentar `src/api/generated/notifications.ts` à linha `git ls-files --error-unmatch` de `.github/workflows/frontend.yml` e de `frontend/AGENTS.md` (research.md R2)
- [X] T002 Confirmar que `frontend/src/api/generated/orders.ts` contém as seis rotas de contracts/orders-gateway.md e os schemas `OrderSummary`, `OrderDetail`, `Shipment`; ler `frontend/node_modules/next/dist/docs/` sobre rotas dinâmicas do App Router (`params` assíncrono) e `useSearchParams`, e `frontend/node_modules/@reduxjs/toolkit/skills/model-redux-state/` antes de criar páginas e slices

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: fuso da loja, núcleo do módulo `orders/` (tipos, rótulos, gateway, slice, store), menu e rótulos de permissão

**⚠️ CRITICAL**: US1 a US4 dependem desta fase

### Testes (escrever primeiro, confirmar a falha)

- [X] T003 [P] Testes de `frontend/src/shared/domain/storeTime.test.ts`: `formatStoreDateTime` em `America/Sao_Paulo` independente do `TZ` do ambiente; `storeLocalToUnixSeconds('2026-12-29T10:00', 'America/Sao_Paulo')` = instante de 13:00 UTC; texto inválido → `null`; `unixToStoreLocalInput` faz o caminho inverso (data-model.md `shared/domain/storeTime.ts`, research.md R4)
- [X] T004 [P] Testes de `frontend/src/orders/domain/orderLabels.test.ts`: mapas completos para todos os valores de data-model.md `OrderStatus`, `PaymentStatus`, `FulfillmentStatus`, `ShipmentStatus`, `EventKind` e `CancelReason`, com os textos de contracts/ui-routes.md; nenhum rótulo casa com `/\bpag[oa]\b|pagamento (recebido|confirmado)/i` (FR-010, FR-011, FR-012)
- [X] T005 [P] Testes de `frontend/src/orders/domain/orderActions.test.ts`: `canOfferConfirm`, `canOfferCancel`, `canOfferShip`, `canOfferEvent` para cada combinação de data-model.md `OrderDetail.status`, `OrderDetail.fulfillmentStatus`, `OrderDetail.shipment` e `Shipment.status`, incluindo 200 eventos (`MAX_SHIPMENT_EVENTS`) (research.md R9)
- [X] T006 [P] Testes do gateway em `frontend/src/orders/infrastructure/httpOrdersGateway.test.ts` com `fetch` falso, conforme contracts/orders-gateway.md: rota, método, corpo e cabeçalho `Idempotency-Key` das seis operações; conversão de `200`/`201` para data-model.md `OrderSummary.*`, `OrderDetail.*`, `OrderItem.*`, `Shipment.*`, `ShipmentEvent.*` (dinheiro preservado como texto, enums validados); corpo fora do contrato → `unexpected`; `409` com cada código conhecido → `{kind:'conflict', reason}` e código desconhecido → só `conflict`; `401/403/404/413/422/503` mapeados; `429` → `{kind:'unavailable', retryAfterSeconds}` lendo `Retry-After`; `500` → `unexpected`; `TypeError` → `network`; consultas usam `signal`, mutações não e não são repetidas; nada em `console`
- [X] T007 [P] Fake configurável `frontend/src/orders/application/testing/fakeOrdersGateway.ts` (`createFakeOrdersGateway`, fábricas `orderSummary(...)`, `orderDetail(...)`, `shipment(...)`, resultados fixos/sequência/promessa controlada, registro de chamadas com corpo e chave)
- [X] T008 [P] Testes do slice em `frontend/src/orders/state/ordersSlice.test.ts` e dos selectors em `frontend/src/orders/state/ordersSelectors.test.ts`: estado inicial de data-model.md "slice `orders`"; `pending/fulfilled/rejected` de lista e detalhe com `requestId` antigo ignorado e `meta.discarded` ignorado; `tenantContextReset` zera e marca `list.firstPageRequired` quando a lista estava aberta; `sessionEnded` zera; `selectCanReadOrders`/`selectCanManageOrders` por `sales.orders.read`/`sales.orders.manage`; `selectOrderDetail` devolve `null` para outro id
- [X] T009 [P] Estender `frontend/src/identity/domain/navigation.test.ts`: área "Pedidos" (`sales.orders.read`, `/pedidos`) entre "Frete" e "Equipe"; visível para owner, administrator, customer_manager e auditor; oculta para catalog_manager e inventory_manager
- [X] T010 [P] Estender `frontend/src/team/domain/permissionLabels.test.ts`: "Ver pedidos" (`sales.orders.read`) e "Gerir pedidos" (`sales.orders.manage`) (research.md R12)

### Implementação

- [X] T011 [P] Criar `frontend/src/shared/domain/storeTime.ts` com `STORE_TIME_ZONE`, `formatStoreDateTime`, `storeLocalToUnixSeconds`, `unixToStoreLocalInput` (data-model.md `shared/domain/storeTime.ts`); fazer `frontend/src/inventory/domain/stockFormat.ts` reexportar `STORE_TIME_ZONE` de lá, sem mudar o comportamento do estoque (T003)
- [X] T012 [P] Criar `frontend/src/orders/domain/order.ts` (tipos de data-model.md `orders/domain/order.ts`: `OrderSummary.*`, `OrderDetail.*`, `OrderItem.*`, `Shipment.*`, `ShipmentEvent.*`, com dinheiro em texto conforme data-model.md `OrderDetail.total`/`OrderSummary.total` (`Money`), e `OrderError.kind`, `OrderError.reason`, `OrderError.retryAfterSeconds`) e `frontend/src/orders/domain/orderLabels.ts` (T004)
- [X] T013 [P] Criar `frontend/src/orders/domain/orderActions.ts` com `MAX_SHIPMENT_EVENTS = 200` sobre data-model.md `Shipment.events` e `Shipment.status` (T005)
- [X] T014 Criar `frontend/src/orders/application/ports.ts` (`OrdersGateway`, `OrdersDeps` com `ordersGateway`, `requestScope`, `newIdempotencyKey`, `clock`; `OrderListQuery`) e `frontend/src/orders/infrastructure/httpOrdersGateway.ts`, validando de forma estrita os enums de data-model.md `OrderSummary.status`, `OrderSummary.paymentStatus`, `OrderSummary.fulfillmentStatus`, `OrderDetail.cancelReason`, `Shipment.status`, `ShipmentEvent.kind` e o padrão `Money` de data-model.md `OrderItem.unitPrice`/`OrderDetail.subtotal`, sobre `createAuthorizedClient<paths>` de `frontend/src/api/generated/orders.ts`, reaproveitando `attempt`/`errorCode`/`isRecord` de `catalog/infrastructure/catalogHttp.ts` e `parseRetryAfter` (T006, T007)
- [X] T015 Criar `frontend/src/orders/application/orderThunks.ts` com `loadOrders` e `loadOrder` (via `catalogThunkCreator<OrdersDeps, OrderError>` e `settle`; descarte por versão de contexto) e `frontend/src/orders/state/ordersSlice.ts` + `frontend/src/orders/state/ordersSelectors.ts` para lista e detalhe (T008)
- [X] T016 Registrar `ordersSlice` em `combineSlices` e `ordersGateway: createHttpOrdersGateway(http)` em `makeStore` de `frontend/src/store/store.ts`, com `OrdersDeps` em `StoreDeps`
- [X] T017 [P] Acrescentar a área "Pedidos" em `frontend/src/identity/domain/navigation.ts` e o ícone `ShoppingBag` em `AREA_ICONS` de `frontend/src/identity/ui/AdminShell.tsx` (T009)
- [X] T018 [P] Acrescentar os rótulos em `frontend/src/team/domain/permissionLabels.ts` (T010)
- [X] T019 [P] Criar `frontend/src/orders/ui/orderRoute.ts` (`ORDERS_PATH`, `orderPath(id)`, `customerOrdersPath(customerId)`), `frontend/src/orders/ui/orderStyles.ts` (reaproveitando `catalog/ui/catalogStyles` e `shared/ui/styles`) e `frontend/src/orders/ui/testing/renderOrders.tsx` (store com fake, membership por papel)

**Checkpoint**: núcleo pronto — as histórias podem começar

---

## Phase 3: User Story 1 - Consultar os pedidos da loja (Priority: P1) 🎯 MVP

**Goal**: lista filtrável e paginada e detalhe completo, com estados separados e sem afirmar pagamento

**Independent Test**: com o fake (e depois o backend), abrir "Pedidos", filtrar, paginar e abrir um pedido conferindo itens, totais, endereço e expedição

### Testes (escrever primeiro, confirmar a falha)

- [X] T020 [P] [US1] Testes de `frontend/src/orders/domain/orderFilters.test.ts`: `parseOrderListParams` lê `estado`, `atendimento`, `de`, `ate`, `numero`, `cliente`, `pagina` e ignora inválidos com `normalized` (data-model.md `OrderFilters.status`, `OrderFilters.fulfillmentStatus`, `OrderFilters.createdFrom`, `OrderFilters.createdTo`, `OrderFilters.number`, `OrderFilters.customerId`); `orderListQueryString` omite vazios e a página 1; `validateFilterDraft` (data final anterior, data inválida, número não inteiro ou < 1); `toOrderQuery` com `limit = ORDERS_PAGE_SIZE` e `offset`
- [X] T021 [P] [US1] Testes de thunks em `frontend/src/orders/application/orderThunks.test.ts` (lista e detalhe): consulta com a query dos filtros; resposta descartada após troca de loja; `403` recarrega permissões
- [X] T022 [P] [US1] Testes de `frontend/src/orders/ui/OrdersScreen.test.tsx`: sem `sales.orders.read` → acesso negado sem consulta; carregando; erro com "Tentar de novo"; vazio sem filtros e vazio com filtros com textos distintos; linhas com número, data no fuso da loja, contato, itens, total em BRL e os três estados separados; aplicar filtros atualiza o endereço e volta à página 1; erro de validação no campo sem consultar; "Próxima página" só quando a página veio cheia; filtro de cliente ativo com "Remover filtro de cliente"; troca de loja recarrega na página 1; nenhum texto com "pago"
- [X] T023 [P] [US1] Testes de `frontend/src/orders/ui/OrderDetailScreen.test.tsx`: sem permissão → acesso negado; `404` → "Pedido não encontrado." com link de volta; erro com "Tentar de novo"; seções Resumo, Itens, Totais, Contato, Entrega e Expedição com os campos de contracts/ui-routes.md (valores exatos do fake, altura só quando exigida, item sem variante sem link, janela de entrega sem conversão de fuso, eventos em ordem); prazo de pagamento só enquanto houver; motivo e observação do cancelamento; "Ver pedidos deste cliente" só com `customerId`; auditor sem botões de ação; troca de loja descarta o detalhe e o relê na nova loja (pedido de outra loja → "Pedido não encontrado."); tela sem texto com "pago"

### Implementação

- [X] T024 [US1] Criar `frontend/src/orders/domain/orderFilters.ts` com `ORDERS_PAGE_SIZE = 25` e as regras de data-model.md `OrderFilters.status`, `OrderFilters.fulfillmentStatus`, `OrderFilters.createdFrom`, `OrderFilters.createdTo`, `OrderFilters.number`, `OrderFilters.customerId` (T020)
- [X] T025 [US1] Ajustar `loadOrders`/`loadOrder` em `frontend/src/orders/application/orderThunks.ts` para os casos de T021
- [X] T026 [P] [US1] Criar `frontend/src/orders/ui/OrderStatusBadges.tsx` (três rótulos separados), `frontend/src/orders/ui/OrderFiltersForm.tsx` e `frontend/src/orders/ui/OrderList.tsx` (tabela que vira cartões em tela pequena, `data-label`)
- [X] T027 [US1] Criar `frontend/src/orders/ui/OrdersScreen.tsx` e `frontend/src/app/(painel)/pedidos/page.tsx` (fronteira `Suspense` por `useSearchParams`) (T022)
- [X] T028 [P] [US1] Criar `frontend/src/orders/ui/OrderItemsTable.tsx` e `frontend/src/orders/ui/ShipmentSection.tsx` (somente leitura nesta história)
- [X] T029 [US1] Criar `frontend/src/orders/ui/OrderDetailScreen.tsx`, `frontend/src/orders/ui/orderMessages.ts` (mensagens de leitura de contracts/ui-routes.md) e `frontend/src/app/(painel)/pedidos/[pedidoId]/page.tsx` (T023)

**Checkpoint**: US1 funcional e testável sozinha

---

## Phase 4: User Story 2 - Confirmar e cancelar um pedido (Priority: P1)

**Goal**: confirmar sem registrar pagamento e cancelar com motivo, com mensagens próprias e releitura em conflito

**Independent Test**: com o fake, confirmar um pedido aguardando e cancelar outro com "Outro" e observação; `409` mostra a mensagem e relê

### Testes (escrever primeiro, confirmar a falha)

- [X] T030 [P] [US2] Testes de `frontend/src/orders/domain/cancelDraft.test.ts`: `validateCancelDraft` exige motivo e, só com `other`, observação de 1 a 500 caracteres após aparar (data-model.md `CancelDraft.reason`, `CancelDraft.note`); `toCancelRequest` envia `note: null` quando vazia
- [X] T031 [P] [US2] Testes de thunks e slice para `confirmOrder`/`cancelOrder` em `frontend/src/orders/application/orderThunks.test.ts` e `frontend/src/orders/state/ordersSlice.test.ts`: sucesso substitui o detalhe aberto e atualiza a linha da lista; `409 order_transition_not_allowed` relê o detalhe e mantém o erro; `network` relê o detalhe sem repetir a ação; `action.status` e `action.error` por tipo; descarte após troca de loja
- [X] T032 [P] [US2] Testes de `frontend/src/orders/ui/orderMessages.test.ts` (uma asserção por linha da tabela "Mensagens" de contracts/ui-routes.md, incluindo `unavailable` com e sem `retryAfterSeconds`, `conflict` sem código e `unexpected`; nenhuma mensagem com "pago") e de `frontend/src/orders/ui/ConfirmOrderDialog.test.tsx` e `frontend/src/orders/ui/CancelOrderDialog.test.tsx`: textos de contracts/ui-routes.md (confirmar diz que não registra pagamento); validação no campo sem envio; botão bloqueado durante o envio; erro do servidor dentro do diálogo mantendo os dados; `429` com o tempo de espera e botão bloqueado; fechar o cancelamento com motivo ou observação preenchidos pede confirmação de descarte; troca de loja fecha o diálogo
- [X] T033 [P] [US2] Estender `frontend/src/orders/ui/OrderDetailScreen.test.tsx` com confirmar e cancelar: botões só com `sales.orders.manage` e conforme `canOffer*`; após confirmar, "Confirmado", data de confirmação, sem prazo e pagamento "Pendente"; após cancelar, motivo e observação; mensagem própria de transição não permitida; `403` mostra falta de permissão

### Implementação

- [X] T034 [P] [US2] Criar `frontend/src/orders/domain/cancelDraft.ts` com as regras de data-model.md `CancelDraft.reason` e `CancelDraft.note` (T030)
- [X] T035 [US2] Acrescentar `confirmOrder` e `cancelOrder` em `frontend/src/orders/application/orderThunks.ts` e os casos em `frontend/src/orders/state/ordersSlice.ts` (T031)
- [X] T036 [P] [US2] Criar `frontend/src/orders/ui/ConfirmOrderDialog.tsx` e `frontend/src/orders/ui/CancelOrderDialog.tsx`; acrescentar as mensagens de ação em `frontend/src/orders/ui/orderMessages.ts` (T032)
- [X] T037 [US2] Ligar os diálogos e a mensagem de resultado em `frontend/src/orders/ui/OrderDetailScreen.tsx` (T033)

**Checkpoint**: US1 e US2 funcionam de forma independente

---

## Phase 5: User Story 3 - Expedir e registrar o rastreio (Priority: P1)

**Goal**: expedir e acrescentar eventos com chave de idempotência por intenção, falta de estoque e expedição encerrada com mensagens próprias

**Independent Test**: com o fake, expedir, reenviar após `network` com a mesma chave, acrescentar "Entregue" e ver que não há mais eventos

### Testes (escrever primeiro, confirmar a falha)

- [X] T038 [P] [US3] Testes de `frontend/src/orders/domain/shipmentDraft.test.ts`: `validateShipDraft` (data-model.md `ShipDraft.carrier`, `ShipDraft.trackingCode` até 100; `ShipDraft.shippedAt` inválido, futuro, anterior à confirmação) e `validateEventDraft` (data-model.md `EventDraft.kind` obrigatório; `EventDraft.occurredAt` obrigatório, inválido, futuro, anterior ao último evento; `EventDraft.description` até 500; `EventDraft.carrier`/`EventDraft.trackingCode` até 100 e ao menos um com `info_corrected`); `toShipRequest`/`toEventRequest` aparam, convertem vazio em `null`, convertem o instante com `storeLocalToUnixSeconds` e só incluem transportadora/código no evento de correção
- [X] T039 [P] [US3] Testes de `frontend/src/orders/domain/shipmentIntent.test.ts`: `nextIntent` reutiliza a chave com corpo igual e gera nova com qualquer diferença (data-model.md `ShipmentIntent.key`, `ShipmentIntent.request`)
- [X] T040 [P] [US3] Testes de thunks e slice para `shipOrder`/`appendShipmentEvent` em `frontend/src/orders/application/orderThunks.test.ts` e `frontend/src/orders/state/ordersSlice.test.ts`: envia a chave recebida; `201` e `200` aplicam a expedição ao detalhe e relêem o pedido; `409 insufficient_stock` e `idempotency_key_conflict` não relêem; `409 shipment_closed` e `order_transition_not_allowed` relêem; nunca repetem sozinhos; descarte após troca de loja
- [X] T041 [P] [US3] Testes de `frontend/src/orders/ui/ShipOrderDialog.test.tsx` e `frontend/src/orders/ui/ShipmentEventDialog.test.tsx`: campos e textos de contracts/ui-routes.md (aviso de baixa de estoque; aviso "O comprador vê esta descrição."); instante inicial = relógio do store; transportadora/código só com "Correção"; validação no campo sem envio; `network` → "Tentar de novo" reenvia com a mesma chave e os mesmos dados; mudar um campo depois do erro gera chave nova; mensagens próprias de falta de estoque, expedição encerrada e conflito de reenvio, mantendo os dados; `429` com o tempo de espera e botão bloqueado; fechar com dados digitados pede confirmação de descarte; troca de loja fecha o diálogo e descarta a intenção
- [X] T042 [P] [US3] Estender `frontend/src/orders/ui/OrderDetailScreen.test.tsx` com expedir e evento: botões conforme `canOfferShip`/`canOfferEvent` e `sales.orders.manage`; após expedir, atendimento "Expedido" e primeiro evento; após "Entregue", sem "Acrescentar evento"

### Implementação

- [X] T043 [P] [US3] Criar `frontend/src/orders/domain/shipmentDraft.ts` (data-model.md `ShipDraft.carrier`, `ShipDraft.trackingCode`, `ShipDraft.shippedAt`, `EventDraft.kind`, `EventDraft.occurredAt`, `EventDraft.description`, `EventDraft.carrier`, `EventDraft.trackingCode`) e `frontend/src/orders/domain/shipmentIntent.ts` (data-model.md `ShipmentIntent.key`, `ShipmentIntent.request`) (T038, T039)
- [X] T044 [US3] Acrescentar `shipOrder`, `appendShipmentEvent` e `issueOrderIdempotencyKey` (thunk próprio do módulo que devolve `extra.newIdempotencyKey()`, sem importar de `inventory/`) em `frontend/src/orders/application/orderThunks.ts` e os casos em `frontend/src/orders/state/ordersSlice.ts` (T040)
- [X] T045 [P] [US3] Criar `frontend/src/orders/ui/ShipOrderDialog.tsx` e `frontend/src/orders/ui/ShipmentEventDialog.tsx`, com a intenção em estado local e mensagens em `frontend/src/orders/ui/orderMessages.ts` (T041)
- [X] T046 [US3] Ligar expedir e evento em `frontend/src/orders/ui/OrderDetailScreen.tsx` e `frontend/src/orders/ui/ShipmentSection.tsx` (T042)

**Checkpoint**: jornada confirmar → expedir → entregue completa

---

## Phase 6: User Story 4 - Ir do aviso e do estoque ao pedido (Priority: P2)

**Goal**: sino de avisos de pedido no cabeçalho e link "Venda" → pedido no histórico do estoque

**Independent Test**: com fakes, o sino mostra o contador, lista os avisos e leva ao pedido marcando como lido; o histórico liga a venda ao pedido só para quem lê pedidos

### Testes (escrever primeiro, confirmar a falha)

- [X] T047 [P] [US4] Testes de `frontend/src/notifications/domain/notification.test.ts`: `toOrderNotices` mantém só `sales.order_placed`/`sales.order_cancelled` com `resource_type = 'order'`; `orderNumberFrom` extrai `#N` e devolve `null` sem número; `noticeTitle`; `unreadBadge` ('' para 0, 'N', '99+') (data-model.md `OrderNotice.type`, `OrderNotice.orderNumber`, `OrderNotice.readAt`)
- [X] T048 [P] [US4] Testes do gateway em `frontend/src/notifications/infrastructure/httpNotificationsGateway.test.ts` conforme contracts/notifications-gateway.md: query `unread`/`limit`; array validado; enum desconhecido → `unexpected`; `PUT …/read`; `400/404` → `not_found`; `401/403/422/503` mapeados; `429` com `retryAfterSeconds`; `TypeError` → `network`
- [X] T049 [P] [US4] Fake `frontend/src/notifications/application/testing/fakeNotificationsGateway.ts` e testes de thunks/slice/selectors em `frontend/src/notifications/application/notificationThunks.test.ts`, `frontend/src/notifications/state/notificationsSlice.test.ts` e `frontend/src/notifications/state/notificationsSelectors.test.ts`: contador com `unread=true&limit=100`, lista com `limit=20`; `markNoticeRead` atualiza `readAt` e decrementa sem passar de 0; troca de loja e fim de sessão zeram; respostas descartadas após troca; `selectCanReadNotifications` por `notifications.read`
- [X] T050 [P] [US4] Testes de `frontend/src/notifications/ui/NotificationBell.test.tsx`: oculto sem `notifications.read`; contador com texto acessível; abrir carrega a lista; carregando, erro com "Tentar de novo" e vazio; com `sales.orders.read`, o aviso é link para `/pedidos/{id}` e clicar marca como lido; sem a permissão, botão que só marca como lido; Escape fecha e devolve o foco; navegação respeita `UnsavedChanges`; falha do sino não afeta o resto do cabeçalho
- [X] T051 [P] [US4] Estender `frontend/src/inventory/infrastructure/httpStockGateway.test.ts` (`reference` `sales_order` → `orderId`; `null`/ausente/outro tipo → `null`, movimento válido) e `frontend/src/inventory/ui/StockMovementsTable.test.tsx` (link "Venda" para `/pedidos/{id}` com `canReadOrders`; texto sem link sem a permissão ou sem `orderId`) (data-model.md `StockMovement.orderId`)
- [X] T052 [P] [US4] Estender `frontend/src/identity/ui/AdminShell` com teste (arquivo existente de testes do shell ou novo `frontend/src/identity/ui/AdminShell.notifications.test.tsx`): o sino aparece no cabeçalho e o contador é carregado quando a loja ativa fica pronta

### Implementação

- [X] T053 [P] [US4] Criar `frontend/src/notifications/domain/notification.ts` com data-model.md `OrderNotice.type`, `OrderNotice.orderNumber`, `OrderNotice.readAt`, `NOTICE_LIST_LIMIT` e `UNREAD_LIMIT` (T047)
- [X] T054 [US4] Criar `frontend/src/notifications/application/ports.ts` e `frontend/src/notifications/infrastructure/httpNotificationsGateway.ts` sobre `frontend/src/api/generated/notifications.ts` (T048)
- [X] T055 [US4] Criar `frontend/src/notifications/application/notificationThunks.ts`, `frontend/src/notifications/state/notificationsSlice.ts`, `frontend/src/notifications/state/notificationsSelectors.ts` e registrar slice e `notificationsGateway` em `frontend/src/store/store.ts` (T049)
- [X] T056 [US4] Criar `frontend/src/notifications/ui/NotificationBell.tsx` e montá-lo no cabeçalho de `frontend/src/identity/ui/AdminShell.tsx` (T050, T052)
- [X] T057 [US4] Acrescentar data-model.md `StockMovement.orderId` em `frontend/src/inventory/domain/stock.ts` e a leitura de `reference` em `frontend/src/inventory/infrastructure/httpStockGateway.ts`; link em `frontend/src/inventory/ui/StockMovementsTable.tsx` com `canReadOrders` vindo de `frontend/src/inventory/ui/VariantStockScreen.tsx` (selector `selectCanReadOrders`) (T051)

**Checkpoint**: todas as histórias funcionam

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T058 [P] Teste transversal em `frontend/src/orders/ui/rolePermissions.test.tsx`: por papel (owner, administrator, customer_manager, auditor, catalog_manager, inventory_manager), menu "Pedidos", acesso à lista, botões de ação, sino e link "Venda", conforme a tabela de permissões de `docs/frontend_simplificacao.md`
- [X] T059 [P] Conferir tela pequena (360 px) na lista, no detalhe, nos diálogos e no sino: sem largura fixa que transborde; tabelas viram cartões com `data-label`
- [X] T060 Rodar os gates de `quickstart.md` (seção Automatizado) a partir de `frontend/`: `npm ci`, `npm run lint`, `npm run format:check` (apagar `frontend/.vitest/` antes, se existir), `npm test`, `npm run api:generate`, `git ls-files --error-unmatch …` (incluindo `notifications.ts`, que precisa estar no índice: `git add frontend/src/api/generated/notifications.ts`, sem commit), `git diff --exit-code -- src/api/generated`, `npm run build`; corrigir o que falhar
- [X] T061 Executar o roteiro manual de `quickstart.md` (passos 1 a 18) com o backend local e registrar o resultado de cada passo; se o ambiente estiver indisponível, registrar o bloqueio
- [X] T062 Atualizar `docs/frontend_admin_plano.md`: linha da etapa 21 como "(concluída)" só se T060 e T061 passarem, e seção "Evidências da etapa 21" com gates, roteiro, decisões de `specs/016-pedidos/decisoes-autonomas.md` e pendências

---

## Dependencies & Execution Order

- **Setup (T001–T002)** → **Foundational (T003–T019)** → histórias.
- **US1 (T020–T029)** é a base visual de US2 e US3 (`OrderDetailScreen`); US2 e US3 podem seguir em
  paralelo depois de T029, mas tocam `OrderDetailScreen.tsx`, `orderThunks.ts`, `ordersSlice.ts` e
  `orderMessages.ts` — fazer em sequência para evitar conflito.
- **US4 (T047–T057)** depende só da fase 2 (rotas e selectors de pedidos); pode seguir em paralelo
  a US2/US3.
- **Polish (T058–T062)** depois de todas as histórias.
- Dentro de cada fase: testes antes da implementação correspondente (indicada entre parênteses).

## Parallel Example: User Story 1

```text
T020 orderFilters.test.ts   |  T021 orderThunks.test.ts  |  T022 OrdersScreen.test.tsx  |  T023 OrderDetailScreen.test.tsx
depois: T024 → T025 → (T026 ∥ T028) → T027 → T029
```

## Parallel Example: User Story 4

```text
T047 notification.test.ts | T048 httpNotificationsGateway.test.ts | T049 fake + thunks/slice | T050 NotificationBell.test.tsx | T051 estoque
depois: T053 → T054 → T055 → T056; T057 em paralelo
```

## Implementation Strategy

1. **MVP**: Setup + Foundational + US1 (ver os pedidos) — validar com o fake.
2. US2 (confirmar/cancelar) → US3 (expedir/rastreio): a jornada da venda completa.
3. US4 (sino e ligação do estoque).
4. Polish: papéis, tela pequena, gates, roteiro manual e evidências no plano.

## Phase 8: Convergence

- [X] T063 CRITICAL Respeitar o `Retry-After` de um `429` nas leituras de avisos: o sino desabilita "Tentar de novo" e não relê ao ser reaberto enquanto durar a espera (teste antes em `notifications/ui/NotificationBell.test.tsx`; carimbo do prazo nos thunks e no slice `notifications`) per Constitution V (partial)
