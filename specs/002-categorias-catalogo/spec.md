# Feature Specification: Categorias do catálogo — listagem, criação, edição com categoria pai e exclusão

**Feature Branch**: `002-categorias-catalogo` (nome sugerido; branch ainda não criada)

**Created**: 2026-12-15

**Status**: Draft

**Input**: User description: "Etapa 4 do plano do frontend admin (docs/frontend_admin_plano.md):
Categorias do catálogo. Listagem paginada, criação e edição de categorias, incluindo categoria
pai. Aceite: hierarquia e conflitos tratados conforme a API. Desenvolvimento com TDD."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (Etapa 4),
[contrato de catálogo](../../docs/openapi-admin-catalog.yaml) (`/admin/catalog/categories`),
[ADR-003](../../docs/decisions/ADR-003-autorizacao-equipe-auditoria.md) (papéis e permissões),
[ADR-004](../../docs/decisions/ADR-004-politicas-catalogo.md) (slug e hierarquia),
[ADR-013](../../docs/decisions/ADR-013-estado-frontend-redux.md),
[relatório de saída da Parte 1](../../docs/saida-parte-1-admin.md),
[constituição](../../.specify/memory/constitution.md) (v1.3.0),
[spec da identidade](../001-identidade-admin/spec.md) (sessão, loja ativa e troca de loja).

## Clarifications

### Session 2026-12-15

- Q: A Etapa 4 deve incluir excluir categoria, além de listar, criar e editar? → A: Sim:
  exclusão com confirmação; a recusa do servidor (categoria com produtos ou subcategorias) é
  explicada ao usuário.
- Q: Como a hierarquia deve aparecer na listagem? → A: Lista simples paginada, na ordem do
  servidor (mais recentes primeiro), com coluna de categoria pai; sem árvore nem caminho
  completo.
- Q: Onde devem abrir os formulários de criar e editar? → A: Em diálogo sobre a lista, sem
  endereço próprio; recarregar a página fecha o formulário.
- Q: A página atual da lista deve ficar no endereço? → A: Sim; valor inválido leva à primeira
  página e página além do fim mostra o aviso de fim com opção de voltar.
- Q: O que fazer se a loja tiver muitas categorias para as opções de pai? → A: Carregar no
  máximo 1.000 categorias (10 consultas de 100); acima disso, avisar que as opções estão
  incompletas; o campo de pai filtra por texto as categorias carregadas.

## User Scenarios & Testing *(mandatory)*

Ator principal: **membro da equipe da loja ativa** com acesso ao catálogo. Quem tem permissão
de escrita do catálogo (proprietário, administrador, gestor de catálogo) consulta, cria e edita
categorias; quem só tem leitura (auditor) apenas consulta. Pré-condição de todas as histórias:
sessão válida e loja ativa confirmada (Etapa 3).

### User Story 1 - Consultar as categorias da loja (Priority: P1)

O membro abre a área de categorias e vê as categorias da loja ativa em páginas, com nome,
identificador de endereço (slug) e categoria pai, quando houver. Pode avançar e voltar entre
páginas. Sem categorias, vê uma mensagem que explica a lista vazia e, se puder escrever, o
convite para criar a primeira.

**Why this priority**: é a base das demais histórias (escolher a pai, localizar o que editar)
e já entrega valor a perfis só de leitura.

**Independent Test**: com uma loja contendo 0, 3 e 30 categorias (algumas com pai), abrir a
área e verificar lista vazia, uma página e duas páginas, incluindo a navegação entre elas.

**Acceptance Scenarios**:

1. **Given** loja ativa com categorias e permissão de leitura do catálogo, **When** o membro abre
   a área de categorias, **Then** vê a primeira página com nome, slug e nome da categoria pai
   (ou a indicação "Sem categoria pai") de cada uma, e um indicador de carregamento enquanto a página
   não chega.
2. **Given** a página atual está completa, **When** o membro pede a próxima, **Then** vê a página
   seguinte; **Given** está numa página posterior à primeira, **When** pede a anterior, **Then**
   volta a ela.
3. **Given** a loja não tem categorias, **When** o membro abre a área, **Then** vê o estado de
   lista vazia; com permissão de escrita, vê a ação de criar categoria; sem ela, não vê.
