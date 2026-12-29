# Research: Pedidos (etapa 21)

Cada item: **Decisão**, **Racional**, **Alternativas**.

## R1. Módulos de domínio

- **Decisão**: dois módulos novos no padrão de `storefront/` e `shipping/`: `src/orders/` (lista,
  detalhe, ações, expedição) e `src/notifications/` (sino de avisos de pedido). Ligação do estoque
  fica em `src/inventory/` (campo novo no movimento e link na tabela).
- **Racional**: DDD do Princípio VIII (Sales e Notifications são contextos distintos no backend,
  ADR-035/ADR-010); cada módulo tem slice, porta e gateway próprios, como os anteriores.
- **Alternativas**: avisos dentro de `orders/` (rejeitado: o inbox tem outros tipos de evento e
  ganhará telas próprias depois); um módulo `sales/` genérico (rejeitado: indicadores são da etapa
  23).

## R2. Tipos gerados de avisos

- **Decisão**: incluir `openapi-typescript ../docs/openapi-admin-notifications.yaml -o
  src/api/generated/notifications.ts` no `api:generate`, e acrescentar o arquivo à verificação
  `git ls-files --error-unmatch` do workflow `.github/workflows/frontend.yml` e de
  `frontend/AGENTS.md`. O contrato não muda.
- **Racional**: Princípio II (todo acesso à API pelo cliente tipado gerado); o contrato v1.2.0 já
  está versionado em `docs/`.
- **Alternativas**: tipar à mão (proibido pelo Princípio II).

## R3. Paginação e filtros da lista

- **Decisão**: 25 pedidos por página (`limit=25`, `offset=(página−1)·25`); o contrato não traz
  total, então "próxima página" usa `hasNextPage` de `catalog/domain/listPagination.ts` e o limite de
  deslocamento 10 000 (`isBeyondOffsetLimit`). Filtros e página no endereço: `estado`,
  `atendimento`, `de`, `ate`, `numero`, `cliente`, `pagina`. Valores inválidos no endereço são
  ignorados e o endereço é normalizado (padrão de `parsePageParam`). Mudar um filtro volta à página
  1. O formulário de filtros aplica ao enviar ("Filtrar") e tem "Limpar".
- **Racional**: mesmo padrão das listas do painel (`/vitrine`, `/produtos`); recarregar mantém o
  resultado (aceite US1-2).
- **Alternativas**: filtrar a cada tecla (mais requisições e respostas fora de ordem); 50 por
  página (o padrão das listas do catálogo é 25).

## R4. Datas, fuso e instantes enviados

- **Decisão**: exibição de instantes RFC 3339 com `Intl.DateTimeFormat('pt-BR', { timeZone:
  STORE_TIME_ZONE })`. `STORE_TIME_ZONE` (`America/Sao_Paulo`) passa para
  `shared/domain/storeTime.ts` e `inventory/domain/stockFormat.ts` o reexporta (sem mudar o
  comportamento do estoque). Datas sem hora (janela de entrega) usam `formatDateText` (sem
  conversão). Os campos de instante dos diálogos (`<input type="datetime-local">`) são lidos como
  hora local da loja e convertidos para segundos Unix por função pura
  `storeLocalToUnixSeconds(text, timeZone)` (offset calculado com `Intl`, sem biblioteca). O valor
  inicial é o instante atual (relógio injetado `clock.now`).
- **Racional**: constituição (datas em UTC, conversão só na apresentação); o fuso já usado no
  estoque; nenhuma dependência nova (Princípio VII).
- **Alternativas**: fuso do navegador (diverge do fuso da loja usado pelos filtros); biblioteca de
  datas (dependência nova sem necessidade).

## R5. Validação local dos instantes

- **Decisão**: o diálogo recusa antes do envio: instante inválido, futuro (maior que `clock.now`),
  na expedição anterior a `confirmed_at` e no evento anterior ao `occurred_at` do último evento. O
  `422` do servidor continua tratado como erro de validação genérico no diálogo.
- **Racional**: o `422` do contrato não indica o campo; a checagem local dá mensagem no campo e o
  servidor continua a autoridade (Princípio I).
- **Alternativas**: só o servidor (mensagem sem campo).

## R6. Idempotência de expedir e de acrescentar evento

- **Decisão**: cada diálogo guarda, em estado local, a intenção `{ key, request }` com o corpo
  normalizado (texto aparado, vazio → `null`, instante em segundos). `nextIntent(previous, request,
  newKey)` (função pura em `orders/domain/shipmentIntent.ts`, mesma regra de
  `inventory/domain/idempotency.ts`) reutiliza a chave quando o corpo é igual e gera uma nova
  quando difere. A chave vem de `newIdempotencyKey` do store (`issueIdempotencyKey`, já existente
  em `extra`). Nenhuma repetição automática; o gateway de mutações não repete após renovar a sessão.
  A intenção é descartada quando o diálogo fecha após sucesso. Com o diálogo aberto depois de um
  resultado incerto (rede), "Tentar de novo" reenvia a mesma intenção.
- **Racional**: Princípio V; mesmo desenho do ajuste de estoque.
- **Alternativas**: chave no slice (o estado é da interação, não compartilhado — ADR-013).

## R7. Erros

