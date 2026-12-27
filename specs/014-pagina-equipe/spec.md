# Feature Specification: Página de equipe

**Feature Branch**: `main` (sem branch dedicada; nenhuma branch foi solicitada)

**Created**: 2026-12-27

**Status**: Draft

**Input**: User description: "Página 'Equipe' no painel admin: listar membros da loja ativa, trocar
papel, convidar membro e remover membro, respeitando as permissões de leitura e de gestão da equipe
e a regra de dono para remoção. Sem listagem de convites pendentes nem tela de aceite (o backend não
oferece / fora do escopo)."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (escopo: "gestão de equipe"
estava fora; esta etapa foi autorizada pelo usuário em 27/12/2026 e o plano deve registrá-la;
"Pontos a resolver" 7 — convite em português, sem link, "porque o painel não tem tela de convite"),
[contrato de identidade](../../docs/openapi-admin-identity.yaml) (v2.0.0: equipe, convites, troca
de papel e remoção), [ADR-003](../../docs/decisions/ADR-003-autorizacao-equipe-auditoria.md)
(papéis fixos; só o proprietário gere membros e papéis; `administrator` e `auditor` só leem a
equipe; `owner` não pode ser atribuído), [ADR-015](../../docs/decisions/ADR-015-endurecimento-seguranca-admin.md)
(remoção desativa a membership e é auditada; novo convite aceito reativa o membro),
[ADR-027](../../docs/decisions/ADR-027-simplificacao-do-modelo.md) (papel `production_manager`
removido), [constituição](../../.specify/memory/constitution.md) (v1.3.0; Princípios I, III, IV,
VI e VII; UX mínima), [frontend/AGENTS.md](../../frontend/AGENTS.md).

## Clarifications

### Session 2026-12-27

- Q: Como o proprietário troca o papel de um membro? → A: Por um diálogo: o botão "Alterar papel"
  abre o seletor de papel e um botão de confirmar (sem envio automático na linha).
- Q: A linha do próprio usuário logado deve ser destacada? → A: Sim, com "(você)" ao lado do
  e-mail.
- Q: Cada membro mostra as permissões detalhadas ou só o papel? → A: Papel e detalhes: cada membro
  pode ser expandido para mostrar a lista de permissões, com nomes em português.
- Q: A etapa precisa de validação manual com o backend local, além dos testes automatizados? → A:
  Sim: o aceite inclui a validação com o backend local (convite pelo MailCatcher, troca de papel,
  remoção e leitura sem ações por um perfil somente leitura).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver a equipe da loja (Priority: P1)

O proprietário, um administrador ou um auditor abre "Equipe" no menu do painel e vê quem tem acesso
à loja ativa: o e-mail de cada membro, o papel (com o nome em português), qual deles é o
proprietário e qual é ele mesmo ("você"). Cada membro pode ser expandido para mostrar as permissões
que o papel dá, com nomes em português. Quem não tem permissão de ver a equipe não encontra a entrada no menu e, se abrir o
endereço diretamente, recebe uma mensagem de acesso negado sem nenhum dado.

**Why this priority**: é a base das demais ações e já entrega valor sozinha (saber quem acessa a
loja e com qual papel), inclusive para os perfis que só leem.

**Independent Test**: entrar como proprietário, administrador, auditor e gestor de catálogo e
conferir a lista (ou a ausência dela e do item no menu) em cada caso.

**Acceptance Scenarios**:

1. **Given** um usuário com permissão de ver a equipe na loja ativa, **When** ele abre "Equipe",
   **Then** vê todos os membros ativos na ordem do servidor (proprietário primeiro), com e-mail,
   papel em português, a indicação de proprietário e "(você)" na linha do próprio usuário.
2. **Given** a lista exibida, **When** o usuário expande um membro, **Then** vê a lista de
   permissões desse membro, cada uma com nome em português, na ordem do servidor; uma permissão
   sem nome conhecido aparece com o identificador técnico; **When** recolhe, a lista some.
