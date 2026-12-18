# Feature Specification: Estoque — saldo, histórico e movimentos de cada variante

**Feature Branch**: `feat/estoque-variantes`

**Created**: 2026-12-18

**Status**: Draft

**Input**: User description: "Etapa 7 do plano do Admin (docs/frontend_admin_plano.md, linha
'7. Estoque'): exibir saldo e histórico; registrar entrada, saída e ajuste com motivo. O histórico
mostra também os movimentos gerados pela produção (`production_output` e estorno), que não podem
ser registrados à mão. Aceite: o movimento usa chave de idempotência e saldo/histórico são
atualizados após confirmação. Na mesma branch, marcar a etapa 6 como concluída na documentação."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (Etapa 7, "Regras
importantes", "Pontos a resolver" 3 e 6, "Gate de entrega" jornada 1),
[contrato de estoque](../../docs/openapi-admin-inventory.yaml) v1.3.0
(`GET /admin/inventory/variants/{variant_id}/stock`, `GET`/`POST
/admin/inventory/variants/{variant_id}/movements`, esquemas `StockBalance`, `StockMovement`,
`StockMovementRequest`, `MovementReason`, `RecordedMovementReason`),
[ADR-003](../../docs/decisions/ADR-003-autorizacao-equipe-auditoria.md) (papéis e permissões
`inventory.stock.read`/`inventory.stock.adjust`),
[ADR-006](../../docs/decisions/ADR-006-estoque-produtos-acabados.md) (unidades inteiras, local
único "Principal", saldo nunca negativo, motivos, observação obrigatória em `other`, movimento
append-only, chave de idempotência por tenant),
[ADR-018](../../docs/decisions/ADR-018-valorizacao-estoque.md) (`unit_cost` opcional),
[ADR-013](../../docs/decisions/ADR-013-estado-frontend-redux.md),
[ADR-024](../../docs/decisions/ADR-024-estilos-frontend-tailwind.md),
[constituição](../../.specify/memory/constitution.md) (v1.3.0, Princípios I a VIII),
[spec de produtos e variantes](../003-produtos-variantes/spec.md) e
[spec de preços](../004-precos-variantes/spec.md) (página do produto, tabela de variantes,
diálogos, mensagens, troca de loja, resultado incerto).

## Clarifications

### Session 2026-12-18

- Q: Onde o lojista vê o histórico e registra movimentos de uma variante? → A: Numa página própria
  da variante (`/produtos/[produtoId]/variantes/[varianteId]/estoque`), aberta pela ação "Estoque"
  da linha na tabela de variantes; a página mostra saldo, histórico paginado e a ação "Registrar
  movimento", que abre um diálogo. A coluna "Estoque" da tabela mostra o saldo.
- Q: A entrada e o ajuste positivo têm o campo opcional de custo unitário (`unit_cost`)? → A: Sim,
  nesta etapa: campo opcional "Custo unitário (R$)", com até seis casas decimais, só para quem tem
  `inventory.costs.read` além de `inventory.stock.adjust`, e só em entrada e ajuste positivo.
- Q: Como o ajuste é informado? → A: Pela diferença com sinal ("−2", "+5"), como a API e o plano
  definem; o diálogo mostra o saldo atual e o saldo previsto como orientação.
- Q: Como tratar o `inventory_manager`, que tem estoque mas não lê o catálogo (ponto 3 do plano)?
  → A: Registrar a lacuna: nesta etapa o estoque é acessado pela página do produto (exige leitura
  de catálogo); a lacuna fica no plano para combinar com o backend antes da etapa 15, sem presumir
  endpoints.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consultar o saldo das variantes (Priority: P1)

Na página de um produto, o membro com leitura de estoque vê, para cada variante listada, o saldo
atual em unidades inteiras no estoque da loja. Isso permite conferir rapidamente o que está
disponível para venda.

**Why this priority**: o saldo é a informação básica do estoque e a base para decidir qualquer
movimento; funciona também para perfis somente leitura.

**Independent Test**: abrir a página de um produto com variantes com e sem movimentos e conferir
que cada linha mostra o saldo inteiro correto (zero quando nunca movimentada), sem alterar nada.

