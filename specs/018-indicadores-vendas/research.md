# Research: Indicadores de vendas (etapa 23)

Nenhum item do Technical Context ficou como NEEDS CLARIFICATION. As decisões abaixo fixam como o
desenho reaproveita o que já existe.

## R1 — Fronteira de domínio: `frontend/src/salesMetrics`

- **Decision**: novo módulo `salesMetrics/` (domain, application, infrastructure, state, ui), com
  porta própria `SalesMetricsGateway` e dependência `salesMetricsGateway` no store.
- **Rationale**: no backend os indicadores são uma leitura do contexto Sales (ADR-035), mas não
  operam pedidos; uma porta separada mantém `OrdersGateway` com uma responsabilidade (SOLID) e não
  altera os fakes e testes dos pedidos. Reaproveita do domínio de pedidos só os estados
  (`ORDER_STATUSES`, `OrderStatus`) e os rótulos (`ORDER_STATUS_LABELS`).
- **Alternatives**: acrescentar `getSalesMetrics` ao `OrdersGateway` (obrigaria a mexer no fake e
  nos testes da etapa 21); colocar tudo em `orders/` (mistura leitura analítica com operação).

## R2 — Estado: slice `salesMetrics` mínimo

- **Decision**: slice `salesMetrics` com `{ key, data }` (a última consulta bem-sucedida e a chave
  `de|ate|produtos` que a produziu), zerado em `tenantContextReset` e `sessionEnded`. O thunk
  `loadSalesMetrics` é criado com `gatewayThunks` (descarte por versão de contexto, `403` via
  `settle`, `retryUntil` do `429`); a tela usa `useLoad` e é remontada com `key={contextVersion}`,
  como `BannersScreen`.
- **Rationale**: é o padrão dos domínios da Parte 2 (conteúdo, frete, pedidos): dados lidos ficam
  num slice por domínio, o que torna o isolamento de loja testável como reducer puro. Só a tela de
  indicadores lê o slice; o período e a quantidade de produtos ficam no endereço, não no store.
- **Alternatives**: estado local no componente (exigiria um segundo mecanismo de carga e descarte,
  diferente de `useLoad`); RTK Query (não adotado, ADR-013).

## R3 — Período e endereço

- **Decision**: parâmetros `de`, `ate` (datas `AAAA-MM-DD`) e `produtos` (inteiro 1–50). Função
  pura `parseMetricsParams(search, today)` em `salesMetrics/domain/metricsQuery.ts`, usando
  `parseReportDate`, `defaultReportPeriod` e `validateReportPeriod` de
  `shared/domain/reportPeriod.ts`. Datas ausentes ou mal formadas → período padrão; `produtos`
  ausente ou fora de 1–50 → 10; qualquer valor substituído marca `normalized` e a tela faz
  `router.replace` com o endereço normalizado. Período bem formado mas recusado (invertido ou
  maior que 366 dias) não consulta e mostra o erro do formulário. `metricsSearch(...)` monta o
  endereço, omitindo `produtos=10`.
- **Rationale**: `useReportQuery` carrega `variante`, `produto` e `pagina`, que não existem aqui, e
  usa a data UTC; uma função pura própria é mais simples, testável sem React e usa a data da loja.
- **Alternatives**: reutilizar `useReportQuery` (parâmetros e normalizações alheios).

## R4 — "Hoje" no fuso da loja

- **Decision**: nova função pura `storeDate(instantMs, timeZone)` em `shared/domain/storeTime.ts`
  (via `Intl.DateTimeFormat('en-CA', { timeZone, year, month, day })` → `AAAA-MM-DD`), chamada com
  `STORE_TIME_ZONE` e o `clock` do store; o período padrão é `defaultReportPeriod(storeDate(...))`
  (últimos 30 dias inclusivos, clarify).
- **Rationale**: o contrato de identidade não expõe o fuso da loja (mesma premissa da etapa 21); o
  backend conta os dias no fuso dele e devolve `timezone`, que o painel exibe (FR-010).
- **Alternatives**: data UTC (erra o dia entre 21h e 0h em São Paulo).

## R5 — Gateway e validação estrita

- **Decision**: `createHttpSalesMetricsGateway` com `createAuthorizedClient` e `attempt` de
  `catalog/infrastructure/catalogHttp.ts`; erros `{ ...COMMON_ERRORS, 422: 'validation' }` (o
  `429` é tratado pelo `COMMON_ERRORS`/`parseRetryAfter`, como na etapa 21, embora o contrato não o
  liste). A resposta é validada campo a campo: `from`, `to`, `timezone` texto; `currency === 'BRL'`;
  inteiros não negativos para `orders` e `units`; `Money` com `^[0-9]+\.[0-9]{2}$`;
  `average_order_value` `Money` ou `null`; `by_status` com exatamente os quatro estados conhecidos,
  sem repetição; `daily` com datas válidas; `top_products` com `product_id` UUID ou `null` e
  `product_name` texto. Qualquer desvio → `{ kind: 'unexpected' }` e nada é exibido (FR-014).