4. **Given** a página seguinte vem vazia (o total era múltiplo exato do tamanho da página),
   **When** isso ocorre, **Then** o painel informa que não há mais categorias e desabilita o
   avanço, sem exibir erro.
5. **Given** membro sem permissão de leitura do catálogo (ex.: gestor de estoque), **When**
   navega ao painel, **Then** a área de categorias não é oferecida; se acessar seu endereço
   diretamente, vê aviso de acesso não permitido, sem dados.
6. **Given** a consulta falha por indisponibilidade ou rede, **When** isso ocorre, **Then** o
   painel exibe mensagem compreensível com opção de tentar novamente.

---

### User Story 2 - Criar categoria, opcionalmente dentro de outra (Priority: P1)

O membro com escrita cria uma categoria informando nome, opcionalmente um slug e,
opcionalmente, uma categoria pai escolhida entre as da loja. Após a confirmação do servidor, a
nova categoria aparece na lista com o slug definitivo (gerado pelo servidor a partir do nome,
quando não informado).

**Why this priority**: é o primeiro passo do gate de entrega ("criar categoria") e a condição
para a hierarquia existir.

**Independent Test**: criar "Roupas" sem slug, depois "Camisetas" com pai "Roupas", e conferir
na lista os slugs gerados e a relação de pai; repetir com slug já usado e verificar o conflito.

**Acceptance Scenarios**:

1. **Given** permissão de escrita, **When** o membro informa só o nome e confirma, **Then** a
   categoria é criada sem pai, o formulário fecha com confirmação de sucesso e a lista é
   atualizada exibindo o slug atribuído pelo servidor.
2. **Given** existe a categoria "Roupas", **When** o membro cria "Camisetas" escolhendo "Roupas"
   como pai, **Then** a nova categoria aparece com "Roupas" como pai.
3. **Given** o nome está vazio ou só com espaços, **When** o membro tenta confirmar, **Then** o
   envio é bloqueado com mensagem no campo nome.
4. **Given** o slug informado (ou o gerado do nome) já existe em outra categoria da loja,
   **When** o servidor recusa por conflito, **Then** o painel explica que o slug já está em uso,
   destaca o campo slug e mantém todos os dados digitados.
5. **Given** a categoria pai escolhida deixou de existir antes do envio, **When** o servidor
   responde que ela não foi encontrada, **Then** o painel informa que a categoria pai não está
   mais disponível, mantém os demais dados e atualiza as opções de pai.
6. **Given** o servidor recusa os dados por validação, **When** isso ocorre, **Then** o painel
   exibe a mensagem compreensível e mantém os dados.
7. **Given** o envio já foi feito, **When** o membro aciona confirmar de novo antes da resposta,
   **Then** nenhum segundo envio ocorre.
8. **Given** a criação falha por rede sem resposta do servidor (resultado incerto), **When** isso
   ocorre, **Then** o painel não repete o envio sozinho, avisa que a categoria pode ter sido
   criada, atualiza a lista para conferência e mantém os dados para nova tentativa explícita.

---

### User Story 3 - Editar nome, slug e categoria pai (Priority: P2)

O membro com escrita edita uma categoria existente: muda o nome, define outro slug ou troca a
categoria pai (inclusive para "Sem categoria pai"). Alterar o nome não altera o slug; o painel deixa
isso claro. A hierarquia nunca pode virar um ciclo.

**Why this priority**: corrige erros de cadastro e reorganiza a taxonomia, mas o fluxo mínimo
do gate funciona só com criação.

**Independent Test**: com "Roupas" > "Camisetas" > "Básicas", renomear "Camisetas" e verificar
que o slug se manteve; mover "Básicas" para "Sem categoria pai"; tentar tornar "Roupas" filha de "Básicas"
e verificar que o painel não oferece a opção e que, se o servidor recusar, a mensagem de ciclo
aparece.

**Acceptance Scenarios**:

1. **Given** uma categoria existente, **When** o membro abre a edição, **Then** o formulário vem
   preenchido com nome, slug e pai atuais.
2. **Given** o membro altera apenas o nome e confirma, **Then** a categoria é atualizada, o slug
   e o pai permanecem os mesmos e a lista reflete a mudança.
3. **Given** o membro altera o slug para um valor livre, **When** confirma, **Then** a lista
   mostra o slug normalizado pelo servidor.
4. **Given** a edição, **When** o membro escolhe a categoria pai, **Then** as opções excluem a
   própria categoria e todas as suas descendentes conhecidas, e incluem "Sem categoria pai".