**Acceptance Scenarios**:

1. **Given** uma variante com saldo 12, **When** a página do produto é aberta, **Then** a linha da
   variante mostra "12 un.".
2. **Given** uma variante nunca movimentada, **When** a página é aberta, **Then** a linha mostra
   "0 un.".
3. **Given** a consulta de saldo ainda em andamento, **When** a linha é exibida, **Then** ela
   indica carregamento sem bloquear o restante da página.
4. **Given** a consulta de saldo de uma variante falha (indisponibilidade, rede, acesso negado ou
   resposta fora do formato), **When** a linha é exibida, **Then** ela informa que o saldo não pôde
   ser carregado e oferece nova tentativa só daquela consulta, sem afetar as demais linhas nem os
   preços.
5. **Given** um membro sem `inventory.stock.read`, **When** abre a página do produto, **Then** a
   coluna de saldo e as ações de estoque não aparecem e nenhuma consulta de estoque é feita.

---

### User Story 2 - Consultar o histórico de movimentos de uma variante (Priority: P1)

O membro com leitura de estoque escolhe "Estoque" na linha da variante e chega à página de estoque
da variante, onde vê o saldo atual e o histórico de
movimentos, do mais recente ao mais antigo: data e hora no fuso da loja, tipo (entrada, saída ou
ajuste), quantidade com sinal, motivo, observação e saldo resultante. Movimentos gerados pela
produção aparecem com motivo próprio ("Entrada da produção" e "Estorno de entrada da produção").

**Why this priority**: o histórico é a evidência auditável do saldo e é pedido explicitamente pelo
aceite e pela jornada de venda do gate de entrega ("conferir saldo e histórico").

**Independent Test**: abrir o estoque de uma variante com vários movimentos (manuais e da
produção) e conferir ordem, sinais, motivos, observações e saldos; navegar para movimentos mais
antigos quando houver mais de uma página.

**Acceptance Scenarios**:

1. **Given** uma variante com movimentos, **When** o membro escolhe "Estoque" na linha da
   variante, **Then** chega à página de estoque da variante, identificada pelo SKU e pelo nome do
   produto, com o saldo atual e a lista de movimentos do mais recente ao mais antigo, cada um com data e
   hora, tipo, quantidade com sinal ("+10", "−3"), motivo, observação (quando houver) e saldo
   após o movimento.
2. **Given** um movimento com motivo `production_output` ou `production_output_reversal`,
   **When** o histórico é exibido, **Then** ele aparece como "Entrada da produção" ou "Estorno de
   entrada da produção", e esses motivos não aparecem entre as opções de registro manual.
3. **Given** uma variante sem movimentos, **When** o estoque é aberto, **Then** o saldo "0 un." e
   a mensagem "Nenhum movimento registrado." são exibidos.
4. **Given** mais movimentos do que cabem numa página, **When** o membro pede os mais antigos,
   **Then** a próxima página é carregada com o mesmo tamanho, e é possível voltar à anterior; no
   fim do histórico a ação de avançar não é oferecida.
5. **Given** a consulta do histórico falha, **When** a resposta chega, **Then** a falha é
   informada com nova tentativa, sem perder o saldo já exibido.
6. **Given** um motivo desconhecido na resposta (valor novo do servidor), **When** o histórico é
   exibido, **Then** o movimento aparece com o motivo "Outro motivo" em vez de falhar a lista
   inteira.
7. **Given** a página de estoque da variante aberta pelo endereço (recarga ou nova aba), **When**
   ela carrega, **Then** mostra a mesma variante, saldo e histórico; um produto ou variante
   inexistente, de outra loja ou com identificador inválido mostra "Esta variante não está
   disponível." sem revelar dados.
8. **Given** a página de estoque da variante, **When** o membro escolhe "Voltar ao produto",
   **Then** retorna à página do produto.

---

### User Story 3 - Registrar entrada, saída ou ajuste (Priority: P1)

O membro com ajuste de estoque registra, na página de estoque de uma variante ativa, uma entrada (quantidade positiva),
uma saída (quantidade positiva) ou um ajuste (diferença com sinal, diferente de zero), escolhendo
um motivo e, quando o motivo for "Outro", escrevendo uma observação. Cada intenção de registro tem
uma chave de idempotência própria; depois da confirmação do servidor, saldo e histórico mostram o
novo movimento.

