# Research: Produção — ordens, execução e entregas

Decisões técnicas da etapa 13. Cada item: **Decisão**, **Racional**, **Alternativas**.

## R1 — Domínio `production` novo

- **Decisão**: criar `frontend/src/production/` com `domain/`, `application/`, `infrastructure/`,
  `state/` e `ui/`, no layout de `costing`, `valuation` e `engineering`.
- **Racional**: Production é um contexto próprio (ADR-023, arquitetura §5.11); Princípio VIII.
- **Alternativas**: estender `engineering` ou `inventory` (rejeitado: mistura contextos).

## R2 — Tipos gerados e gate da CI

- **Decisão**: `api:generate` passa a gerar `src/api/generated/production.ts` a partir de
  `docs/openapi-admin-production.yaml` v1.2.0 (contrato não muda); `git ls-files
  --error-unmatch` da CI (`.github/workflows/frontend.yml`) e a lista do `frontend/AGENTS.md`
  incluem `production.ts`. O arquivo gerado fica com `git add -N` (sem commit), como nas etapas 11 e
  12, até o usuário pedir commit.
- **Racional**: Princípio II; gate da CI.
- **Alternativas**: tipos escritos à mão (proibido).

## R3 — Rotas e navegação (clarify Q1 e Q4)

- **Decisão**: rotas novas em `frontend/src/app/(painel)/`:
  - `/producao` — lista geral de ordens (sem SKU), filtros `?estado=`, `?prazoDe=`, `?prazoAte=`,
    `?pagina=`.
  - `/produtos/[produtoId]/variantes/[varianteId]/producao` — ordens da variante (filtro
    `variant_id`), com SKU e ação "Nova ordem".
  - `/producao/[ordemId]` — resumo da ordem: dados, ações de estado, disponibilidade, materiais,
    reservas, pausas e operações.
  - `/producao/[ordemId]/apontamentos` — os cinco tipos de apontamento (seções por tipo, cada uma
    com lista paginada, ação de registrar e estorno).
  - `/producao/[ordemId]/materiais` — uso de materiais.
  - `/producao/[ordemId]/entregas` — entregas, estorno, conclusão declarada e encerramento.
  - Abertas a partir da variante, as páginas da ordem recebem `?produto={id}&variante={id}`, e a
    navegação entre subpáginas preserva esses parâmetros.
- Área "Produção" no menu (`ADMIN_AREAS`) com `requiredPermission: 'production.read'` e ícone em
  `AdminShell` (lucide `Factory`).
- `VariantTable` ganha a propriedade opcional `renderProduction` (coluna "Produção", link
  "Produção de {SKU}"), passada por `ProductVariantsSection` só com `production.read`, como
  `renderSpecification`/`renderCost`.
- Os parâmetros de busca são lidos em Client Component; antes de usar `useSearchParams`/`params`,
  o implementador consulta `node_modules/next/dist/docs/` (Next 16: `params` assíncrono nas
  páginas, `useSearchParams` exige `Suspense`), seguindo as páginas existentes.
- **Racional**: clarify (criar pela variante; página + subpáginas); telas curtas em 320 px.
- **Alternativas**: abas por parâmetro e página única (rejeitadas no clarify); rota da ordem
  aninhada à variante (rejeitada: a lista geral não conhece o produto).

## R4 — Identificação da variante (clarify Q1)

- **Decisão**: a lista da variante usa o SKU já carregado pelo contexto (`useVariantContext` de
  `engineering`). Nas páginas da ordem, se `?produto` e `?variante` existirem, forem UUIDs e
  `variante === order.variant_id`, o SKU vem de `loadProduct` + `locateVariant` (exige
  `catalog.products.read`); caso contrário a variante aparece como "Variante sem identificação"
  com a dica "Abra pela página do produto para ver o SKU", e o link de volta é `/producao`. A lista
  geral não mostra SKU nem consulta o catálogo.
- **Racional**: o contrato não traz SKU e o catálogo não consulta variante por id (plano, ponto 8).
- **Alternativas**: varrer o catálogo (rejeitado no clarify).

## R5 — Idempotência e repetição (clarify Q2)

- **Decisão**: `domain/productionIntent.ts` com `nextProductionIntent(previous, request, newKey)`,
  que compara o pedido normalizado campo a campo (valores primitivos) e reutiliza a chave só com
  pedido igual, como `valuationIntent`. A intenção vive no estado local do diálogo/formulário e é
  descartada ao fechar com sucesso. Usada em: criar ordem, consumo, perda, mão de obra, máquina,
  refugo, entrega e cada estorno (chave própria por apontamento). As transições (PUT de edição,
  atualizar especificação, planejar, liberar, cancelar, iniciar/pausar/retomar ordem e operação,
  concluir, encerrar) vão sem `Idempotency-Key`; o botão fica desabilitado durante o envio
  (`writing`), nada é repetido automaticamente (nem após `401`), e falha de rede numa transição
  mostra "Não foi possível confirmar o resultado" com "Recarregar ordem" e "Tentar de novo" (seguro:
  a API devolve o recurso quando a ordem já está no estado de destino, e o PUT confere `revision`).
