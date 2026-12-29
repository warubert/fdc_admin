# Feature Specification: Pedidos

**Feature Branch**: `main` (sem branch dedicada; nenhuma branch foi solicitada)

**Created**: 2026-12-29

**Status**: Draft

**Input**: User description: "Etapa 21 do plano do Admin: lista de pedidos com filtros (estado,
atendimento, período, número e cliente), detalhe com itens, totais, endereço, expedição e eventos;
confirmar, cancelar com motivo, expedir e acrescentar evento de rastreio; aviso de pedido novo
ligado ao detalhe; no histórico do estoque, a venda liga ao pedido pela `reference`. Pedido,
pagamento e atendimento aparecem como estados separados e nenhum texto diz que o pedido foi pago;
expedir e acrescentar evento usam `Idempotency-Key` reutilizada no reenvio; `409` e falta de saldo
têm mensagem própria; ações só com `sales.orders.manage`."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (etapa 21; seção "Parte 2:
loja e vendas"; etapa 19 adiou para cá a ligação da venda ao pedido),
[mudanças de API da Parte 2](../../docs/frontend_simplificacao.md#parte-2-loja-e-vendas) (estados
separados; motivos de cancelamento; expedição e eventos com `Idempotency-Key`; avisos
`sales.order_placed` e `sales.order_cancelled`; movimento `sale` com `reference`; tabela de
permissões por papel), [ADR-034](../../docs/decisions/ADR-034-checkout-pedidos-e-reservas.md)
(estados, prazo de 72 horas, itens e totais copiados, altura por item),
[ADR-035](../../docs/decisions/ADR-035-operacao-de-pedidos-expedicao-e-indicadores.md) (estado
`confirmed`, transições, cancelamento pela loja, expedição única com baixa de estoque, eventos só
acrescentados, até 200, `delivered` e `returned` finais, idempotência conferida antes das regras
de estado, permissões), [contrato de pedidos](../../docs/openapi-admin-orders.yaml) (v1.0.0),
[contrato de avisos](../../docs/openapi-admin-notifications.yaml) (v1.2.0),
[contrato de estoque](../../docs/openapi-admin-inventory.yaml) (campo `reference` do movimento),
[ADR-010](../../docs/decisions/ADR-010-cupons-notificacoes-internas.md) (`notifications.read` para
todos os papéis), [constituição](../../.specify/memory/constitution.md) (v1.3.0; Princípios I a
VII; UX mínima; datas em UTC convertidas só na apresentação),
[frontend/AGENTS.md](../../frontend/AGENTS.md).

## Clarifications

### Session 2026-12-29

- Q: Como o aviso de pedido novo aparece, já que o painel não tem caixa de avisos? → A: Sino no
  cabeçalho do painel com contador de não lidos e lista dos avisos de pedido (novo e cancelado);
  abrir um aviso marca como lido e leva ao detalhe do pedido. Os outros tipos de aviso ficam para
  depois.
- Q: Como oferecer o filtro por cliente, que só aceita o identificador interno e não há tela de
  clientes? → A: No detalhe de um pedido com cliente, o link "Ver pedidos deste cliente" abre a lista
  filtrada, com o filtro ativo removível; sem campo de busca.
- Q: Como abrem os formulários de cancelar, expedir e acrescentar evento? → A: Em diálogos, como no
  ajuste de estoque e em retirar da vitrine; a página do pedido fica só de leitura.
- Q: O aceite inclui validação manual no navegador com o backend local? → A: Sim: roteiro no
  quickstart com confirmar, cancelar, expedir, eventos, falta de estoque, reenvio, papéis
  (proprietário, gestor de clientes, auditor, gestor de catálogo) e troca de loja.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consultar os pedidos da loja (Priority: P1)

Quem pode ler pedidos abre a área "Pedidos" no menu e vê a lista dos pedidos da loja ativa, do mais
novo para o mais antigo: número, data, nome do contato, quantidade de itens, total e três estados
lado a lado (pedido, pagamento e atendimento). Filtra por estado do pedido, estado do atendimento,
período de criação (datas do fuso da loja), número e cliente, e pagina a lista. Ao abrir um pedido,
vê o detalhe: itens (produto, variante, SKU, opções, quantidade, preço unitário, subtotal, desconto,
total e altura, quando exigida), totais (subtotal, desconto, frete e total), cupom, contato,
endereço de entrega, frete escolhido com a janela estimada, prazo de pagamento, datas de
confirmação e cancelamento, motivo do cancelamento e, quando houver, a expedição com transportadora,
código, situação e eventos em ordem.

