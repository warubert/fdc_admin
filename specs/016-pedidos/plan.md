# Implementation Plan: Pedidos

**Branch**: `main` (sem branch dedicada; nenhuma foi solicitada) | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/016-pedidos/spec.md`

## Summary

Etapa 21 do plano do Admin, sobre o contrato de pedidos já gerado na etapa 19
(`src/api/generated/orders.ts`) e o contrato de avisos, que passa a ser gerado agora
(`src/api/generated/notifications.ts`). Nenhum contrato muda.

1. **Área "Pedidos"** (`/pedidos`, menu com `sales.orders.read`): lista paginada (25) com filtros
   no endereço (estado, atendimento, período, número, cliente), três estados lado a lado.
2. **Detalhe** (`/pedidos/{id}`): itens, totais, cupom, contato, endereço, frete, expedição e
   eventos; ações em diálogos para quem tem `sales.orders.manage`: confirmar (sem registrar
   pagamento), cancelar com motivo, expedir e acrescentar evento — os dois últimos com
   `Idempotency-Key` gerada por intenção e reutilizada no reenvio; mensagens próprias para cada
   `409` e para `422`, `404`, `403`, `429` e `503`; "Ver pedidos deste cliente".
3. **Sino de avisos de pedido** no cabeçalho (`notifications.read`): contador de não lidos, lista
   e ligação ao detalhe, marcando como lido.
4. **Histórico do estoque**: "Venda" liga ao pedido pela `reference` (para quem lê pedidos).
5. Rótulos das permissões de pedidos na "Equipe"; evidências da etapa 21 no plano do Admin.

## Technical Context

**Language/Version**: TypeScript (strict) com Node conforme `.nvmrc`

**Primary Dependencies**: Next.js (App Router; versão do lockfile, consultar
`node_modules/next/dist/docs/` antes de criar rotas dinâmicas), React, Redux Toolkit +
react-redux, openapi-fetch + openapi-typescript, Tailwind CSS v4, lucide-react. Nenhuma
dependência nova.

**Storage**: somente memória (slices `orders` e `notifications`); nada persistido no navegador.

**Testing**: Vitest + Testing Library (jsdom), fakes de gateway em `application/testing/`,
`renderWithStore`; validação manual no navegador com o backend local (FR-030).

**Target Platform**: navegador (painel em `http://localhost:5173`, API em `http://localhost:3000`).

**Project Type**: aplicação web (frontend; backend em repositório irmão).

**Performance Goals**: uma requisição por consulta e por mutação; o detalhe é relido só depois de
expedir/evento e de `409` de estado; o sino faz no máximo duas leituras ao entrar na loja.

**Constraints**: backend como autoridade; status não documentados → `unexpected` (exceto `429`,
research R7); mutações nunca repetidas automaticamente; dinheiro como texto decimal exato, sem
cálculo no cliente; nenhum texto afirma pagamento; troca de loja descarta dados e respostas
pendentes; tela de 360 px sem rolagem horizontal; Tailwind só com tokens e módulos de estilos.

**Scale/Scope**: 6 rotas de pedidos + 2 de avisos; até 50 itens e 200 eventos por pedido; 2
páginas novas, 4 diálogos, 1 componente no cabeçalho, 1 alteração no histórico do estoque.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princípio | Avaliação |
| --- | --- |
| I. Backend como autoridade | ✅ Permissões só orientam (menu, botões, sino, link do estoque); `canOffer*` só orientam e o `409` decide; totais exibidos como vêm; `403` recarrega permissões via `settle`; nenhum `tenant_id` enviado. |
| II. Contratos OpenAPI | ✅ Rotas e tipos de `openapi-admin-orders.yaml` e `openapi-admin-notifications.yaml` (novo no `api:generate`, R2); validação estrita das respostas. Lacunas registradas: contrato de pedidos sem `429` (R7), avisos sem total nem filtro por tipo e com texto em inglês (R10). |
| III. Isolamento de tenant | ✅ Slices zeram em `tenantContextReset`/`sessionEnded`; thunks descartam respostas de outra versão de contexto; diálogos fecham e intenções são descartadas na troca. |
| IV. Credenciais e dados | ✅ Contato e endereço só no detalhe; nada em log; filtro de cliente só com UUID no endereço; nada em storage. |
| V. Integridade | ✅ Dinheiro como texto; `Idempotency-Key` por intenção, reutilizada com os mesmos dados (R6); sem repetição automática; `429` respeita `Retry-After`; `409/422/503` sem perder o formulário; pedido, pagamento e atendimento distintos no estado e na tela. |
| VI. Testes primeiro | ✅ Tarefas de teste antes de cada implementação (domínio, gateway, slice/selectors, thunks, UI); cobre permissões por papel, troca de loja, erros, carregamento e listas vazias; validação manual com backend local. |
| VII. Escopo incremental | ✅ Só a etapa 21; indicadores (23) e vitrine (22) não antecipados; sino restrito a avisos de pedido (clarify). |
| VIII. Práticas de design | ✅ Domínio puro (`orders/domain`, `notifications/domain`, `shared/domain/storeTime`), portas + gateways HTTP, thunks fora dos reducers, reducers/selectors testados primeiro, componentes de apresentação; estado dos diálogos local. |