5. **Given** a categoria tem pai, **When** o membro escolhe "Sem categoria pai" e confirma, **Then** ela
   passa a ser de nível superior; **Given** o membro não mexe no pai, **Then** o pai atual é
   preservado no envio (nunca removido por omissão).
6. **Given** a nova escolha de pai criaria um ciclo segundo o servidor (ex.: hierarquia mudou
   em outra sessão), **When** o servidor recusa por validação, **Then** o painel explica que a
   categoria não pode ficar dentro de si mesma nem de uma descendente e mantém os dados.
7. **Given** o novo slug conflita com outra categoria, **When** o servidor recusa, **Then** vale
   o mesmo tratamento de conflito da criação.
8. **Given** a categoria em edição não existe mais na loja ativa, **When** o servidor responde
   que não a encontrou, **Then** o painel informa que a categoria não está mais disponível,
   fecha a edição e atualiza a lista, sem revelar dados de outra loja.

---

### User Story 4 - Perfil somente leitura e troca de loja (Priority: P2)

O auditor consulta categorias sem ver ações de escrita. Ao trocar de loja, nenhuma categoria,
página ou formulário da loja anterior permanece visível ou é enviado.

**Why this priority**: é exigência do gate de entrega (perfil sem escrita e duas lojas) e do
isolamento entre lojas.

**Independent Test**: entrar como auditor e verificar ausência de criar/editar; com a conta de
duas lojas, abrir categorias na loja A, trocar para a B (inclusive com resposta lenta da A em
andamento) e verificar que só as categorias da B aparecem.

**Acceptance Scenarios**:

1. **Given** membro só com leitura do catálogo, **When** abre a área, **Then** vê a lista sem
   ações de criar, editar ou excluir.
2. **Given** a interface permitiu uma ação de escrita mas o servidor responde acesso negado,
   **When** isso ocorre, **Then** o painel exibe aviso de permissão insuficiente, mantém os dados
   e não presume outra permissão.
3. **Given** a lista da loja A está aberta ou carregando, **When** o membro troca para a loja B,
   **Then** a lista, a paginação e as opções de pai da A são descartadas e respostas atrasadas
   da A são ignoradas; a área mostra apenas dados da B.
4. **Given** um formulário de categoria com alterações não salvas, **When** o membro tenta
   trocar de loja ou sair, **Then** vale a confirmação de descarte definida na Etapa 3; se
   confirmar, o formulário é descartado sem envio.
5. **Given** a sessão terminou, **When** qualquer operação de categorias recebe resposta de não
   autenticado, **Then** vale o fluxo da sessão (renovação única e, se recusada, retorno ao
   login), sem repetir automaticamente criação, edição ou exclusão.

---

### User Story 5 - Excluir categoria sem uso (Priority: P3)

O membro com escrita exclui uma categoria criada por engano. O painel pede confirmação
explícita antes de enviar. O servidor só permite excluir categorias sem produtos associados e
sem subcategorias; quando recusa, o painel explica o motivo e nada é removido.

**Why this priority**: corrige cadastros equivocados, mas não faz parte do fluxo mínimo do
gate de entrega.

**Independent Test**: criar "Teste" e excluí-la confirmando; tentar excluir "Roupas", que tem a
subcategoria "Camisetas", e verificar a mensagem de recusa com a categoria mantida na lista.

**Acceptance Scenarios**:

1. **Given** permissão de escrita, **When** o membro aciona excluir numa categoria, **Then** o
   painel pede confirmação mostrando o nome da categoria; se o membro cancelar, nada é enviado.
2. **Given** a categoria não tem produtos nem subcategorias, **When** o membro confirma, **Then**
   a categoria é excluída, o painel confirma o sucesso e a lista e as opções de pai são
   atualizadas.
3. **Given** a categoria tem subcategorias ou produtos associados, **When** o servidor recusa
   por conflito, **Then** o painel explica que só é possível excluir categorias sem
   subcategorias e sem produtos associados, e a categoria permanece na lista.
4. **Given** a categoria já não existe na loja ativa, **When** o servidor responde que não a
   encontrou, **Then** o painel informa que ela não está mais disponível e atualiza a lista,
   sem revelar dados de outra loja.
5. **Given** membro só com leitura, **When** abre a área, **Then** a ação de excluir não é
   exibida.