- **Racional**: Princípio V; contrato; clarify.
- **Alternativas**: chave em todas as mutações (rejeitada no clarify).

## R6 — Erros

- **Decisão**: `domain/productionError.ts` com `ProductionError` (`kind`: `unauthorized`,
  `forbidden`, `not_found`, `validation`, `conflict` com `code`, `rate_limited` com `retryAfter`,
  `unavailable`, `network`, `unexpected`). `infrastructure/productionHttp.ts` mapeia status por
  operação e aceita como `code` de `409` só os documentados naquela operação (lista em
  [production-gateway.md](contracts/production-gateway.md)); outro código → `conflict` genérico.
  Mensagens em português em `ui/productionMessages.ts`; mensagens da API nunca são exibidas.
  `422` em campo conhecido não é mapeado por campo (o contrato não traz detalhes): mensagem geral
  "Dados recusados pela API" sem perder o formulário.
- **Racional**: Princípios II e IV; padrão de `costingHttp`.

## R7 — Decimais

- **Decisão**: entrada de quantidade de material e de horas com `parseDecimalInput`
  (`maxFractionDigits: 6`, `dotThreeDigits: 'ambiguous'`, como no estoque de materiais), recusando
  vazio, zero e negativo; envio do texto normalizado (`"1.5"`). Exibição de quantidades, minutos e
  horas com `formatDecimalText` de `materials` (sem arredondar). Quantidades de peças (ordem,
  refugo, entrega) são inteiras, validadas por regex `^\d+$` e limites 1..1.000.000, enviadas como
  número inteiro (o contrato as define `integer`). Nenhum `Number(`, `parseFloat`, `parseInt`,
  `toFixed` ou `Intl.NumberFormat` em `frontend/src/production` fora de testes. Quantidades
  inteiras de peças seguem o padrão de `inventory/domain/movementDraft.ts`: validar o texto com
  `^\d{1,7}$` e limites, e só então converter os dígitos validados com `+digits` (inteiro exato, sem
  decimais — peças não são dinheiro nem quantidade decimal).
- **Racional**: Princípio V. O contrato não limita casas das horas; seis casas mantêm o padrão
  das quantidades; o backend decide (`422`).
- **Alternativas**: duas casas para horas (sem base no contrato).

## R8 — Datas

- **Decisão**: prazo (`due_date`) e filtro de prazo como data civil (`AAAA-MM-DD`) pelo
  `<input type="date">`, exibidos com `formatDateText`. Data de trabalho: padrão = hoje no fuso da
  loja (`STORE_TIME_ZONE`), máximo = hoje em UTC (a API recusa data futura em UTC); não anterior ao
  início da ordem é validado pela API. Instantes (`created_at`, `recorded_at`, pausas) com
  `formatOccurredAt` de `inventory`. O relógio vem de `clock` (deps) para testes.
- **Racional**: Restrições técnicas (UTC na API, fuso só na apresentação).

## R9 — Estado (Redux)

- **Decisão**: dois slices, registrados em `store.ts`:
  - `productionOrders`: lista geral (`Loadable<OrdersPage>` com filtros), lista por variante
    (`Record<variantId, Loadable<OrdersPage>>`), ordens (`Record<orderId, Loadable<Order>>`),
    disponibilidade e uso de materiais por ordem, `writing` (transição em curso, por ordem).
  - `productionRecords`: páginas de apontamentos por `${orderId}:${tipo}` e de entregas por ordem.
  - Ambos voltam ao estado inicial em `tenantContextReset` e `sessionEnded`; respostas com
    `requestId` obsoleto ou descartadas (`settle`) são ignoradas.
  - Formulários, intenções e o índice de colaboradores ficam no estado local dos componentes.
- **Racional**: ADR-013, AGENTS.md (estado compartilhado entre telas da ordem: resumo e
  subpáginas usam a mesma ordem).
- **Alternativas**: um slice só (cresce demais); RTK Query (não adotado).

## R10 — Thunks e gateway

- **Decisão**: `application/productionThunk.ts` com fábrica `productionThunks<Deps>()` sobre
  `catalogThunkCreator`/`settle` (como `engineeringThunks`); `application/orderThunks.ts`
  (consultas e transições), `application/recordThunks.ts` (apontamentos, estornos, entregas,
  uso). Porta `ProductionGateway` em `application/ports.ts` (nunca lança; consultas recebem
  `signal` do `requestScope`). Implementação `infrastructure/httpProductionGateway.ts` com
  `productionDto.ts` (DTO → domínio, camelCase, validação de formato → `unexpected`).
- Após cada escrita bem-sucedida, recarregar o que mudou: transição → ordem (e disponibilidade se
  planejada/liberada); apontamento/estorno → lista do tipo + ordem (+ uso, se material);
  entrega/estorno/conclusão/encerramento → entregas + ordem.