Resultado: sem violações. Reavaliado após a Fase 1: sem mudanças.

## Project Structure

### Documentation (this feature)

```text
specs/016-pedidos/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── orders-gateway.md
│   ├── notifications-gateway.md
│   └── ui-routes.md
├── decisoes-autonomas.md
├── checklists/requirements.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
frontend/
├── package.json                               # api:generate + notifications.ts (R2)
├── AGENTS.md                                  # lista do git ls-files + notifications.ts
└── src/
    ├── api/generated/notifications.ts         # gerado (não editar)
    ├── app/(painel)/pedidos/page.tsx          # monta OrdersScreen (Suspense por useSearchParams)
    ├── app/(painel)/pedidos/[pedidoId]/page.tsx   # monta OrderDetailScreen
    ├── identity/domain/navigation.ts          # + área "Pedidos" (sales.orders.read)
    ├── identity/ui/AdminShell.tsx             # + ícone; + <NotificationBell /> no cabeçalho
    ├── store/store.ts                         # + ordersSlice, notificationsSlice, gateways, Deps
    ├── team/domain/permissionLabels.ts        # + "Ver pedidos", "Gerir pedidos" (R12)
    ├── shared/domain/storeTime.ts             # STORE_TIME_ZONE, formatação e conversão (R4)
    ├── inventory/domain/stock.ts              # StockMovement.orderId (R11)
    ├── inventory/domain/stockFormat.ts        # reexporta STORE_TIME_ZONE
    ├── inventory/infrastructure/httpStockGateway.ts   # lê reference
    ├── inventory/ui/StockMovementsTable.tsx   # link "Venda" → pedido (canReadOrders)
    ├── inventory/ui/VariantStockScreen.tsx    # passa canReadOrders
    ├── orders/
    │   ├── domain/order.ts                    # tipos (data-model)
    │   ├── domain/orderLabels.ts              # rótulos pt-BR
    │   ├── domain/orderFilters.ts             # endereço ↔ filtros, validação, query
    │   ├── domain/orderActions.ts             # canOffer*
    │   ├── domain/cancelDraft.ts
    │   ├── domain/shipmentDraft.ts
    │   ├── domain/shipmentIntent.ts
    │   ├── application/ports.ts               # OrdersGateway, OrdersDeps
    │   ├── application/orderThunks.ts         # loadOrders, loadOrder, confirmOrder, cancelOrder, shipOrder, appendShipmentEvent
    │   ├── application/testing/fakeOrdersGateway.ts
    │   ├── infrastructure/httpOrdersGateway.ts
    │   ├── state/ordersSlice.ts
    │   ├── state/ordersSelectors.ts
    │   └── ui/
    │       ├── OrdersScreen.tsx               # /pedidos
    │       ├── OrderFiltersForm.tsx
    │       ├── OrderList.tsx
    │       ├── OrderDetailScreen.tsx          # /pedidos/[pedidoId]
    │       ├── OrderItemsTable.tsx
    │       ├── ShipmentSection.tsx
    │       ├── OrderStatusBadges.tsx
    │       ├── ConfirmOrderDialog.tsx
    │       ├── CancelOrderDialog.tsx
    │       ├── ShipOrderDialog.tsx
    │       ├── ShipmentEventDialog.tsx
    │       ├── orderMessages.ts
    │       ├── orderRoute.ts                  # ORDERS_PATH = '/pedidos', orderPath(id)
    │       ├── orderStyles.ts
    │       └── testing/renderOrders.tsx
    └── notifications/
        ├── domain/notification.ts
        ├── application/ports.ts
        ├── application/notificationThunks.ts  # loadUnreadOrderNotices, loadOrderNotices, markNoticeRead
        ├── application/testing/fakeNotificationsGateway.ts
        ├── infrastructure/httpNotificationsGateway.ts
        ├── state/notificationsSlice.ts
        ├── state/notificationsSelectors.ts
        └── ui/NotificationBell.tsx
.github/workflows/frontend.yml                 # git ls-files + notifications.ts
docs/frontend_admin_plano.md                   # etapa 21 concluída + evidências (após o aceite)
```

**Structure Decision**: dois módulos de domínio novos (R1), reaproveitando
`catalogThunkCreator`/`settle`/`DISCARDED`, `catalog/infrastructure/catalogHttp.ts` (`attempt`,
`errorCode`, `isRecord`, `COMMON_ERRORS`), `catalog/domain/listPagination.ts`, `formatMoney`,
`formatDateText`, `parseRetryAfter`, `Dialog`, `AccessDenied`, `UnsavedChanges`, a fábrica
`newIdempotencyKey` do store e os módulos de estilos existentes.

## Complexity Tracking

Sem violações a justificar.