6. **Given** a exclusão falha por rede sem resposta (resultado incerto), **When** isso ocorre,
   **Then** o painel não repete o envio sozinho, avisa que a exclusão pode ter sido aplicada e
   atualiza a lista para conferência.

---

### Edge Cases

- Categoria pai fora da página exibida: o nome do pai aparece mesmo que a pai esteja em outra
  página; se não puder ser identificada, o painel mostra uma indicação neutra, sem erro.
- Muitas categorias: as opções de pai incluem todas as categorias da loja (até 1.000), não só
  as da página atual; acima disso, aviso de opções incompletas.
- Falha numa das consultas que montam as opções de pai: o formulário avisa e oferece tentar
  novamente; o envio continua possível sem pai ou com o pai atual.
- Slug com maiúsculas, acentos ou espaços: o servidor normaliza; o painel exibe o valor
  devolvido, não o digitado.
- Slug informado que se reduz a vazio após normalização: recusa por validação, com mensagem.
- Slug deixado em branco na edição: o slug atual é mantido (não é apagado nem regenerado).
- Nome com espaços nas extremidades: o servidor remove; o painel não precisa replicar a regra
  além de bloquear nome vazio.
- Edição simultânea por outra pessoa: vale a última gravação confirmada pelo servidor; após
  salvar, a lista é recarregada para refletir o estado real.
- Nomes com caracteres especiais ou marcação: exibidos como texto, nunca interpretados.
- Lista mudou entre páginas (criação por outra pessoa): itens podem se repetir ou ser pulados
  na navegação; aceitável, já que a ordenação vem do servidor (mais recentes primeiro).
- Excluir categoria com subcategorias: o painel não tenta excluir as filhas nem desassociar
  produtos; quem decide é o membro, editando ou excluindo cada uma antes.
- Excluir a categoria cujo formulário de edição está aberto: a exclusão só é oferecida fora do
  formulário; uma edição posterior da categoria excluída cai no caso "não encontrada".
- Endereço com página inválida (`abc`, `0`, negativa) ou além do fim: primeira página ou aviso
  de fim, nunca erro.
- Exclusão que esvazia a última página: o painel volta para a página anterior com dados.
- Tela estreita (320 px): lista e formulário sem rolagem horizontal.

## Requirements *(mandatory)*

### Functional Requirements

**Listagem**

- **FR-001**: O painel MUST oferecer a área de categorias apenas a membros cuja loja ativa
  conceda leitura do catálogo; o acesso direto sem essa permissão MUST exibir aviso de acesso
  não permitido sem dados.
- **FR-002**: O painel MUST listar as categorias da loja ativa em páginas de 25 itens, na ordem devolvida pelo servidor, mostrando nome, slug e categoria pai.
- **FR-003**: O painel MUST permitir avançar enquanto a página atual estiver completa e voltar
  a partir da segunda página; página seguinte vazia MUST ser tratada como fim da lista, sem erro.
- **FR-003a**: O número da página MUST constar no endereço da área, de modo que recarregar,
  abrir o link ou usar voltar/avançar do navegador exiba a mesma página; valor ausente,
  não numérico ou menor que 1 MUST exibir a primeira página; página além do fim MUST exibir o
  aviso de fim com opção de ir à primeira página. Ao trocar de loja, a lista MUST voltar à
  primeira página.
- **FR-004**: O painel MUST exibir estados distintos de carregamento, lista vazia e falha (com
  opção de tentar novamente).
- **FR-005**: O nome da categoria pai MUST ser exibido independentemente da página em que a pai
  esteja; quando não for possível identificá-la, MUST haver indicação neutra.

**Criação e edição**

- **FR-006**: Membros com escrita do catálogo MUST poder criar categoria com nome obrigatório,
  slug opcional e categoria pai opcional; sem essa permissão, as ações de criar, editar e excluir MUST
  NOT ser exibidas.
- **FR-007**: Membros com escrita MUST poder editar nome, slug e categoria pai de uma categoria
  existente, com o formulário preenchido pelos valores atuais.
- **FR-007a**: Os formulários de criação e edição e a confirmação de exclusão MUST abrir em
  diálogo sobre a lista, sem endereço próprio, preservando a página atual enquanto estão abertos; fechar o diálogo
  com alterações não salvas MUST pedir confirmação de descarte, e recarregar a página descarta
  o formulário. Ao abrir, o foco MUST ir para o diálogo e, ao fechar, voltar à ação que o abriu ou, se ela
  não existir mais (categoria excluída ou indisponível), ao título da página.
