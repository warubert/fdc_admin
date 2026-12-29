# Feature Specification: Indicadores de vendas

**Feature Branch**: `main` (sem branch dedicada; nenhuma branch foi solicitada)

**Created**: 2026-12-29

**Status**: Draft

**Input**: User description: "Etapa 23 do plano do Admin: painel com período (até 366 dias):
quantidade, total, ticket médio, pedidos por estado e produtos mais vendidos
(`GET /admin/sales/metrics`). Valores vêm do backend, sem cálculo no cliente; nenhum rótulo sugere
dinheiro recebido; período vazio é exibido sem erro."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (etapa 23; seção "Parte 2:
loja e vendas"; gate de entrega da Parte 2, que confere os indicadores na etapa 24),
[mudanças de API da Parte 2](../../docs/frontend_simplificacao.md#parte-2-loja-e-vendas) (linha
"Indicadores": `sales.orders.read`; tabela de permissões por papel),
[ADR-035](../../docs/decisions/ADR-035-operacao-de-pedidos-expedicao-e-indicadores.md) (seção
"Indicadores": dia do pedido, venda, total, ticket médio, estados, produtos; nenhum número significa
dinheiro recebido; sem custo nem margem), [contrato de pedidos](../../docs/openapi-admin-orders.yaml)
(v1.0.0; descrição "Indicators"; `GET /api/v1/admin/sales/metrics`; schema `SalesMetrics`),
[spec da etapa 21](../016-pedidos/spec.md) (rótulos dos estados do pedido, área "Pedidos"),
[constituição](../../.specify/memory/constitution.md) (v1.3.0; Princípios I a VIII; UX mínima;
datas em UTC convertidas só na apresentação), [frontend/AGENTS.md](../../frontend/AGENTS.md).

## Clarifications

### Session 2026-12-29

- Q: Onde fica o painel de indicadores no Admin? → A: Nova área "Indicadores" no menu
  (`/indicadores`), ao lado de "Pedidos", com `sales.orders.read`; a Visão geral continua como está.
- Q: Como mostrar a evolução diária (até 366 dias)? → A: Barras horizontais feitas só com estilos,
  com largura proporcional ao total do dia (comparação feita só para desenhar), acompanhadas da
  tabela acessível com data, vendas e total.
- Q: Qual o período padrão ao abrir o painel? → A: Os últimos 30 dias inclusivos até hoje, no fuso
  da loja.
- Q: O aceite inclui validação manual no navegador com o backend local? → A: Sim, um roteiro curto
  no quickstart (período com e sem vendas; papéis proprietário, gestor de clientes, auditor e gestor
  de catálogo; troca de loja); a jornada completa da venda fica para a etapa 24.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver os números de vendas de um período (Priority: P1)

Quem pode ler pedidos abre a área "Indicadores" no menu e vê, para o período escolhido (por padrão, os
últimos 30 dias até hoje, no fuso da loja), a quantidade de vendas (pedidos confirmados), o total
dessas vendas com frete, a composição do total (subtotal dos itens, desconto e frete) e o ticket
médio, todos exatamente como o servidor informou. O painel mostra o período efetivamente consultado
e o fuso da loja em que as datas são contadas, e explica que venda é pedido confirmado e que os
números não indicam pagamento recebido.

**Why this priority**: é o resumo que a loja usa para saber quanto vendeu; sem ele os demais
indicadores não têm contexto.

**Independent Test**: com o backend local e pedidos confirmados criados pela loja pública, o
proprietário abre o painel, escolhe um período que contém esses pedidos e confere quantidade,
total, subtotal, desconto, frete e ticket médio iguais aos devolvidos pela API.

**Acceptance Scenarios**:

1. **Given** um usuário com `sales.orders.read` e uma loja com pedidos confirmados no período,
   **When** abre o painel, **Then** vê quantidade de vendas, total, subtotal, desconto, frete e
   ticket médio em BRL, com os valores exatos do servidor, sem soma, divisão nem arredondamento no
   navegador.
2. **Given** o painel, **When** escolhe datas inicial e final válidas (no máximo 366 dias,
   inclusivas) e consulta, **Then** os números são os do novo período, e o período fica no endereço
   da página (recarregar ou compartilhar o endereço mostra o mesmo período).
3. **Given** um período sem vendas, **When** consulta, **Then** vê quantidade zero, valores
   "R$ 0,00", ticket médio indicado como "sem vendas no período" (nunca "R$ 0,00" nem erro) e uma
   mensagem de período sem vendas, distinta de uma falha de carregamento.
4. **Given** qualquer número do painel, **When** é lido, **Then** nenhum rótulo, título ou ajuda
   usa termos que sugiram dinheiro recebido (como "recebido", "pago", "faturado", "receita",
   "arrecadado" ou "lucro", como palavras inteiras; "Aguardando pagamento" é o rótulo do estado e
   é permitido), e há um aviso de que o pagamento é feito fora da plataforma.