**Why this priority**: sem enxergar o pedido a loja não sabe o que vendeu nem o que precisa operar;
é a base das demais histórias.

**Independent Test**: com o backend local e pedidos criados pela loja pública, o proprietário abre
"Pedidos", filtra por estado e por período, abre um pedido e confere itens, totais e endereço iguais
aos da compra; o pagamento aparece como pendente e nenhum texto diz que foi pago.

**Acceptance Scenarios**:

1. **Given** uma loja com pedidos e um usuário com `sales.orders.read`, **When** abre "Pedidos",
   **Then** vê os pedidos do mais novo ao mais antigo, com o estado do pedido, do pagamento e do
   atendimento em colunas ou rótulos separados.
2. **Given** a lista, **When** escolhe "Confirmado" no filtro de estado e um período, **Then** a
   lista mostra só os pedidos que o servidor devolve para esses filtros, e os filtros e a página
   ficam no endereço da página (recarregar mantém o resultado).
3. **Given** um pedido aguardando pagamento cujo prazo venceu, **When** aparece na lista, **Then**
   é mostrado como vencido, conforme o servidor.
4. **Given** um pedido com cupom e frete, **When** abre o detalhe, **Then** vê os valores exatos do
   servidor (sem recálculo no navegador) e a soma apresentada é a que o servidor informou.
5. **Given** um filtro sem resultado ou uma loja sem pedidos, **When** a lista carrega, **Then** vê
   uma mensagem de lista vazia, diferente do erro de carregamento.
6. **Given** um usuário sem `sales.orders.read` (por exemplo, gestor de catálogo), **When** abre o
   menu ou o endereço da área diretamente, **Then** a área não aparece no menu e a página mostra a
   ausência de permissão, sem dados.
7. **Given** um pedido inexistente ou de outra loja, **When** o endereço do detalhe é aberto,
   **Then** vê "Pedido não encontrado", sem revelar se ele existe em outra loja.

---

### User Story 2 - Confirmar e cancelar um pedido (Priority: P1)

Quem pode gerir pedidos confirma um pedido aguardando pagamento (a loja aceita o pedido, por
exemplo depois de receber fora da plataforma) e cancela um pedido aguardando ou confirmado que
ainda não foi expedido, escolhendo um motivo (pedido do cliente, falta de estoque, pagamento não
recebido, suspeita de fraude ou outro, este com observação obrigatória de até 500 caracteres).
Confirmar avisa que não registra pagamento; o estado do pagamento continua pendente.

**Why this priority**: sem confirmar, o pedido vence em 72 horas e libera o estoque; sem cancelar,
a loja não desfaz uma venda que não vai atender.

**Independent Test**: com o proprietário, confirmar um pedido aguardando e ver "Confirmado" com o
pagamento ainda pendente; cancelar outro com "Outro" e observação e ver "Cancelado" com o motivo e a
observação; tentar confirmar um pedido que outra pessoa cancelou e ver a mensagem de transição não
permitida.

**Acceptance Scenarios**:

1. **Given** um pedido aguardando pagamento e um usuário com `sales.orders.manage`, **When**
   confirma, **Then** o detalhe passa a mostrar "Confirmado", a data de confirmação, nenhum prazo de
   pagamento, e o pagamento continua "Pendente".
2. **Given** um pedido confirmado e não expedido, **When** cancela com "Falta de estoque", **Then**
   o detalhe mostra "Cancelado", o motivo e a data; o pagamento passa ao estado que o servidor
   devolver.
3. **Given** o diálogo de cancelamento com "Outro", **When** tenta enviar sem observação ou com mais
   de 500 caracteres, **Then** o campo mostra o erro e nada é enviado.
4. **Given** um pedido que mudou de estado em outra sessão (cancelado, vencido ou expedido),
   **When** confirma ou cancela, **Then** vê uma mensagem própria de que o estado atual não permite
   a operação, e o detalhe é recarregado com o estado atual.
5. **Given** um usuário só com `sales.orders.read` (auditor), **When** abre o detalhe, **Then** não
   vê os botões de confirmar, cancelar, expedir nem acrescentar evento; se o servidor responder
   `403` a uma ação, a mensagem de falta de permissão aparece.