3. **Given** um usuário sem permissão de ver a equipe, **When** ele navega pelo painel, **Then** o
   item "Equipe" não aparece no menu; **When** ele abre o endereço da página, **Then** vê uma
   mensagem de acesso negado e nenhum e-mail.
4. **Given** a lista está sendo carregada, **Then** a página mostra um estado de carregamento;
   **Given** a consulta falha, **Then** mostra uma mensagem de erro com a opção de tentar de novo.
5. **Given** o usuário troca de loja com a página aberta, **Then** a lista da loja anterior some
   imediatamente e só a lista da nova loja é exibida (ou o acesso negado, se lá ele não puder ver a
   equipe).

---

### User Story 2 - Trocar o papel de um membro (Priority: P1)

O proprietário escolhe um membro (que não seja o proprietário) e define um novo papel entre os
papéis atribuíveis. A lista passa a mostrar o novo papel.

**Why this priority**: é a necessidade que motivou a página: administrar os papéis dos usuários.

**Independent Test**: como proprietário, trocar o papel de um gestor de catálogo para auditor e
conferir a lista recarregada; como administrador, conferir que a ação não é oferecida.

**Acceptance Scenarios**:

1. **Given** o proprietário na página, **When** ele escolhe "Alterar papel" de um membro, um
   diálogo abre com o seletor de papel; **When** ele seleciona outro papel e confirma, **Then** a mudança é enviada uma única vez e, ao concluir, a lista mostra
   o novo papel e uma confirmação de sucesso.
2. **Given** o seletor de papel, **Then** ele oferece apenas os papéis atribuíveis (nunca
   "Proprietário") e vem preenchido com o papel atual; confirmar sem mudar o papel não envia nada.
   Mudar o valor do seletor nunca envia a troca sozinho: só o botão de confirmar envia.
3. **Given** a linha do proprietário, **Then** não há ação de alterar papel nem de remover.
4. **Given** um usuário que só lê a equipe (administrador ou auditor), **Then** nenhuma ação de
   alteração, convite ou remoção é exibida.
5. **Given** o servidor recusa a troca (acesso negado, dado inválido, sessão não confirmada,
   indisponibilidade ou falha), **Then** o usuário vê uma mensagem compreensível, o diálogo mantém
   a escolha feita e nada é alterado na lista até uma resposta de sucesso.
6. **Given** o membro não faz mais parte da equipe quando a troca é enviada, **Then** o diálogo
   fecha, o usuário é avisado e a lista é recarregada.

---

### User Story 3 - Convidar um novo membro (Priority: P2)

O proprietário informa o e-mail de uma pessoa e o papel que ela terá. O convite é enviado por
e-mail pelo sistema e a página informa até quando ele vale.

**Why this priority**: permite crescer a equipe pelo painel, mas a loja já funciona com os membros
atuais; depende do envio de e-mail estar configurado no ambiente.

**Independent Test**: como proprietário, convidar um e-mail novo com o papel de gestor de estoque e
conferir a mensagem de sucesso com a validade; repetir com o e-mail de um membro atual e conferir a
mensagem de conflito.

**Acceptance Scenarios**:

1. **Given** o proprietário, **When** ele abre "Convidar membro", informa um e-mail válido e um
   papel atribuível e confirma, **Then** o convite é enviado uma única vez e a página mostra que o
   convite foi enviado, com a data e hora de expiração no horário local.
2. **Given** o e-mail está vazio ou em formato inválido, ou nenhum papel foi escolhido, **Then** o
   envio é bloqueado com a indicação do campo a corrigir.
3. **Given** o e-mail já pertence a um membro ativo da loja, **Then** o usuário vê que essa pessoa
   já faz parte da equipe e o formulário mantém os dados digitados.
4. **Given** o envio de e-mail não está disponível no ambiente, **Then** o usuário vê que o convite
   não pôde ser enviado agora, sem perder os dados digitados.
5. **Given** o convite foi aceito depois, **Then** a pessoa aparece na lista ao recarregar a página
   (a página não lista convites pendentes).

---

### User Story 4 - Remover um membro (Priority: P3)