**Why this priority**: é o objetivo da etapa e o passo "registrar estoque" da jornada de venda.

**Independent Test**: registrar uma entrada de 10 com motivo "Estoque inicial", conferir saldo e
histórico; registrar uma saída maior que o saldo e ver a recusa sem alteração; registrar um ajuste
de −2 com motivo "Contagem de inventário".

**Acceptance Scenarios**:

1. **Given** uma variante ativa com saldo 0, **When** o membro registra uma entrada de 10 com
   motivo "Estoque inicial", **Then** o servidor recebe o tipo, a quantidade 10, o motivo e uma
   chave de idempotência; após a confirmação o saldo passa a "10 un.", o movimento aparece no topo
   do histórico e um aviso de sucesso é anunciado.
2. **Given** uma saída, **When** o membro informa "3", **Then** o servidor recebe a quantidade
   positiva 3 com o tipo saída; após a confirmação o saldo diminui 3.
3. **Given** um ajuste, **When** o membro informa "−2" ou "+5", **Then** o servidor recebe a
   diferença com sinal (−2 ou 5), e o diálogo mostra o saldo previsto (saldo atual somado à
   diferença) apenas como orientação.
4. **Given** quantidade vazia, zero, com casas decimais, com letras, negativa em entrada ou saída,
   ou acima do limite de dígitos, **When** o membro tenta salvar, **Then** o envio é bloqueado com
   mensagem junto ao campo e nada é enviado.
5. **Given** motivo "Outro" sem observação (ou só com espaços), **When** o membro tenta salvar,
   **Then** o envio é bloqueado com mensagem junto à observação; observação acima de 500
   caracteres também é bloqueada.
6. **Given** uma saída ou ajuste negativo que deixaria o saldo negativo (ou um saldo acima do
   limite do servidor), **When** o servidor recusa com conflito, **Then** o diálogo informa que o
   movimento foi recusado porque o saldo ficaria negativo ou fora do limite, recomenda conferir o
   saldo e o histórico, mantém os dados e nada muda no saldo nem no histórico.
7. **Given** a gravação falha por rede, indisponibilidade ou resposta inesperada, **When** a
   resposta chega, **Then** o diálogo informa que o resultado é incerto ou que o serviço está
   indisponível, mantém os dados e não reenvia sozinho; ao pedir nova tentativa, o painel reenvia
   os mesmos dados com a mesma chave, e o servidor devolve o movimento original se ele já tiver
   sido gravado.
8. **Given** o membro altera qualquer dado depois de uma falha de resultado incerto, **When** salva
   de novo, **Then** o painel usa uma chave nova, porque é outra intenção.
9. **Given** a chave foi reutilizada com dados diferentes (o painel não faz isso, mas o servidor
   responde com o mesmo conflito genérico), **When** a resposta chega, **Then** vale a mesma
   mensagem de conflito do cenário 6, sem reenvio automático.
10. **Given** o servidor recusa por validação, **When** a resposta chega, **Then** a mensagem
    aparece no diálogo e os dados são mantidos.
11. **Given** a variante deixou de existir ou não é acessível (não encontrado), **When** o membro
    salva, **Then** o diálogo fecha, a página informa que a variante não está mais disponível e a
    lista de variantes é recarregada.
12. **Given** um membro com `inventory.costs.read` registrando uma entrada ou ajuste positivo,
    **When** informa o custo unitário "12,345678" (ou "1.234,5"), **Then** o servidor recebe o
    texto exato "12.345678" (ou "1234.5"), sem ponto flutuante; sem custo informado, o campo não é
    enviado.
13. **Given** custo unitário com mais de seis casas, negativo, com letras ou acima de 12 dígitos na
    parte inteira, **When** o membro tenta salvar, **Then** o envio é bloqueado com mensagem junto
    ao campo.
14. **Given** uma saída, um ajuste negativo ou um membro sem `inventory.costs.read`, **When** o
    diálogo é exibido, **Then** o campo de custo unitário não aparece e nenhum custo é enviado.