- **Rationale**: mesmo critério das etapas 19–22; o painel nunca mostra números parciais.

## R6 — Dinheiro e barras sem ponto flutuante

- **Decision**: os valores são exibidos com `formatMoney` (`shared/domain/decimalDisplay.ts`), que
  só reformata o texto. A largura das barras vem de `dailyBarWidths(daily)` em
  `salesMetrics/domain/dailyBars.ts`: cada `total` vira centavos `BigInt` (remove o ponto do texto
  validado), o maior define 100 % e cada largura é `cents * 100n / max` (inteiro 0–100, truncado);
  com máximo zero, todas 0. A proporção não é exibida como número nem enviada.
- **Rationale**: Princípio V (nada de `number` sobre dinheiro); o resultado é só um percentual de
  desenho. `BigInt` evita qualquer limite de inteiro seguro.
- **Alternatives**: `parseFloat` (proibido); barras por quantidade de vendas (contraria o clarify).

## R7 — Desenho das barras

- **Decision**: cada linha da tabela diária tem uma célula com um trilho (`bg-brand-soft`) e uma
  barra interna (`bg-brand`) com `style={{ width: \`${n}%\` }}` e `aria-hidden="true"`. A largura é
  um dado, não um estilo reutilizável, por isso usa `style` (como `SortableList`), sem valores
  arbitrários de classe. Em tela pequena, a tabela tem colunas Data, Vendas, Total e a barra numa
  coluna que encolhe (`w-full` com `min-w-0`); a página não rola na horizontal (o contêiner da
  tabela usa `overflow-x-auto` só como proteção).
- **Rationale**: sem dependência nova (Princípio VII); tabela acessível é a informação (clarify).

## R8 — Textos e termos proibidos

- **Decision**: rótulos fixos em `salesMetrics/ui/metricsText.ts`: "Vendas (pedidos confirmados)",
  "Total das vendas", "Subtotal dos itens", "Descontos", "Frete dos pedidos", "Ticket médio", "Sem vendas no período", "Pedidos por estado", "Evolução
  diária", "Produtos mais vendidos", "Unidades", "Valor dos itens". Aviso fixo: "Venda é pedido
  confirmado, expedido ou não. O dia do pedido é o da criação. O pagamento é feito fora da
  plataforma: estes números não indicam dinheiro recebido." Um teste percorre o texto renderizado
  do painel (com dados e vazio) e falha se aparecer qualquer termo proibido de FR-009, procurado
  como palavra inteira e sem diferenciar maiúsculas:

  ```text
  /\b(recebid[oa]s?|pag[oa]s?|faturad[oa]s?|faturamento|receitas?|arrecadad[oa]s?|arrecadação|lucros?)\b/i
  ```

  A frase do aviso é removida antes da busca e verificada separadamente. "Pagamento" (em "Aguardando pagamento", rótulo
  obrigatório de FR-006, e no aviso) não é termo proibido: indica o estado, não um recebimento.
- **Rationale**: SC-002 precisa de uma verificação que possa falhar.
- **Nota**: "recebido" aparece só na negação do aviso ("não indicam dinheiro recebido"); o teste
  remove essa frase antes de procurar os termos.

## R9 — Mensagens de erro

- **Decision**: `metricsErrorMessage(error, waiting)`: `forbidden` → `AccessDenied` (o `settle` já
  relê as permissões); `validation` → "O período foi recusado pelo servidor. Confira as datas."
  no formulário, mantendo as datas; `unavailable` com `retryAfterSeconds` → "Muitas requisições.
  Tente de novo em N s." com o botão desabilitado pela contagem (`useLoad.waiting`); `unavailable`
  sem espera → "Serviço indisponível. Tente de novo."; `network` → "Não foi possível conectar ao
  servidor. Tente de novo."; demais → "Ocorreu um erro inesperado.". `401` segue o fluxo de sessão
  existente (renovação e volta ao login).

## R10 — Link do produto

- **Decision**: com `product_id` e `catalog.products.read` (`selectCanReadProducts`), o nome é um
  link para `${PRODUCTS_PATH}/${id}`; senão, texto. O painel não consulta o catálogo para saber se
  o produto existe: um produto arquivado continua com id e a página do produto trata o `404`.

## R11 — Quantidade de produtos mais vendidos

- **Decision**: `select` "Produtos na lista" com 5, 10, 20 e 50; um valor válido do endereço fora
  dessa lista (por exemplo, 7) é acrescentado como opção para não ser perdido. Mudar o valor faz
  `router.push` com o novo endereço (mesmo período).
- **Rationale**: atende 1–50 sem um campo numérico com validação própria.

## R12 — Navegação

- **Decision**: área `{ id: 'salesMetrics', label: 'Indicadores', href: '/indicadores',
  requiredPermission: 'sales.orders.read' }` logo após "Pedidos" em `ADMIN_AREAS`; ícone
  `ChartColumn` (lucide-react, já instalado; exportado na versão do lockfile) em `AREA_ICONS`.
  Rota `app/(painel)/indicadores/page.tsx` com
  `Suspense` (por `useSearchParams`), como `/pedidos`.