O proprietário remove o acesso de um membro à loja, após confirmar a ação. O membro deixa de
aparecer na lista.

**Why this priority**: necessário para revogar acesso, mas menos frequente que trocar papéis e
convidar.

**Independent Test**: como proprietário, remover um auditor, confirmar no diálogo e conferir que ele
sumiu da lista; cancelar o diálogo e conferir que nada mudou.

**Acceptance Scenarios**:

1. **Given** o proprietário, **When** ele escolhe "Remover" de um membro, **Then** um diálogo
   pede confirmação citando o e-mail do membro e explicando que ele perde o acesso à loja
   imediatamente e pode voltar por um novo convite.
2. **Given** o diálogo de confirmação, **When** ele confirma, **Then** a remoção é enviada uma
   única vez e, ao concluir, a lista é recarregada sem o membro; **When** ele cancela, **Then**
   nada é enviado.
3. **Given** o servidor nega a remoção (por exemplo, membro já removido), **Then** o diálogo
   fecha, o usuário vê uma mensagem compreensível e a lista é recarregada para refletir o estado
   real.
4. **Given** a remoção falha por sessão não confirmada, indisponibilidade ou falha de conexão,
   **Then** o diálogo continua aberto com a mensagem, sem reenvio automático.

---

### Edge Cases

- A sessão expira durante qualquer consulta ou ação: o painel segue o fluxo de renovação existente
  e, se a renovação for recusada, volta ao login.
- O papel do usuário muda (ou ele é removido) por outra pessoa enquanto a página está aberta: as
  ações seguem orientadas pelas permissões da sessão, e a resposta real do servidor (acesso negado)
  é apresentada sem revelar dados.
- A troca de loja acontece com um diálogo aberto ou uma ação em andamento: o diálogo fecha, a
  resposta atrasada é descartada e nada da loja anterior aparece na nova.
- A loja tem apenas o proprietário: a lista mostra só ele, sem ações na linha, e o convite segue
  disponível para o proprietário.
- O servidor responde um status que o contrato não documenta para a operação (por exemplo,
  limitação de requisições): a página mostra a mensagem genérica de falha, sem reenvio automático.
- E-mails longos e muitos membros: a lista continua legível em tela pequena, sem rolagem
  horizontal da página.
- Clique repetido em confirmar: a ação é enviada uma única vez enquanto está em andamento.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O painel MUST oferecer a área "Equipe" no menu somente a quem tem a permissão de ver
  a equipe na loja ativa.
- **FR-002**: A página MUST listar os membros ativos da loja ativa com e-mail, papel em português,
  indicação de proprietário e "(você)" na linha do usuário logado, na ordem devolvida pelo
  servidor.
- **FR-002a**: Cada membro MUST poder ser expandido e recolhido para mostrar as permissões que o
  servidor informou para ele, com nomes em português para as permissões conhecidas e o
  identificador técnico como alternativa para as desconhecidas.
- **FR-003**: A página MUST tratar carregamento, erro com nova tentativa e acesso negado; acesso
  negado MUST NOT exibir nenhum dado de membros.
- **FR-004**: As ações de alterar papel, convidar e remover MUST aparecer somente para quem tem a
  permissão de gerir a equipe; quem só lê vê a lista sem ações.
- **FR-005**: A linha do proprietário MUST NOT oferecer alterar papel nem remover.
- **FR-006**: A escolha de papel (troca e convite) MUST oferecer somente os sete papéis
  atribuíveis, com nomes em português; "Proprietário" MUST NOT ser oferecido.
- **FR-007**: A troca de papel MUST acontecer num diálogo que parte do papel atual e só envia ao
  confirmar (nunca ao mudar o seletor); confirmar sem mudança não envia; o envio acontece uma única
  vez por confirmação e, após sucesso, a lista é recarregada e a alteração é confirmada ao
  usuário.
- **FR-008**: O convite MUST exigir e-mail em formato válido e papel; após sucesso, MUST informar
  que o convite foi enviado e sua expiração no horário local.