## R11 — Índices de nomes

- **Decisão**: reutilizar `loadMaterialReferences`, `loadWorkCenterReferences`,
  `loadMachineReferences`, `loadMaterialUnits` e os selectors de `specificationReferences`
  (`selectReferenceLookup`, opções), disparados só com `materials.read` (materiais e unidades) e
  `resources.read` (centros e máquinas). Colaboradores: thunk `loadEmployeeReferences` em
  `production/application` (páginas de `employeeGateway.list` via `loadIndexPages`), só com
  `resources.employees.read`, resultado devolvido ao componente (estado local, não vai ao store,
  descartado ao sair da página) — dado pessoal (Princípio IV). Sem permissão ou sem item no índice:
  rótulos neutros "Material indisponível", "Centro indisponível", "Máquina indisponível",
  "Colaborador oculto" (sem permissão) / "Colaborador indisponível"; ids nunca aparecem.
- Opções dos formulários: consumo/perda listam materiais da ficha da ordem primeiro e depois os
  demais ativos (fora da ficha é permitido, ADR-023); máquina lista só as máquinas ativas do centro
  da operação escolhida; operação lista as operações da ordem (mão de obra/máquina: só iniciadas —
  `in_progress`, `paused`, `completed`; refugo: todas, opcional).

## R12 — Permissões

- **Decisão**: `domain/productionPermissions.ts`: `canReadProduction` (`production.read`),
  `canManageProduction` (`production.read` + `production.manage`). Ações de escrita só com
  `canManageProduction`; páginas e consultas só com `canReadProduction` (sem permissão:
  `AccessDenied`, nenhuma consulta). O formulário de mão de obra só aparece com
  `resources.employees.read` (sem ela: aviso "Sem permissão para ver colaboradores"); a lista de
  mão de obra mostra os apontamentos sem nome nesse caso.
- **Racional**: ADR-023 (owner/administrator/production_manager: ambas; auditor: leitura).

## R13 — Ações por estado (funções puras)

- **Decisão**: `domain/orderActions.ts`: `orderActions(status)` → conjunto de ações permitidas
  (`edit`, `refresh`, `plan`, `release`, `cancel`, `start`, `pause`, `resume`, `complete`,
  `close`, `record` (apontamentos/entregas), `reverse`) conforme a tabela do ADR-023;
  `operationActions(orderStatus, opStatus)` (`start` em `pending`, `pause`/`complete` em
  `in_progress`, `resume` em `paused`; só com ordem `in_progress`); `canQueryAvailability(status)`
  (planejada ou posterior, exceto cancelada). Rótulos de estado em português em
  `domain/productionFormat.ts` (Rascunho, Planejada, Liberada, Em produção, Pausada, Concluída,
  Encerrada, Cancelada; Pendente, Em andamento, Pausada, Concluída; tipo de material Matéria-prima
  / Embalagem).
- **Racional**: regras testáveis como tabela; a API continua a autoridade (`409`).

## R14 — Paginação

- **Decisão**: lista de ordens com `limit=25` e `offset=(página−1)×25` (≤ 10.000; páginas além
  disso não são oferecidas); apontamentos com `limit=50`; entregas com `limit=50` e `total`
  da resposta. `parsePageParam`/`pageOffset`/`hasNextPage` de `catalog`.

## R15 — Troca de loja e sessão

- **Decisão**: `useLeaveAfterTenantSwitch` nas páginas da ordem (volta a `/producao`) e na lista da
  variante (volta a `/produtos`); `requestScope` aborta consultas pendentes; slices limpos.

## R16 — Validação de formulários (domínio)

- **Decisão**: `domain/orderDraft.ts` (quantidade inteira 1..1.000.000, prazo opcional válido,
  observação `trim` 1..1.000 ou vazia → `null`; filtro de prazo invertido), `domain/recordDrafts.ts`
  (consumo, perda, mão de obra, máquina, refugo, entrega; motivos `trim` 1..500), e
  `domain/reasonDraft.ts` (cancelar, pausar, estornar, concluir — motivo obrigatório só quando
  `good_quantity < quantity` —, encerrar — nota opcional ≤ 500). O motivo do consumo é opcional no
  formulário; a API decide se é exigido (`reason_required`), e a mensagem destaca o campo.

## R17 — Confirmações

- **Decisão**: confirmar em diálogo liberar (reserva materiais), cancelar, encerrar, concluir e
  estornar; as demais transições são diretas, com botão desabilitado durante o envio.

## R18 — Estoque da variante (FR-021)

- **Decisão**: nenhuma mudança: `inventory/domain/stockFormat.ts` já rotula
  `production_output`/`production_output_reversal`, e a tela de estoque recarrega ao abrir. O
  quickstart confere o aceite com o backend local. A página de entregas tem link "Ver estoque da
  variante" quando produto e variante são conhecidos.