- **FR-008**: Na edição, o envio MUST sempre incluir a categoria pai pretendida (atual,
  escolhida ou "Sem categoria pai"), de modo que o pai nunca seja removido por omissão; slug em branco
  MUST manter o slug atual.
- **FR-009**: O painel MUST informar que alterar o nome não altera o slug.
- **FR-010**: As opções de categoria pai MUST incluir todas as categorias da loja ativa, até o
  teto de 1.000, e "Sem categoria pai"; na edição, MUST excluir a própria categoria e suas descendentes
  conhecidas. O campo de pai MUST permitir filtrar as opções por texto do nome.
- **FR-010a**: Se a loja tiver mais de 1.000 categorias, o painel MUST parar de carregar ao
  atingir o teto e avisar no formulário que as opções de pai estão incompletas; o pai atual de
  uma categoria em edição MUST continuar selecionado e preservado mesmo que esteja fora das
  opções carregadas. A mesma indicação neutra da FR-005 vale para nomes de pai não carregados.
- **FR-011**: Nome vazio ou só com espaços MUST ser bloqueado antes do envio, com mensagem no
  campo.
- **FR-012**: Após criação ou edição confirmadas, o painel MUST exibir confirmação de sucesso e
  recarregar os dados para mostrar o slug e a hierarquia definitivos devolvidos pelo servidor;
  após criar, a lista MUST exibir a primeira página, onde a nova categoria aparece (ordem do
  servidor); após editar, permanece na página atual.
- **FR-013**: Enquanto um envio estiver em andamento, MUST NOT ser possível disparar outro envio
  do mesmo formulário.

**Erros e conflitos (o servidor é a autoridade)**

- **FR-014**: Conflito de slug MUST ser exibido como "slug já em uso" associado ao campo slug,
  mantendo os dados do formulário.
- **FR-015**: Recusa por validação MUST ser exibida de forma compreensível mantendo os dados;
  quando envolver a categoria pai na edição, a mensagem MUST explicar que uma categoria não pode
  ficar dentro de si mesma nem de uma descendente.
- **FR-016**: Categoria pai não encontrada na criação ou na edição MUST ser informada como
  "categoria pai não disponível", mantendo os dados e atualizando as opções de pai; categoria em
  edição ou exclusão não encontrada MUST fechar a edição ou confirmação, informar indisponibilidade e
  atualizar a lista, sem revelar existência de dados de outra loja.
- **FR-017**: Acesso negado MUST exibir aviso de permissão insuficiente, mantendo os dados.
- **FR-018**: Indisponibilidade do servidor ou falha de rede MUST ser exibida de forma
  compreensível, mantendo os dados.
- **FR-019**: Criação, edição ou exclusão com resultado incerto MUST NOT ser repetida automaticamente; o
  painel MUST avisar que a operação pode ter sido aplicada, recarregar a lista e permitir nova
  tentativa somente por ação explícita do membro.
- **FR-020**: Sessão não autenticada MUST seguir o fluxo da sessão renovável (Etapa 3.1); apenas
  consultas podem ser repetidas automaticamente após renovação.

**Isolamento de loja**

- **FR-021**: Ao trocar de loja ou sair, o painel MUST descartar lista, paginação, opções de pai
  e formulários de categorias da loja anterior e ignorar respostas pendentes dela; formulários
  com alterações MUST seguir a confirmação de descarte da Etapa 3.
- **FR-022**: Durante a troca de loja, operações de categorias MUST ficar bloqueadas.

**Qualidade**

- **FR-023**: Lista e formulário MUST ser utilizáveis a 320 px de largura sem rolagem horizontal,
  com campos rotulados e mensagens de erro associadas aos campos e anunciadas a tecnologias
  assistivas.
- **FR-024**: Nomes e slugs MUST ser exibidos como texto, nunca interpretados como marcação.

**Exclusão**

- **FR-025**: Membros com escrita do catálogo MUST poder excluir uma categoria após confirmação
  explícita que mostre seu nome; cancelar MUST NOT enviar nada; sem permissão de escrita, a ação
  MUST NOT ser exibida.