- **Decisão**: `OrderError = { kind: CatalogErrorKind; reason?: OrderErrorReason;
  retryAfterSeconds?: number }`, com `OrderErrorReason = 'order_transition_not_allowed' |
  'insufficient_stock' | 'shipment_closed' | 'idempotency_key_conflict'`. Mapa de status: `401
  unauthorized`, `403 forbidden`, `404 not_found`, `409 conflict` (com `reason` só quando o código
  é conhecido para a operação), `413` e `422 validation`, `503 unavailable`, rede `network`,
  qualquer outro `unexpected`. `429` vira `kind: 'unavailable'` com `retryAfterSeconds` lido por
  `parseRetryAfter` (de `identity/domain/rateLimit.ts`): o contrato não documenta `429`, mas a
  constituição (Princípio V) exige respeitar `Retry-After`; mensagens "Muitas requisições. Tente de
  novo em N s." e botões de envio bloqueados até lá.
- **Racional**: reaproveita `settle`/`catalogThunkCreator` (restrição `E extends { kind:
  CatalogErrorKind }`) sem alterar o tipo do catálogo.
- **Alternativas**: novo `kind` `rate_limited` (exigiria mudar `CatalogErrorKind` e todos os
  gateways — refatoração fora do escopo).

## R8. Depois das ações

- **Decisão**: confirmar e cancelar devolvem o `OrderDetail`, que substitui o detalhe. Expedir e
  acrescentar evento devolvem a `Shipment`: o slice a aplica ao detalhe e o thunk relê o pedido
  (para `fulfillment_status`). `409 order_transition_not_allowed` e `409 shipment_closed` relêem o
  detalhe e mantêm a mensagem; `409 insufficient_stock` e `409 idempotency_key_conflict` só mostram
  a mensagem (nada mudou). Resultado incerto (`network`) de confirmar/cancelar: relê o detalhe e
  avisa "Não foi possível confirmar o resultado; o pedido foi atualizado." Nunca repete a ação.
- **Racional**: FR-015, FR-020; o servidor é a autoridade sobre o estado.

## R9. O que a tela oferece

- **Decisão**: funções puras em `orders/domain/orderActions.ts` (só orientam):
  `canOfferConfirm` = `status === 'awaiting_payment'`; `canOfferCancel` = aguardando, ou confirmado
  com `fulfillment_status === 'unfulfilled'` e sem expedição; `canOfferShip` = confirmado sem
  expedição; `canOfferEvent` = expedição com situação diferente de `delivered`/`returned` e menos
  de 200 eventos. Todas exigem `sales.orders.manage` (selector).
- **Racional**: ADR-035; Princípio I (o `409` decide).

## R10. Sino de avisos

- **Decisão**: o sino aparece no cabeçalho do `AdminShell` para quem tem `notifications.read`.
  Duas leituras do contrato de avisos: (a) contador — `GET /admin/notifications?unread=true&
  limit=100`, filtrado no cliente para `sales.order_placed` e `sales.order_cancelled`; se a página
  vier cheia (100), o contador mostra "99+" quando passar de 99; (b) lista — ao abrir o sino,
  `GET /admin/notifications?limit=20`, filtrada para os mesmos tipos. O contador é lido quando a
  loja ativa fica pronta, ao abrir o sino e depois de marcar como lido; sem atualização periódica.
  Abrir um aviso: `PUT /admin/notifications/{id}/read` (idempotente) e, para quem tem
  `sales.orders.read`, navega para `/pedidos/{resource_id}` sem esperar a resposta. Falha ao marcar
  não bloqueia a navegação; o contador é relido. Título: "Pedido novo" ou "Pedido cancelado"; o
  número vem do texto do aviso pela expressão `#(\d+)` (o texto do servidor está em inglês e só
  traz o número, ADR-035); sem número reconhecível, mostra só o título. Data do aviso no fuso da
  loja. Os outros tipos de aviso ficam fora (clarify).
- **Racional**: clarify (sino com contador); o contrato não tem total nem filtro por tipo; o
  `PUT` é idempotente (pode ser repetido sem risco, mas não é repetido automaticamente).
- **Alternativas**: atualização periódica (não pedida; mais tráfego); exibir o texto em inglês do
  servidor (painel em português).

## R11. Ligação venda → pedido no histórico do estoque

- **Decisão**: `StockMovement` ganha `orderId: string | null`, lido de `reference` quando
  `reference.type === 'sales_order'` e `id` é texto; `reference` ausente, `null` ou de outro tipo →
  `null` (o movimento continua válido). `StockMovementsTable` recebe `canReadOrders` e, quando
  `orderId` existe e a permissão também, o motivo "Venda" vira link para `/pedidos/{orderId}`.
- **Racional**: etapa 19 adiou para cá; FR-023.

## R12. Rótulos de permissão

- **Decisão**: `team/domain/permissionLabels.ts` ganha `sales.orders.read` → "Ver pedidos" e
  `sales.orders.manage` → "Gerir pedidos".
- **Racional**: a página "Equipe" mostra rótulos das permissões; as de pedidos passam a ter tela.

## R13. Dados pessoais

- **Decisão**: contato e endereço só no detalhe; nenhum `console.*`; o filtro de cliente usa só o
  identificador (UUID) no endereço; a lista mostra o nome do contato (o contrato o devolve na lista
  e a permissão é a mesma do detalhe).
- **Racional**: Princípio IV, FR-022.