6. **Given** um pedido expedido, vencido ou cancelado, **When** abre o detalhe, **Then** confirmar
   e cancelar não são oferecidos conforme as transições do ADR-035; a decisão final é do servidor.

---

### User Story 3 - Expedir e registrar o rastreio (Priority: P1)

Quem pode gerir pedidos expede um pedido confirmado e ainda não expedido, informando opcionalmente
transportadora, código de rastreio e o instante da expedição (não futuro nem anterior à
confirmação). Expedir baixa o estoque de todos os itens de uma vez; se faltar saldo em qualquer
item, nada é gravado e a mensagem diz que falta estoque. Depois, acrescenta eventos de rastreio (em
trânsito, saiu para entrega, tentativa sem sucesso, entregue, devolvido, ou correção de
transportadora e código), com instante e descrição opcional — que o consumidor vê. Entregue e
devolvido encerram a expedição. Cada envio usa uma chave de idempotência gerada uma vez por
intenção e reutilizada quando o mesmo envio é repetido depois de um resultado incerto.

**Why this priority**: sem expedir, o estoque físico nunca baixa e o consumidor não sabe do envio;
completa a jornada da venda sem pagamento.

**Independent Test**: com o proprietário, expedir um pedido confirmado com transportadora e código,
conferir o atendimento "Expedido", o primeiro evento e a baixa no histórico do estoque; acrescentar
"Entregue" e ver que não há mais como acrescentar eventos; simular perda da resposta e reenviar,
conferindo que a mesma chave foi usada e nada foi duplicado.

**Acceptance Scenarios**:

1. **Given** um pedido confirmado sem expedição, **When** expede com transportadora e código,
   **Then** o detalhe mostra a expedição com a situação "Expedido", o primeiro evento e o
   atendimento "Expedido".
2. **Given** um item sem saldo suficiente, **When** expede, **Then** vê uma mensagem própria de
   falta de estoque, nada muda no pedido, e o formulário mantém os dados digitados.
3. **Given** um envio de expedição ou evento cuja resposta se perdeu, **When** o usuário reenvia
   os mesmos dados, **Then** a mesma chave de idempotência é usada e o resultado é o da primeira
   gravação; com dados diferentes, uma chave nova é gerada.
4. **Given** uma chave reutilizada com dados diferentes recusada pelo servidor, **When** a
   resposta chega, **Then** vê uma mensagem própria de conflito de reenvio, sem perder os dados.
5. **Given** uma expedição com evento "Entregue" ou "Devolvido", **When** abre o detalhe, **Then**
   não pode acrescentar eventos; se o servidor recusar porque a expedição foi encerrada em outra
   sessão, a mensagem própria aparece e o detalhe é recarregado.
6. **Given** o formulário de evento, **When** escolhe um tipo diferente de "Correção", **Then** os
   campos de transportadora e código não são oferecidos; com "Correção", pelo menos um dos dois é
   obrigatório.
7. **Given** um instante futuro, uma expedição anterior à confirmação ou um evento anterior ao
   último evento, **When** tenta enviar, **Then** o campo mostra o erro e nada é enviado; uma
   recusa de validação do servidor aparece como erro de validação, sem perder os dados.
8. **Given** a descrição do evento, **When** o formulário é exibido, **Then** um texto avisa que a
   descrição é mostrada ao consumidor.

---

### User Story 4 - Ir do aviso e do estoque ao pedido (Priority: P2)

Um pedido novo ou cancelado gera um aviso para os membros da loja. Um sino no cabeçalho do painel
mostra quantos avisos de pedido não foram lidos e, ao ser aberto, lista os avisos de pedido do mais
novo ao mais antigo, com o título, o número do pedido e a data. Abrir um aviso marca-o como lido e
leva ao detalhe do pedido. No histórico do estoque de uma variante, a baixa de venda ("Venda") liga ao pedido que a
originou, para quem pode ler pedidos.

**Why this priority**: encurta o caminho até o pedido que precisa de atenção e explica de onde veio
a baixa de estoque; as histórias anteriores já permitem operar sem isso.

**Independent Test**: depois de uma compra na loja pública, o proprietário vê o aviso de pedido
novo e, ao abri-lo, chega ao detalhe do pedido; depois da expedição, o histórico do estoque da
variante mostra "Venda" com a ligação ao pedido.

**Acceptance Scenarios**:

1. **Given** um aviso de pedido novo não lido, **When** o usuário abre o sino e escolhe o aviso,
   **Then** o aviso é marcado como lido, o contador diminui e o usuário chega ao detalhe do pedido
   correspondente.