5. **Given** datas inválidas, final anterior à inicial ou período maior que 366 dias, **When**
   tenta consultar, **Then** o formulário mostra o erro no campo e nada é enviado; se o servidor
   ainda assim recusar o período (`422`), a mensagem de período inválido aparece sem perder as
   datas digitadas.

---

### User Story 2 - Ver os pedidos por estado e a evolução diária (Priority: P2)

No mesmo painel, o usuário vê a contagem e o total dos pedidos do período em cada um dos quatro
estados (aguardando pagamento, confirmado, cancelado e vencido), sempre os quatro, mesmo com zero, e
a série de cada dia do período com a quantidade de vendas e o total do dia, sem lacunas, numa
tabela acompanhada de barras horizontais proporcionais ao total de cada dia.

**Why this priority**: mostra quanto do movimento virou venda e quanto foi perdido (cancelado ou
vencido), e em que dias a loja vendeu; complementa o resumo.

**Independent Test**: com pedidos em estados diferentes no período (um confirmado, um cancelado, um
vencido e um aguardando), o painel mostra os quatro estados com as contagens e totais da API e um
dia por linha do período.

**Acceptance Scenarios**:

1. **Given** um período com pedidos em vários estados, **When** o painel carrega, **Then** vê os
   quatro estados, com os mesmos rótulos da área "Pedidos", cada um com a quantidade e o total do
   servidor.
2. **Given** um pedido aguardando pagamento cujo prazo venceu, **When** aparece nos indicadores,
   **Then** é contado como vencido, conforme o servidor (o painel não reclassifica).
3. **Given** um período de N dias, **When** o painel carrega, **Then** a evolução diária mostra os
   N dias na ordem do servidor, cada um com a data (no formato brasileiro), a quantidade de vendas e
   o total, inclusive os dias com zero, e uma barra cuja largura é proporcional ao total do dia
   em relação ao maior total do período (dia com zero tem barra vazia; todos com zero, todas
   vazias).
4. **Given** um período longo (até 366 dias), **When** o painel carrega em tela pequena, **Then** a
   evolução diária continua legível e sem rolagem horizontal da página.

---

### User Story 3 - Ver os produtos mais vendidos (Priority: P2)

O painel lista os produtos mais vendidos do período, na ordem do servidor (por unidades e depois
pelo valor dos itens), com o nome do produto, as unidades vendidas e o valor dos itens após
desconto, sem frete. O usuário pode escolher quantos produtos ver (de 1 a 50; padrão 10). Produto
que ainda existe no catálogo leva à sua página (para quem pode ler o catálogo); produto apagado
aparece pelo nome copiado no pedido, sem link.

**Why this priority**: orienta reposição e vitrine, mas depende de haver vendas; é o último bloco
do painel.

**Independent Test**: com vendas de dois produtos em quantidades diferentes, o painel lista primeiro
o de mais unidades, com unidades e valor iguais aos da API; ao mudar a quantidade de produtos para
1, só o primeiro aparece.

**Acceptance Scenarios**:

1. **Given** vendas no período, **When** o painel carrega, **Then** vê os produtos na ordem do
   servidor, com nome, unidades e valor dos itens, e nenhum custo ou margem.
2. **Given** um produto vendido e depois apagado, **When** aparece na lista, **Then** é mostrado
   pelo nome, sem link para o catálogo.
3. **Given** um usuário sem `catalog.products.read` (por exemplo, gestor de clientes), **When** vê
   a lista, **Then** os nomes aparecem sem link para o catálogo.
4. **Given** a escolha de quantos produtos ver, **When** muda para outro valor entre 1 e 50,
   **Then** a lista é consultada de novo com esse limite e o valor fica no endereço da página.
5. **Given** um período sem vendas, **When** o painel carrega, **Then** a lista mostra uma
   mensagem de nenhum produto vendido no período, sem erro.

---

### User Story 4 - Acesso, erros e troca de loja (Priority: P1)

O painel só aparece para quem tem `sales.orders.read`. Quem não tem não o vê no menu e, abrindo o
endereço diretamente, vê a ausência de permissão. Falhas do servidor têm mensagens próprias, e
trocar de loja descarta os números da loja anterior.

**Why this priority**: isolamento de loja, permissões e erros são requisitos estruturais do painel
(constituição, Princípios I e III).

**Independent Test**: com um gestor de catálogo, o painel não aparece no menu e o endereço mostra a
falta de permissão; com o proprietário, trocar de loja com o painel aberto mostra os números da
nova loja, nunca os da anterior.

**Acceptance Scenarios**:

1. **Given** um usuário sem `sales.orders.read` (gestor de catálogo ou de estoque), **When** abre o
   menu ou o endereço do painel, **Then** o painel não aparece no menu e a página mostra a ausência
   de permissão, sem consultar dados.
2. **Given** o servidor responde `403`, **When** o painel carrega, **Then** mostra a ausência de
   permissão; `401` leva ao login; `503` informa indisponibilidade temporária com opção de tentar
   de novo; `429` informa quando tentar de novo, conforme o `Retry-After`; outros erros mostram
   uma falha genérica com opção de tentar de novo.
3. **Given** o painel aberto com os números da loja A, **When** troca para a loja B, **Then** os
   números da loja A somem imediatamente, uma resposta atrasada da loja A é descartada e o painel
   carrega os números da loja B.
4. **Given** a consulta em andamento, **When** o painel carrega, **Then** vê um estado de
   carregamento, e os números anteriores não aparecem como se fossem do novo período.
5. **Given** uma resposta que não segue o contrato (campo ausente, estado desconhecido ou valor
   monetário fora do formato), **When** chega, **Then** é recusada inteira e o painel mostra a
   falha de carregamento, sem números parciais.

---

### Edge Cases

- Período de um único dia (inicial igual à final): consultado normalmente; a evolução diária tem
  uma linha.
- Período de exatamente 366 dias: aceito; 367 dias: recusado no formulário.
- Data final no futuro: enviada como escolhida; o servidor decide (os dias futuros vêm com zero ou
  a consulta é recusada com `422`, mostrado como período inválido).
- Ticket médio nulo (sem vendas): mostrado como "sem vendas no período", nunca como zero.
- Pedido criado num dia e confirmado em outro: conta no dia da criação, conforme o servidor; o
  painel explica que o dia do pedido é o da criação.
- Desconto: mostrado como o valor positivo informado pelo servidor, com rótulo de desconto; o
  painel não faz a conta subtotal − desconto + frete.
- Quantidade de produtos mal formada (ex.: `07`, `abc`) ou fora de 1–50 no endereço: o painel usa
  o padrão 10 em vez de enviar um valor inválido; datas ausentes ou mal formadas no endereço: o
  painel usa o período padrão; período invertido ou longo demais no endereço: erro no formulário,
  sem consulta (FR-002).
- Fuso informado pelo servidor diferente do fuso usado pelo painel para "hoje": o painel mostra o
  fuso do servidor junto ao período consultado.
- Produto com nome repetido (apagado e outro ativo com o mesmo nome): cada linha do servidor é
  mostrada separada, na ordem dele.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O painel MUST consultar os indicadores da loja ativa para um período de datas
  inicial e final inclusivas, no fuso da loja, com no máximo 366 dias, e para a quantidade de
  produtos mais vendidos escolhida (1 a 50; padrão 10).
- **FR-002**: O período padrão MUST ser os últimos 30 dias inclusivos até a data de hoje no fuso da
  loja; o período e a quantidade de produtos MUST ficar no endereço da página. Datas ausentes ou
  mal formadas e quantidade mal formada ou fora de 1–50 no endereço MUST ser substituídas pelos
  padrões; um período bem formado mas recusado (data final anterior à inicial ou mais de 366 dias)
  MUST manter as datas no formulário com o erro de FR-003, sem consultar o servidor.
- **FR-003**: O formulário de período MUST recusar, antes do envio, data ausente ou inválida, data
  final anterior à inicial e período maior que 366 dias, com a mensagem no campo e sem consultar o
  servidor.
- **FR-004**: O painel MUST mostrar quantidade de vendas, total, subtotal, desconto, frete e ticket
  médio exatamente como o servidor informou, formatados em BRL apenas para apresentação, sem
  qualquer soma, divisão, arredondamento ou conversão para número de ponto flutuante.
- **FR-005**: O ticket médio ausente (sem vendas) MUST aparecer como "sem vendas no período", nunca
  como zero.
- **FR-006**: O painel MUST mostrar os pedidos por estado com os quatro estados (aguardando
  pagamento, confirmado, cancelado e vencido), quantidade e total de cada um, usando os mesmos
  rótulos de estado da área "Pedidos".
- **FR-007**: O painel MUST mostrar a evolução diária com todos os dias do período devolvidos pelo
  servidor, na ordem dele, com data, quantidade de vendas e total, legível em tela pequena sem
  rolagem horizontal da página. Cada dia MUST ter uma barra horizontal com largura proporcional ao
  seu total em relação ao maior total do período; a proporção é calculada só para o desenho, a
  partir dos valores exatos (em centavos inteiros, sem ponto flutuante sobre o dinheiro), não é
  exibida como número e a barra é decorativa para leitores de tela (a tabela é a informação).