15. **Given** o diálogo com dados preenchidos e não salvos, **When** o membro tenta fechá-lo, sair
    da página ou trocar de loja, **Then** o painel pede confirmação de descarte, como nos demais
    formulários.

---

### User Story 4 - Perfis, sessão e troca de loja (Priority: P2)

Quem só lê estoque vê saldo e histórico, mas nenhuma ação de registrar movimento. Ao trocar de
loja ou encerrar a sessão, saldos, históricos e consultas pendentes da loja anterior são
descartados.

**Why this priority**: isolamento de loja e permissões são requisitos de segurança da
constituição; a etapa não está pronta sem eles.

**Independent Test**: entrar com a conta somente leitura (auditor) e não encontrar "Registrar
movimento"; trocar de loja com uma consulta de saldo atrasada e confirmar que nenhum saldo da loja
anterior aparece.

**Acceptance Scenarios**:

1. **Given** um membro com `inventory.stock.read` e sem `inventory.stock.adjust`, **When** abre o
   estoque de uma variante, **Then** vê saldo e histórico e não vê a ação de registrar movimento.
2. **Given** o servidor responde "acesso negado" ao registrar (permissão revogada), **When** a
   resposta chega, **Then** a mensagem de acesso negado é exibida sem revelar dados e os dados do
   formulário são mantidos.
3. **Given** uma consulta de saldo ou de histórico pendente, **When** o membro troca de loja,
   **Then** a resposta atrasada é descartada e a nova loja não mostra dados de estoque da
   anterior.
4. **Given** a sessão expirou, **When** uma consulta ou registro de estoque recebe "não
   autenticado" e a renovação é recusada, **Then** o painel volta ao login.

---

### User Story 5 - Conclusão da etapa 6 na documentação (Priority: P3)

O plano do Admin passa a mostrar a etapa 6 (Preços) como concluída, com o registro do aceite do
lojista, para que o estado das etapas reflita o que já foi entregue.

**Why this priority**: higiene da documentação pedida pelo usuário; não muda o comportamento do
painel.

**Independent Test**: ler a tabela de etapas e a seção "Evidências da etapa 6" do plano e conferir
a marcação "(concluída)" e o parágrafo de aceite, com o arquivo aprovado pela verificação de
formatação.

**Acceptance Scenarios**:

1. **Given** o plano do Admin, **When** a tabela de etapas é lida, **Then** a linha "6. Preços"
   está marcada como "(concluída)", como as anteriores.
2. **Given** a seção "Evidências da etapa 6", **When** lida, **Then** o aviso de pendência foi
   substituído pelo registro do aceite em 18/12/2026.

---

### Edge Cases

- O saldo da variante é sempre um inteiro não negativo no único local "Principal"; o painel não
  exibe nem escolhe local.
- O contrato não devolve o total de movimentos: a existência de mais páginas é inferida por uma
  página cheia (tamanho igual ao pedido); uma página seguinte vazia mostra o fim do histórico, sem
  erro. O deslocamento máximo aceito é 10.000 movimentos.
- A API não oferece consulta individual de variante: a página de estoque identifica a variante
  procurando-a nas páginas de variantes do produto já existentes no contrato; se não for
  encontrada, a página mostra "Esta variante não está disponível.".
- Custo unitário "0" é aceito pelo contrato (não negativo) e enviado como informado; o custo nunca
  é exibido no histórico (a API não o devolve).
- Trocar o tipo para saída ou o ajuste para negativo depois de digitar um custo descarta o custo
  do envio (o campo deixa de aparecer).
- O histórico traz o identificador do autor, sem nome; o painel não exibe o autor nesta etapa.
- Data e hora chegam em UTC e são exibidas no fuso da loja (America/Sao_Paulo enquanto a loja não
  tiver fuso próprio no contrato).
- Resposta do servidor fora do formato (quantidade não inteira, saldo negativo, variante
  diferente da pedida, tipo desconhecido): tratada como falha da consulta, nunca exibida.
- Duplo clique ou Enter repetido no salvar envia uma única vez; enquanto salva, o formulário fica
  bloqueado.