- **FR-009**: O convite MUST apresentar de forma distinta: e-mail já membro da equipe, dado
  inválido, envio de e-mail indisponível, acesso negado, sessão não confirmada e falha genérica,
  mantendo os dados do formulário.
- **FR-010**: A remoção MUST exigir confirmação explícita que cite o e-mail do membro e as
  consequências; após sucesso ou acesso negado, o diálogo MUST fechar e a lista MUST ser
  recarregada; nas demais falhas o diálogo continua aberto com a mensagem.
- **FR-011**: Toda ação MUST tratar a resposta real do servidor como definitiva (as recusas que o
  contrato documenta para a operação: acesso negado, não encontrado, conflito, dado inválido,
  indisponibilidade, sessão expirada; qualquer outra vira falha genérica), sem alterar a lista
  antes de uma resposta de sucesso.
- **FR-012**: Ao trocar de loja ou encerrar a sessão, a página MUST descartar a lista, fechar
  diálogos e ignorar respostas pendentes do contexto anterior.
- **FR-013**: Ações em andamento MUST bloquear novo envio da mesma ação até a resposta.
- **FR-014**: A página MUST funcionar em tela pequena sem rolagem horizontal da página.
- **FR-015**: O plano do Admin MUST registrar a nova etapa e retirar "gestão de equipe" da lista
  de itens fora do escopo, mantendo fora os convites pendentes, o aceite de convite e a
  transferência de propriedade.

### Key Entities

- **Membro da equipe**: pessoa com acesso ativo à loja; tem identificador, e-mail, papel e a
  indicação de proprietário, além da lista de permissões informada pelo servidor. O papel
  determina as permissões, que são fixas por papel.
- **Papel**: um dos papéis fixos da loja. "Proprietário" pertence só a quem criou a loja e não pode
  ser atribuído; os demais (Administrador, Gestor de catálogo, Gestor de materiais, Gestor de
  estoque, Gestor de compras, Gestor de clientes, Auditor) são atribuíveis.
- **Convite**: pedido para que um e-mail entre na loja com um papel; tem identificador e data de
  expiração. Após o envio, o painel não acompanha mais o convite.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: O proprietário troca o papel de um membro em no máximo 3 interações a partir da
  página (abrir, escolher, confirmar) e vê o novo papel na lista em seguida.
- **SC-002**: O proprietário envia um convite em menos de 1 minuto e sabe até quando ele vale.
- **SC-003**: Em 100% dos testes com perfis sem permissão de gerir a equipe, nenhuma ação de
  alteração, convite ou remoção é exibida; com perfis sem permissão de ver a equipe, nenhum e-mail
  de membro é exibido.
- **SC-004**: Em 100% dos testes de troca de loja, nenhum membro da loja anterior aparece depois
  da troca.
- **SC-005**: Cada recusa documentada do servidor para cada operação (acesso negado, não
  encontrado, conflito, dado inválido, indisponibilidade) tem uma mensagem própria e compreensível,
  verificada por teste.
- **SC-006**: O aceite da etapa inclui a validação manual com o backend local, que cobre o fluxo do proprietário (listar, convidar,
  trocar papel, remover) e a leitura sem ações por um administrador ou auditor.

## Assumptions

- As permissões da sessão orientam a interface; o servidor continua a autoridade final. Na prática
  atual, só o proprietário tem a permissão de gerir a equipe, e o servidor também exige ser
  proprietário para remover.
- A lista é pequena e o servidor a devolve inteira, sem paginação; a página não pagina nem filtra.
- As permissões exibidas são as que o servidor devolve para cada membro; o painel só as traduz,
  sem calcular permissões a partir do papel.
- Não há listagem, reenvio nem cancelamento de convites pendentes, nem tela de aceite de convite:
  o backend não oferece a listagem, e o aceite fica para uma etapa futura.
- O e-mail de convite continua sem link para o painel (decisão do backend fora deste escopo).
- O envio de e-mail no ambiente local usa o MailCatcher, como nas etapas anteriores.
- O trabalho é feito na árvore atual, sem branch, commit ou push, que dependem de pedido explícito.