2. **Given** um usuário sem avisos de pedido, **When** abre o sino, **Then** vê uma mensagem de
   que não há avisos; uma falha ao carregar os avisos aparece no próprio sino, sem bloquear o
   painel.
3. **Given** um aviso de pedido e um usuário sem `sales.orders.read`, **When** abre o sino,
   **Then** vê o aviso sem ligação ao pedido; abri-lo só o marca como lido.
4. **Given** um movimento "Venda" com referência a um pedido e um usuário com `sales.orders.read`,
   **When** vê o histórico do estoque, **Then** a linha liga ao detalhe do pedido.
5. **Given** o mesmo movimento e um usuário sem `sales.orders.read` (por exemplo, gestor de
   estoque), **When** vê o histórico, **Then** a linha mostra "Venda" sem ligação.

---

### Edge Cases

- Troca de loja com a lista ou o detalhe abertos: dados, filtros pendentes, formulários e respostas
  atrasadas da loja anterior são descartados; o detalhe de um pedido da loja anterior não reaparece.
- Sessão expirada (`401`) em qualquer leitura ou ação volta ao login.
- `429` respeita o tempo de espera informado; `503` mostra indisponibilidade e permite tentar de
  novo, sem perder os dados do formulário.
- Rede cortada ao confirmar ou cancelar: resultado incerto; o detalhe é relido em vez de repetir a
  ação automaticamente.
- Rede cortada ao expedir ou acrescentar evento: resultado incerto; reenviar os mesmos dados usa a
  mesma chave.
- Item cuja variante foi apagada: aparece com o nome e o SKU copiados no pedido, sem ligação.
- Pedido sem cliente (convidado): o detalhe não oferece o filtro por cliente.
- Pedido com 200 eventos: "Acrescentar evento" deixa de ser oferecido; se o servidor recusar mesmo
  assim (`422`), a recusa aparece como validação.
- Filtro de período com data final anterior à inicial: o formulário mostra o erro antes de buscar.
- Número do pedido inválido (não inteiro ou menor que 1) no filtro: erro no campo.
- Página além do fim (offset alto): aviso de fim de lista, como nas outras listas.
- Tela pequena: lista e detalhe sem transbordamento horizontal.

## Requirements *(mandatory)*

### Functional Requirements

**Acesso e navegação**

- **FR-001**: O painel MUST ter a área "Pedidos" no menu, visível só com `sales.orders.read`, com a
  lista e uma página de detalhe por pedido, ambas com endereço próprio.
- **FR-002**: Confirmar, cancelar, expedir e acrescentar evento MUST ser oferecidos só a quem tem
  `sales.orders.manage`; a resposta do servidor (`401`, `403`, `404`, `409`, `422`, `429`, `503`)
  MUST ser o resultado definitivo de cada ação.