- Repetição idempotente: a API pode responder `200` (resultado original) em vez de `201`; os dois
  são sucesso e levam à mesma atualização.
- Quantidade grande: o campo limita a 9 dígitos para evitar entradas acidentais; acima do limite do
  servidor (estouro), a recusa de conflito é exibida como saldo não permitido.
- Variante arquivada: saldo e histórico continuam consultáveis, mas o painel não oferece registro
  de movimento (como as demais ações da etapa 5).
- Trocar de produto, de página de variantes ou recarregar a lista descarta os saldos e consultas
  pendentes da lista anterior.
- Status não documentado no contrato do movimento (por exemplo `429`): tratado como resposta
  inesperada, com o aviso de resultado incerto e sem reenvio automático (mesma regra da etapa 6,
  D1).
- Tela de 320 px: a coluna de saldo, o histórico e o diálogo cabem sem rolagem horizontal.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Para membros com `inventory.stock.read`, a página do produto MUST exibir, na tabela
  de variantes, o saldo atual de cada variante listada, em unidades inteiras ("12 un.").
- **FR-002**: O saldo MUST ser consultado por variante, somente para as variantes da página
  exibida, depois que a lista de variantes for carregada, e somente quando o membro tiver
  `inventory.stock.read`; sem essa permissão, nenhuma consulta de estoque é feita e nenhuma
  coluna ou ação de estoque aparece.
- **FR-003**: Falhas da consulta de saldo MUST ser exibidas por linha, com nova tentativa daquela
  consulta, sem afetar a lista de variantes, os preços nem as outras linhas.
- **FR-004**: O painel MUST oferecer, em cada variante listada, a ação "Estoque" que leva à página
  de estoque da variante (`/produtos/[produtoId]/variantes/[varianteId]/estoque`), com SKU, nome do
  produto, saldo atual, histórico de movimentos e "Voltar ao produto", inclusive para variantes
  arquivadas; a página MUST funcionar ao ser aberta pelo endereço e mostrar "Esta variante não está
  disponível." para produto ou variante inexistente, de outra loja ou com identificador inválido.
- **FR-005**: O histórico MUST listar os movimentos na ordem devolvida pelo servidor (mais recente
  primeiro), com data e hora no fuso da loja, tipo, quantidade com sinal, motivo, observação e
  saldo após o movimento, paginado com 25 movimentos por página e navegação entre páginas.
- **FR-006**: Os motivos MUST ser exibidos com rótulos próprios em português: "Estoque inicial",
  "Contagem de inventário", "Avaria", "Perda", "Uso interno", "Devolução", "Outro", "Entrada da
  produção" e "Estorno de entrada da produção"; um motivo desconhecido aparece como "Outro motivo".
- **FR-007**: Membros com `inventory.stock.adjust` MUST ver, na página de estoque de uma variante
  ativa, a ação "Registrar movimento", que abre um diálogo com o SKU da variante, o saldo atual, o tipo (entrada,
  saída ou ajuste), a quantidade, o motivo e a observação.
- **FR-008**: O motivo do registro manual MUST ser escolhido entre os sete motivos manuais; os
  motivos da produção MUST NOT ser oferecidos.
- **FR-009**: A quantidade MUST ser um inteiro: positiva em entrada e saída; diferente de zero,
  com sinal opcional ("+", "−" ou "-"), em ajuste; até 9 dígitos. O painel MUST bloquear o envio
  com mensagem junto ao campo quando a quantidade for inválida. No ajuste, o diálogo MUST mostrar o
  saldo previsto como orientação, sem usá-lo como autoridade (o servidor decide).
- **FR-009a**: Para membros com `inventory.costs.read`, em entrada e ajuste positivo, o diálogo MUST
  oferecer o campo opcional "Custo unitário (R$)", que aceita o formato brasileiro (vírgula ou
  ponto decimal, milhar com ponto, prefixo "R$"), até seis casas decimais e até 12 dígitos na
  parte inteira, e MUST enviá-lo como texto decimal exato no padrão do contrato
  (`^\d+(\.\d{1,6})?$`), sem ponto flutuante nem arredondamento; vazio não é enviado. Em saída,
  ajuste negativo ou sem a permissão, o campo MUST NOT aparecer nem ser enviado.