- **FR-008**: O painel MUST listar os produtos mais vendidos na ordem do servidor, com nome,
  unidades e valor dos itens; produto com identificador leva à sua página no catálogo somente para
  quem tem `catalog.products.read`; produto sem identificador (apagado) aparece só pelo nome.
- **FR-009**: Nenhum texto do painel MUST sugerir dinheiro recebido: os rótulos usam "vendas",
  "total dos pedidos confirmados", "valor dos itens" e equivalentes, nunca "recebido", "pago",
  "faturado", "faturamento", "receita", "arrecadado" ou "lucro"; o painel MUST exibir um aviso de
  que venda é pedido confirmado, que o pagamento é feito fora da plataforma e que o dia do pedido é
  o da criação.
- **FR-010**: O painel MUST mostrar o período efetivamente consultado e o fuso da loja informados
  pelo servidor.
- **FR-011**: Um período sem vendas MUST ser exibido sem erro: números zerados, ticket médio
  conforme FR-005, os quatro estados, todos os dias com zero e mensagem de nenhum produto vendido.
- **FR-012**: O painel MUST ser a área "Indicadores" do menu (`/indicadores`), logo após
  "Pedidos", e MUST aparecer no menu somente para quem tem `sales.orders.read`; sem essa
  permissão, o endereço do painel MUST mostrar a ausência de permissão sem consultar dados.
- **FR-013**: Respostas `401` MUST levar ao login; `403` MUST mostrar a ausência de permissão;
  `422` MUST mostrar período inválido mantendo as datas; `429` MUST informar quando tentar de novo
  conforme `Retry-After`; `503` e falhas de rede MUST mostrar indisponibilidade com opção de tentar
  de novo; a consulta não é repetida automaticamente sem ação do usuário, exceto a renovação de
  sessão já existente.
- **FR-014**: A resposta MUST ser validada contra o contrato; uma resposta fora do contrato MUST
  ser recusada inteira, sem exibir números parciais.
- **FR-015**: Ao trocar de loja ou encerrar a sessão, o painel MUST descartar os números exibidos e
  as respostas pendentes da loja anterior e consultar a nova loja.
- **FR-016**: Durante a consulta, o painel MUST mostrar um estado de carregamento e MUST NOT
  apresentar números de outro período ou de outra loja como se fossem os atuais.
- **FR-017**: O painel MUST NOT mostrar custo, margem nem qualquer número que o servidor não
  devolva nos indicadores.

### Key Entities *(include if feature involves data)*

- **Período dos indicadores**: datas inicial e final inclusivas (fuso da loja), no máximo 366
  dias, e a quantidade de produtos mais vendidos (1 a 50).
- **Indicadores de vendas**: período e fuso confirmados pelo servidor, moeda (BRL), quantidade de
  vendas, total, subtotal, desconto, frete e ticket médio (opcional).
- **Pedidos por estado**: estado do pedido (um dos quatro), quantidade e total.
- **Dia de vendas**: data, quantidade de vendas e total do dia.
- **Produto mais vendido**: identificador do produto (ausente se apagado), nome, unidades e valor
  dos itens.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Em 100% das verificações, cada número exibido no painel é idêntico (após formatação
  em BRL) ao valor devolvido pelo servidor para o mesmo período.
- **SC-002**: Uma busca pelos termos proibidos de FR-009 nos textos do painel encontra zero
  ocorrências.
- **SC-003**: Um período sem vendas é exibido com 0 mensagens de erro e com os quatro estados e
  todos os dias do período presentes.
- **SC-004**: O lojista consulta os indicadores de um novo período em até 3 interações (alterar
  datas e consultar).
- **SC-005**: Em 100% dos testes de troca de loja, nenhum número da loja anterior aparece depois da
  troca.
- **SC-006**: Com o período máximo (366 dias), o painel é exibido em tela de 360 px de largura sem
  rolagem horizontal da página.
- **SC-007**: O roteiro manual do quickstart é executado com o backend local nos quatro papéis e
  com troca de loja, sem problema bloqueante em aberto.

## Assumptions

- O fuso usado para calcular "hoje" no período padrão é o mesmo já usado na área "Pedidos"
  (America/Sao_Paulo), porque o contrato de identidade ainda não expõe o fuso da loja; o fuso
  devolvido pelos indicadores é o mostrado ao usuário.
- As barras da evolução diária são feitas só com estilos, sem biblioteca de gráficos.
- O contrato e os tipos gerados de pedidos já existem (etapa 19) e não mudam nesta etapa.
- Os rótulos dos quatro estados do pedido são os da etapa 21 e são reutilizados.
- O aceite inclui testes automatizados e o roteiro manual curto do quickstart com o backend local
  (ver Clarifications); a jornada completa da venda com a loja pública fica para a etapa 24.
- Fora do escopo: cupons, avisos, exportação, comparação entre períodos, filtros além do período e
  ligação dos estados à lista de pedidos filtrada.