- **FR-003**: Pedido inexistente e de outra loja MUST ter a mesma apresentação ("Pedido não
  encontrado").

**Lista**

- **FR-004**: A lista MUST mostrar, por pedido: número, data e hora de criação, nome do contato,
  quantidade de itens, total em BRL e os estados do pedido, do pagamento e do atendimento, cada um
  com rótulo próprio.
- **FR-005**: A lista MUST filtrar por estado do pedido, estado do atendimento, período de criação
  (data inicial e final inclusivas, no fuso da loja), número e cliente, combinando os filtros, e
  MUST paginar; filtros e página MUST ficar no endereço da página.
- **FR-006**: A lista MUST tratar carregamento, erro, lista vazia (sem pedidos e sem resultado para
  os filtros), ausência de permissão e página além do fim.

**Detalhe**

- **FR-007**: O detalhe MUST mostrar: número; estados do pedido, do pagamento e do atendimento;
  datas de criação, confirmação e cancelamento; prazo de pagamento enquanto houver; motivo e
  observação do cancelamento; itens com produto, variante, SKU, opções, quantidade, preço unitário,
  subtotal, desconto, total e altura (quando exigida); subtotal, desconto, frete e total do pedido;
  cupom (código e desconto); contato (nome, e-mail, telefone); endereço de entrega completo;
  modalidade de frete, valor e janela estimada; e a expedição, quando houver, com transportadora,
  código, situação, data e eventos do mais antigo ao mais novo (tipo, instante, descrição,
  transportadora e código quando houver).
- **FR-008**: Valores monetários MUST ser exibidos exatamente como o servidor os devolve,
  formatados em BRL, sem recálculo nem arredondamento no navegador.
- **FR-009**: Datas e horas MUST ser exibidas no fuso da loja; datas sem hora (janela de entrega)
  MUST ser exibidas sem conversão de fuso.

**Estados e textos**

- **FR-010**: Pedido, pagamento e atendimento MUST aparecer como estados separados, com rótulos em
  português para todos os valores do contrato: pedido (aguardando pagamento, confirmado, cancelado,
  vencido), pagamento (pendente, cancelado), atendimento (não expedido, expedido, entregue,
  devolvido) e expedição (expedido, em trânsito, saiu para entrega, tentativa sem sucesso, entregue,
  devolvido).
- **FR-011**: Nenhum texto do painel (rótulo, botão, mensagem, diálogo) MUST dizer ou sugerir que o
  pedido foi pago ou que o pagamento foi recebido.
- **FR-012**: Os motivos de cancelamento MUST ter rótulos em português, incluindo os que só o
  servidor grava (pedido pelo consumidor e vencimento).

**Confirmar e cancelar**

- **FR-013**: Confirmar MUST ser oferecido para pedido aguardando pagamento e MUST pedir
  confirmação num diálogo que explica que a ação aceita o pedido e não registra pagamento.
- **FR-014**: Cancelar MUST ser oferecido para pedido aguardando pagamento ou confirmado sem
  expedição, MUST exigir um dos cinco motivos da loja e, com "Outro", observação de 1 a 500
  caracteres validada antes do envio.
- **FR-015**: Resultado incerto de confirmar ou cancelar (rede, tempo esgotado) MUST levar a reler o
  pedido, nunca a repetir a ação automaticamente.

**Expedir e eventos**

- **FR-016**: Expedir MUST ser oferecido para pedido confirmado sem expedição, com transportadora e
  código opcionais (até 100 caracteres cada) e instante opcional, não futuro, enviado em segundos.
- **FR-017**: Acrescentar evento MUST ser oferecido enquanto a expedição não estiver entregue nem
  devolvida, com tipo obrigatório, instante obrigatório não futuro, descrição opcional até 500
  caracteres (com aviso de que o consumidor a vê) e, só no tipo de correção, transportadora e
  código, com ao menos um preenchido.
- **FR-018**: Expedir e acrescentar evento MUST enviar uma chave de idempotência gerada uma vez por
  intenção; reenviar os mesmos dados MUST reutilizar a mesma chave; dados diferentes MUST gerar uma
  chave nova; nenhuma repetição automática MUST ocorrer.

**Erros**

- **FR-019**: Os erros MUST ter mensagens próprias: transição não permitida (`409
  order_transition_not_allowed`), falta de estoque (`409 insufficient_stock`), expedição encerrada
  (`409 shipment_closed`), conflito de reenvio (`409 idempotency_key_conflict`), validação (`422`),
  pedido não encontrado (`404`), falta de permissão (`403`), excesso de requisições (`429`, com o
  tempo de espera) e indisponibilidade (`503`).
- **FR-020**: Depois de um `409` de transição ou de expedição encerrada, o detalhe MUST ser relido
  para mostrar o estado atual; os formulários MUST manter os dados digitados em `409`, `422`, `429`
  e `503`.

**Isolamento**

- **FR-021**: Ao trocar de loja ou encerrar a sessão, os dados de pedidos, os filtros em andamento,
  os formulários e as respostas pendentes MUST ser descartados.
- **FR-022**: Contato e endereço do comprador MUST ser exibidos só no detalhe do pedido, a quem o
  servidor autorizar, e MUST NOT aparecer em logs.

**Ligações**

- **FR-023**: No histórico do estoque da variante, o movimento "Venda" com referência a um pedido
  MUST ligar ao detalhe desse pedido para quem tem `sales.orders.read`; sem a permissão, mostra
  "Venda" sem ligação.
- **FR-024**: O cabeçalho do painel MUST ter um sino, para quem tem `notifications.read`, com o
  contador de avisos de pedido não lidos (`sales.order_placed` e `sales.order_cancelled`) e uma
  lista desses avisos (título em português, número do pedido e data); os demais tipos de aviso
  MUST NOT aparecer nesta etapa.
- **FR-025**: Abrir um aviso MUST marcá-lo como lido e, para quem tem `sales.orders.read`, levar ao
  detalhe do pedido; sem a permissão, o aviso aparece sem ligação.
- **FR-026**: Os avisos MUST ser carregados ao entrar no painel com loja ativa e ao abrir o sino,
  sem atualização em tempo real; troca de loja e fim de sessão MUST descartar os avisos.
- **FR-027**: O sino MUST tratar carregamento, erro e lista vazia sem bloquear o restante do
  painel.

**Filtro por cliente e formulários**

- **FR-028**: O detalhe de um pedido com cliente MUST oferecer "Ver pedidos deste cliente", que
  abre a lista filtrada por esse cliente; a lista MUST mostrar o filtro de cliente ativo e permitir
  removê-lo; não há campo de busca de cliente. Nome e e-mail do cliente MUST NOT ir para o endereço
  da página.
- **FR-029**: Cancelar, expedir e acrescentar evento MUST abrir em diálogos; a página do pedido
  mostra os dados e os botões de ação. Fechar um diálogo com dados digitados MUST pedir confirmação
  de descarte, como os demais diálogos do painel; a troca de loja MUST fechar o diálogo aberto e
  descartar a intenção (chave de idempotência) em andamento.

**Validação**

- **FR-030**: O aceite MUST incluir um roteiro no navegador com o backend local, cobrindo confirmar,
  cancelar, expedir, eventos, falta de estoque, reenvio com a mesma chave, o sino de avisos, a
  ligação do estoque, os papéis proprietário, gestor de clientes, auditor e gestor de catálogo, e a
  troca de loja.

### Key Entities

- **Pedido**: compra feita na loja pública; número sequencial por loja, estado do pedido, estado do
  pagamento, estado do atendimento, prazo de pagamento, datas, motivo e observação do cancelamento,
  totais copiados, cupom, contato, endereço, frete escolhido e, opcionalmente, o cliente do CRM.
- **Item do pedido**: cópia do que foi comprado (produto, variante, nome, SKU, opções, quantidade,
  preço unitário, subtotal, desconto, total, se exigia altura e a altura); a referência à variante
  pode ter sido apagada.
- **Expedição**: uma por pedido; transportadora, código, situação, instante e eventos.
- **Evento de rastreio**: acontecimento só acrescentado (tipo, instante, instante de registro,
  descrição pública, transportadora e código na correção).
- **Aviso**: mensagem interna por membro da loja; os de pedido trazem o número e apontam o pedido.
- **Movimento de estoque de venda**: baixa feita pela expedição, com referência ao pedido.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um lojista encontra um pedido pelo número e abre o detalhe em menos de 30 segundos a
  partir do menu.
- **SC-002**: A jornada confirmar → expedir → marcar como entregue de um pedido é concluída no
  painel em menos de 2 minutos, sem sair da página do pedido.
- **SC-003**: 100% dos textos das telas de pedido revisados não afirmam pagamento recebido.
- **SC-004**: Reenviar uma expedição ou um evento depois de um resultado incerto não cria registros
  duplicados em 100% dos casos testados.
- **SC-005**: Cada recusa do servidor prevista no contrato (transição, falta de estoque, expedição
  encerrada, conflito de reenvio, validação, permissão, não encontrado, excesso e indisponibilidade)
  tem mensagem própria, verificada por teste.
- **SC-006**: Nenhum dado de pedido de uma loja aparece depois da troca para outra loja.
- **SC-007**: Testes, lint, formatação, geração de tipos e build passam.

## Assumptions

- A loja pública (repositório separado) e o backend local já permitem criar pedidos para a
  validação; sem a loja, os pedidos podem ser criados pela API pública do backend.
- O fuso da loja continua sendo o já usado no painel (`America/Sao_Paulo`), até o contrato expor o
  fuso por loja.
- O filtro por cliente usa o identificador do cliente que o contrato oferece (ver Clarifications).
- O contador do sino conta os avisos de pedido não lidos que o servidor devolve na leitura dos
  avisos não lidos; o contrato não tem total, e o limite dessa leitura é definido no plano.
- A paginação segue o padrão das outras listas do painel (página no endereço, limite fixo).
- Os indicadores de vendas (`/admin/sales/metrics`) são da etapa 23 e ficam fora desta etapa.
- Pagamento, e-mail ao consumidor e transportadora integrada são da Parte 3 e ficam fora.
- Ações do pedido não têm atualização em tempo real; o detalhe mostra o estado da última leitura ou
  ação, e um botão de recarregar não é exigido além do que as mensagens de conflito já fazem.