- **FR-010**: Com motivo "Outro", a observação MUST ser obrigatória (não vazia após remover
  espaços); a observação de qualquer motivo MUST ter no máximo 500 caracteres; observação vazia
  em outros motivos não é enviada.
- **FR-011**: Cada intenção de registro MUST gerar uma chave de idempotência (UUID) uma única vez;
  uma nova tentativa com os mesmos dados MUST reutilizar a mesma chave; qualquer alteração dos
  dados MUST gerar uma chave nova para o próximo envio.
- **FR-012**: O envio MUST ocorrer uma única vez por confirmação, sem repetição automática; durante
  o envio o formulário fica bloqueado e indica ocupado.
- **FR-013**: Após a confirmação do servidor (`201` ou `200`), o painel MUST fechar o diálogo,
  anunciar o sucesso na região de status da página e atualizar o saldo da variante com o saldo
  resultante devolvido pelo servidor e o histórico com o movimento registrado (recarregando a
  primeira página do histórico quando ele estiver aberto).
- **FR-014**: Em conflito (o contrato não distingue saldo insuficiente, estouro e chave reutilizada
  com outros dados: uma única mensagem que cita saldo negativo ou fora do limite e recomenda
  conferir saldo e histórico), validação, acesso negado, indisponibilidade, rede ou resposta
  inesperada (inclusive status não documentado), o diálogo MUST permanecer aberto com os dados e
  uma mensagem compreensível por situação; resultados incertos MUST ser informados como tal.
- **FR-015**: Em "não encontrado" no registro, o painel MUST fechar o diálogo, informar que a
  variante não está mais disponível e recarregar a lista de variantes.
- **FR-016**: O diálogo com dados alterados MUST participar da proteção de alterações não salvas
  existente (fechar, navegar, trocar de loja).
- **FR-017**: Ao trocar de loja ou encerrar a sessão, o painel MUST descartar saldos, históricos e
  respostas pendentes da loja anterior; respostas que cheguem depois MUST NOT alterar a tela.
- **FR-018**: Trocar de produto, de página de variantes ou recarregar a lista MUST descartar os
  saldos e consultas pendentes da lista anterior.
- **FR-019**: Respostas "não autenticado" MUST seguir o fluxo de renovação de sessão existente:
  consultas podem ser repetidas uma vez após a renovação; o registro MUST NOT ser repetido
  automaticamente; recusa da renovação volta ao login.
- **FR-020**: Estoque MUST permanecer um conceito separado de produto, variante e preço no estado e
  na interface; o painel MUST NOT exibir custo, valor de estoque ou limiar de estoque baixo nesta
  etapa; o único dado de custo enviado é o custo unitário opcional do FR-009a.
- **FR-021**: Todas as mensagens são textos próprios em português por situação, sem exibir o texto
  do servidor nem dados de outra loja.
- **FR-022**: A coluna de saldo, o estoque da variante, o histórico e o diálogo MUST funcionar em
  tela de 320 px sem rolagem horizontal e ser acessíveis por teclado e leitor de tela (rótulos,
  estado ocupado e erros associados aos campos).
- **FR-023**: O plano do Admin MUST marcar a etapa 6 como concluída e registrar o aceite.
- **FR-024**: O plano do Admin MUST registrar, no ponto 3 de "Pontos a resolver", que a etapa 7
  acessa o estoque pela página do produto e que a localização de variantes por perfis sem leitura
  de catálogo continua pendente com o backend antes da etapa 15; e, no ponto 6, que o custo
  unitário entrou na etapa 7.

### Key Entities *(include if feature involves data)*

- **Saldo da variante**: quantidade inteira não negativa da variante no local único da loja.
- **Movimento de estoque**: registro imutável com tipo (entrada, saída, ajuste), diferença com
  sinal, motivo, observação opcional, saldo resultante, autor e instante. Movimentos da produção
  são registrados só pelo servidor.
- **Pedido de movimento**: intenção de registro com tipo, quantidade, motivo, observação, custo
  unitário opcional (texto decimal, até seis casas) e chave de idempotência; a chave pertence à intenção, não ao envio.