- **FR-026**: Recusa por conflito na exclusão MUST ser explicada como "só é possível excluir
  categorias sem subcategorias e sem produtos associados", mantendo a categoria na lista; o
  painel MUST NOT excluir subcategorias nem alterar associações de produtos para viabilizar a
  exclusão.
- **FR-027**: Após exclusão confirmada, o painel MUST atualizar a lista e as opções de pai; se a
  página atual ficar vazia e não for a primeira, MUST exibir a página anterior.

### Key Entities *(include if feature involves data)*

- **Categoria**: classificação taxonômica de produtos da loja. Atributos: identificador, nome
  (obrigatório), slug (único por loja entre categorias; gerado pelo servidor se omitido;
  estável ao renomear) e categoria pai (opcional, da mesma loja).
- **Hierarquia de categorias**: relação pai/filho entre categorias da mesma loja; cada categoria
  tem no máximo uma pai e a hierarquia não pode conter ciclos.
- **Página de categorias**: recorte da lista definido por tamanho e deslocamento, na ordem do
  servidor; sem total informado.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um lojista cria uma categoria de nível superior e uma subcategoria dela em menos
  de 1 minuto cada, sem ajuda, na sessão de validação com o backend local.
- **SC-002**: 100% das respostas de conflito, validação (incluindo ciclo), não encontrado,
  acesso negado e indisponibilidade levam a uma mensagem compreensível sem perda dos dados
  digitados, verificado por testes automatizados de cada caso.
- **SC-003**: Em nenhum cenário de troca de loja (inclusive com resposta lenta pendente) uma
  categoria da loja anterior aparece na lista ou nas opções de pai da nova loja.
- **SC-004**: Um perfil somente leitura não encontra nenhuma ação de criar, editar ou excluir
  categoria.
- **SC-005**: Nenhuma edição remove a categoria pai de uma categoria sem escolha explícita de
  "Sem categoria pai" pelo membro.
- **SC-006**: O roteiro de validação contra o backend local (criar, criar com pai, conflito de
  slug, renomear mantendo slug, mover, tentativa de ciclo, excluir categoria sem uso, exclusão
  recusada de categoria com subcategoria, auditor, troca de loja) passa por completo.

## Assumptions

- **Exclusão incluída por decisão do usuário** (Clarifications, 2026-12-15): amplia o que o
  plano previa para a Etapa 4 ("listar, criar e editar"); o plano deve ser atualizado ao
  concluir a etapa. Não há exclusão em lote.
- **Associação de categorias a produtos fora do escopo**: pertence à Etapa 5 e depende da lacuna
  de leitura das associações (ponto 1 do plano); esta etapa não envia associações.
- **Permissões**: leitura de categorias usa `catalog.products.read` e criação, edição e
  exclusão usam `catalog.products.write`, as permissões de catálogo existentes (ADR-003); não há permissão
  específica de categorias.
- **Opções de pai e nome do pai**: como a API só lista em páginas (máximo 100 por página, sem
  total nem busca), o painel obtém as categorias da loja percorrendo as páginas, até o teto de
  1.000 (Clarifications, 2026-12-15), para montar as opções de pai e resolver nomes de pai;
  presume-se volume bem menor no MVP. Esse conjunto é descartado na troca de loja.
- **Filtro de descendentes é só orientação**: o painel oculta opções que criariam ciclo com base
  nos dados que conhece, mas a recusa do servidor é definitiva (a hierarquia pode mudar em outra
  sessão).
- **Apresentação** (Clarifications, 2026-12-15): lista simples paginada com a coluna de pai
  (só o nome do pai imediato), na ordem do servidor; árvore, caminho completo, busca e
  ordenação no cliente não fazem parte desta etapa.
- **Sem detalhe individual**: o contrato não tem consulta de uma categoria; por isso a edição
  abre em diálogo a partir dos dados da lista e o resultado é confirmado recarregando a lista.
- **Concorrência**: o contrato não tem controle de versão; vale a última gravação confirmada.
- **Mensagens de erro**: o servidor pode devolver código e mensagem em validações; o painel usa
  textos próprios em português por situação e não depende do texto do servidor.
- **Processo**: desenvolvimento por TDD (constituição, princípios VI e VIII): cada comportamento
  começa por um teste que falha, cobrindo permissões, troca de loja, erros da API, carregamento
  e lista vazia; o aceite inclui validação com o backend local.