- **Variante** (etapa 5): unidade comercial identificada por SKU, ativa ou arquivada, à qual o
  estoque se refere.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Em 100% dos registros testados, o pedido carrega uma chave de idempotência; novas
  tentativas dos mesmos dados reutilizam a chave e dados alterados usam chave nova (verificado por
  testes automatizados).
- **SC-002**: Um lojista registra a entrada inicial de uma variante e confere saldo e histórico em
  menos de 1 minuto, na sessão de validação com o backend local.
- **SC-003**: 100% das entradas inválidas (quantidade vazia, zero, decimal, negativa em entrada ou
  saída, letras, excesso de dígitos; "Outro" sem observação; observação acima de 500 caracteres;
  custo unitário com mais de seis casas, negativo ou com letras)
  são bloqueadas antes do envio, com mensagem junto ao campo.
- **SC-004**: 100% das recusas e falhas do registro levam a mensagem compreensível e preservam os
  dados; nenhuma é repetida automaticamente.
- **SC-005**: Após cada registro confirmado, saldo e histórico exibidos correspondem ao saldo
  resultante devolvido pelo servidor, sem recarregar a página.
- **SC-006**: Em nenhum cenário de troca de loja (inclusive com consulta de estoque lenta
  pendente) um saldo ou movimento da loja anterior aparece na nova loja.
- **SC-007**: Um perfil somente leitura de estoque não encontra nenhuma ação de registrar
  movimento; um perfil sem leitura de estoque não vê saldo nem dispara consultas de estoque.
- **SC-008**: O roteiro de validação contra o backend local (saldo zero, entrada inicial, saída
  recusada por saldo insuficiente, ajuste negativo, "Outro" com observação, histórico paginado,
  movimento da produção quando houver, auditor, troca de loja com resposta lenta, rede cortada no
  registro com nova tentativa, tela de 320 px) passa por completo.
- **SC-010**: Em 100% dos casos testados, o custo unitário enviado é o texto exato digitado,
  normalizado, com até seis casas (valores como "0,000001", "12,345678", "1.234,5"), e nunca é
  enviado em saída, ajuste negativo ou sem `inventory.costs.read`.
- **SC-009**: A tabela de etapas do plano mostra a etapa 6 como concluída e o arquivo passa na
  verificação de formatação.

## Assumptions

- **Contrato estável**: o contrato de estoque v1.3.0 e o tipo gerado `inventory.ts` (etapa 5.1)
  já cobrem saldo e movimentos; a etapa não altera contratos nem tipos gerados.
- **Permissões**: leitura usa `inventory.stock.read` e registro usa `inventory.stock.adjust`
  (ADR-003); o servidor exige as mesmas permissões. A página do produto continua exigindo
  `catalog.products.read`.
- **Saldo de variante nunca movimentada**: assume-se que o servidor responde o saldo zero; um
  "não encontrado" na consulta de saldo de uma variante recém-listada é exibido como falha
  ("Saldo indisponível"), não como zero.
- **Fuso**: a API usa UTC; a conversão para o fuso da loja ocorre só na apresentação.
- **Custo unitário**: segue o contrato (ADR-018): opcional, só em entrada e ajuste positivo, exige
  `inventory.costs.read` e `inventory.stock.adjust`; omitido numa entrada de item já valorizado
  significa o custo médio atual. A resposta não ecoa o custo.
- **Perfil sem leitura de catálogo**: `inventory_manager` não alcança a página do produto nesta
  etapa (lacuna registrada no plano, ponto 3); o painel não presume endpoints para contorná-la.
- **Fora do escopo**: exibição de custo, valorização, valorização inicial e reavaliação (etapa 12), limiares
  e consultas de estoque baixo, múltiplos locais, transferências, reservas, estoque de materiais
  (etapa 9), edição ou estorno de movimentos (a API não oferece), nome do autor do movimento e
  exportação do histórico.
- **Variantes arquivadas**: saldo e histórico consultáveis, sem registro de movimento no painel.
- **Mensagens e estilo**: seguem os padrões das etapas 5 e 6 (região de status única da página,
  diálogos modais, módulos de estilo e tokens do Tailwind).
