# Feature Specification: Produtos e variantes — listagem, rascunho, edição, variantes, ativação e arquivamento

**Feature Branch**: `003-produtos-variantes` (nome sugerido; branch ainda não criada)

**Created**: 2026-12-15

**Status**: Draft

**Input**: User description: "Etapa 5 do plano do frontend admin (docs/frontend_admin_plano.md):
Produtos e variantes. Listagem paginada de produtos, criação em rascunho, edição, variantes com
SKU e opções configuráveis; ativação e arquivamento com confirmação. Aceite: produto pode ser
cadastrado gradualmente; estados e restrições são respeitados conforme a API. Desenvolvimento
com TDD."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (Etapa 5 e "Pontos a
resolver" 1 e 2), [contrato de catálogo](../../docs/openapi-admin-catalog.yaml)
(`/admin/catalog/products`, `/variants`; v1.2.0 do backend, ciclo 15),
[ADR-003](../../docs/decisions/ADR-003-autorizacao-equipe-auditoria.md) (papéis e permissões),
[ADR-004](../../docs/decisions/ADR-004-politicas-catalogo.md) (SKU, slug e opções),
[ADR-005](../../docs/decisions/ADR-005-preco-e-ativacao-do-catalogo.md) (rascunho, ativação e
arquivamento), ADR-016 do backend (códigos de erro refinados, produto individual e categorias
do produto; `../fdc_backend/docs/decisions/`), [ADR-013](../../docs/decisions/ADR-013-estado-frontend-redux.md),
[relatório de saída da Parte 1](../../docs/saida-parte-1-admin.md),
[constituição](../../.specify/memory/constitution.md) (v1.3.0),
[spec da identidade](../001-identidade-admin/spec.md),
[spec das categorias](../002-categorias-catalogo/spec.md) (padrões de lista, diálogo e erros).

## Clarifications

### Session 2026-12-15

- Q: A API só substitui a lista completa de categorias de um produto e não permite lê-la (ponto
  1 do plano). O que a Etapa 5 faz com a associação? → A: A associação faz parte da etapa, mas
  fica bloqueada até o backend expor a leitura das associações; o pedido é registrado como
  dependência. As demais histórias seguem sem esperar, e a etapa só é concluída com a
  associação entregue.
- Q: Sem consulta de produto individual (ponto 2 do plano), onde fica a visão de um produto (a
  "página do produto") e de suas variantes? → A: Em página própria cujo endereço identifica o produto; recarregar e abrir o
  link funcionam. Nome, slug e estado vêm da listagem de produtos, percorrida até um teto, e as
  variantes, da consulta por produto.

### Atualização 2026-12-15 — entrega do backend (ciclo 15, ADR-016)

O backend entregou o pedido feito a partir desta spec. As respostas acima foram adequadas:

- **Categorias do produto desbloqueadas**: o contrato passou a ter a leitura completa e sem
  paginação das categorias associadas (ordem por nome, sem diferenciar maiúsculas), e documenta o
  `PUT` como substituição atômica (lista vazia remove todas; IDs repetidos contam uma vez;
  categoria inexistente ou de outra loja responde não encontrado sem alterar nada). A História 6
  deixa de estar bloqueada.
- **Produto individual**: o contrato passou a ter a consulta de um produto. A página do produto
  usa essa consulta e deixa de percorrer a listagem.
- **Conflitos de variante distintos**: o servidor informa se o conflito é de SKU duplicado ou de
  combinação de opções duplicada; outros conflitos continuam genéricos.
- **Limite de deslocamento** (ciclo 14): as listagens recusam deslocamento acima de 10.000 itens.
- Q: A lista de categorias da Etapa 4 não limita a página do endereço e, com o novo limite,
  `?pagina=402` ou maior mostra erro em vez do aviso de fim. Corrigir nesta etapa? → A: Sim; a
  correção entra nesta spec como História 7, com a mesma regra da lista de produtos.

## User Scenarios & Testing *(mandatory)*

Ator principal: **membro da equipe da loja ativa** com acesso ao catálogo. Quem tem escrita do
catálogo (proprietário, administrador, gestor de catálogo) consulta, cria, edita, ativa e
arquiva; quem só tem leitura (auditor) apenas consulta. Pré-condição de todas as histórias:
sessão válida e loja ativa confirmada (Etapa 3).

Estados do produto: **Rascunho** (criado, ainda não ativo), **Ativo** e **Arquivado**. Estados
da variante: **Ativa** e **Arquivada**. Preço, estoque e publicação na vitrine são conceitos
distintos e não fazem parte desta etapa.

### User Story 1 - Consultar os produtos da loja (Priority: P1)

O membro abre a área de produtos e vê os produtos da loja ativa em páginas, com nome, slug,
estado e quantidade de variantes ativas. Pode filtrar por estado e navegar entre páginas. Sem
produtos, vê uma mensagem que explica a lista vazia e, se puder escrever, o convite para criar
o primeiro.

**Why this priority**: é a porta de entrada das demais histórias e já entrega valor a perfis
somente leitura.

**Independent Test**: com uma loja contendo 0, 3 e 30 produtos em estados variados, abrir a
área e verificar lista vazia, uma página, duas páginas e o filtro por estado.

**Acceptance Scenarios**:

1. **Given** loja ativa com produtos e permissão de leitura do catálogo, **When** o membro abre
   a área de produtos, **Then** vê a primeira página com nome, slug, estado (Rascunho, Ativo ou
   Arquivado) e quantidade de variantes ativas de cada produto, e um indicador de carregamento
   enquanto a página não chega.
2. **Given** a página atual está completa, **When** o membro pede a próxima, **Then** vê a página
   seguinte; a partir da segunda página, pode voltar à anterior.
3. **Given** o membro escolhe um estado no filtro, **When** a lista recarrega, **Then** mostra só
   produtos nesse estado, a partir da primeira página; "Todos" remove o filtro.
4. **Given** a loja não tem produtos (ou nenhum no estado filtrado), **When** a área abre,
   **Then** vê o estado de lista vazia adequado; com escrita e sem filtro, vê a ação de criar
   produto.
5. **Given** a página seguinte vem vazia, **When** isso ocorre, **Then** o painel informa que não
   há mais produtos e desabilita o avanço, sem erro.
6. **Given** membro sem leitura do catálogo, **When** navega ao painel, **Then** a área de
   produtos não é oferecida; acesso direto ao endereço mostra aviso de acesso não permitido, sem
   dados.
7. **Given** a consulta falha por indisponibilidade ou rede, **When** isso ocorre, **Then** o
   painel exibe mensagem compreensível com opção de tentar novamente.

---

### User Story 2 - Criar produto em rascunho e editá-lo (Priority: P1)

O membro com escrita cria um produto informando o nome e, opcionalmente, o slug. O produto
nasce em rascunho, sem variantes, e pode ser completado depois. O membro também pode corrigir
nome e slug de um produto existente, em qualquer estado.

**Why this priority**: é o passo "criar produto" do gate de entrega e a base do cadastro
gradual.

**Independent Test**: criar "Camiseta básica" só com o nome, conferir estado Rascunho, slug
gerado e zero variantes; criar outro produto com o mesmo slug e verificar o conflito; renomear
o primeiro e verificar que o slug se manteve.

**Acceptance Scenarios**:

1. **Given** permissão de escrita, **When** o membro informa só o nome e confirma, **Then** o
   produto é criado em Rascunho, o painel confirma o sucesso e mostra o produto com o slug
   atribuído pelo servidor e nenhuma variante, convidando a adicionar a primeira.
2. **Given** nome vazio ou só com espaços, **When** o membro tenta confirmar, **Then** o envio é
   bloqueado com mensagem no campo nome.
3. **Given** o slug informado (ou gerado do nome) já pertence a outro produto da loja, **When**
   o servidor recusa por conflito, **Then** o painel explica que o slug já está em uso, destaca
   o campo slug e mantém os dados.
4. **Given** um produto existente em qualquer estado, **When** o membro abre a edição, **Then**
   o formulário vem com nome e slug atuais; alterar só o nome mantém o slug, e o painel informa
   isso; slug em branco mantém o slug atual.
5. **Given** o servidor recusa por validação (ex.: slug que se reduz a vazio), **When** isso
   ocorre, **Then** o painel exibe mensagem compreensível e mantém os dados.
6. **Given** o envio já foi feito, **When** o membro confirma de novo antes da resposta,
   **Then** nenhum segundo envio ocorre.
7. **Given** a criação falha por rede sem resposta (resultado incerto), **When** isso ocorre,
   **Then** o painel não repete o envio sozinho, avisa que o produto pode ter sido criado,
   atualiza a lista para conferência e mantém os dados para nova tentativa explícita.
8. **Given** o produto em edição não existe mais na loja ativa, **When** o servidor responde
   que não o encontrou, **Then** o painel informa a indisponibilidade, fecha a edição e
   atualiza a lista, sem revelar dados de outra loja.

---

### User Story 3 - Cadastrar e editar variantes com SKU e opções (Priority: P1)

Dentro de um produto, o membro com escrita vê as variantes (ativas e arquivadas) e cria
variantes com SKU obrigatório e zero ou mais opções configuráveis (pares nome/valor livres,
como "Tamanho: M" e "Cor: Azul"). Um item sem opções é uma variante com conjunto de opções
vazio. O membro pode editar SKU e opções de variantes ativas.

**Why this priority**: é o passo "criar variante" do gate de entrega e condição para ativar o
produto, definir preço (Etapa 6) e registrar estoque (Etapa 7).

**Independent Test**: no produto "Camiseta básica", criar "cam-azul-m" com Tamanho M e Cor
Azul; criar outra com o mesmo SKU (conflito); criar outra com as mesmas opções escritas em
outra caixa (conflito); criar uma sem opções; editar a primeira trocando Tamanho para G e
conferir que Cor Azul foi preservada.

**Acceptance Scenarios**:

1. **Given** um produto da loja ativa, **When** o membro o abre, **Then** vê suas variantes com
   SKU, opções e estado (Ativa/Arquivada), com estados de carregamento, lista vazia e falha.
2. **Given** permissão de escrita, **When** o membro informa SKU e opções e confirma, **Then** a
   variante é criada como Ativa e aparece com o SKU devolvido pelo servidor (sem espaços nas
   extremidades e em maiúsculas); a contagem de variantes ativas do produto é atualizada.
3. **Given** o formulário de variante, **When** o membro adiciona ou remove linhas de opção,
   **Then** pode deixar zero opções; cada linha exige nome e valor não vazios, e nomes de opção
   repetidos na mesma variante (sem diferenciar maiúsculas) são bloqueados antes do envio, com
   mensagem na linha.
4. **Given** SKU vazio ou só com espaços, **When** o membro tenta confirmar, **Then** o envio é
   bloqueado com mensagem no campo SKU.
5. **Given** o SKU já existe em qualquer variante da loja (inclusive arquivada), **When** o
   servidor recusa por SKU duplicado, **Then** o painel explica que o SKU já está em uso, destaca
   o campo SKU e mantém os dados; **Given** outra variante do produto já tem a mesma combinação
   de opções, **When** o servidor recusa por combinação duplicada, **Then** o painel explica isso
   junto às opções e mantém os dados; qualquer outro conflito recebe mensagem genérica de
   conflito, também mantendo os dados.
6. **Given** uma variante ativa, **When** o membro abre a edição, **Then** o formulário vem com
   SKU e **todas** as opções atuais; o envio sempre leva o conjunto completo pretendido, de modo
   que nenhuma opção é removida por omissão.
7. **Given** o produto ou a variante não existe mais na loja ativa, **When** o servidor responde
   que não os encontrou, **Then** o painel informa a indisponibilidade e atualiza os dados, sem
   revelar dados de outra loja.
8. **Given** criação ou edição de variante com resultado incerto, **When** isso ocorre, **Then**
   vale o mesmo tratamento da criação de produto (sem repetição automática, aviso e
   recarga para conferência).

---

### User Story 4 - Ativar, arquivar e reativar produto; arquivar variante (Priority: P2)

O membro com escrita ativa um produto em rascunho quando ele tem ao menos uma variante ativa,
arquiva produtos que não devem mais ser vendidos e pode reativar um produto arquivado. Também
arquiva variantes que deixaram de existir. Toda mudança de estado pede confirmação explícita.

**Why this priority**: completa o ciclo de vida do cadastro gradual; o gate de entrega pode
seguir com o produto em rascunho, mas o aceite exige que estados e restrições sejam respeitados.

**Independent Test**: tentar ativar produto sem variantes (recusa explicada); criar variante e
ativar; tentar arquivar a única variante ativa do produto ativo (recusa explicada); arquivar o
produto, reativá-lo; arquivar uma variante de produto em rascunho.

**Acceptance Scenarios**:

1. **Given** produto em Rascunho ou Arquivado, **When** o membro aciona "Ativar"/"Reativar",
   **Then** o painel pede confirmação com o nome do produto; cancelar não envia nada.
2. **Given** o produto tem ao menos uma variante ativa, **When** o membro confirma, **Then** o
   produto passa a Ativo, o painel confirma o sucesso e o estado exibido é atualizado.
3. **Given** o produto não tem variante ativa, **When** o servidor recusa a ativação, **Then** o
   painel explica que é preciso ao menos uma variante ativa e oferece adicionar variante; quando
   a contagem conhecida já é zero, o painel antecipa essa orientação junto à ação.
4. **Given** produto em Rascunho ou Ativo, **When** o membro confirma "Arquivar", **Then** o
   produto passa a Arquivado; a confirmação explica que ele deixa de estar ativo e pode ser
   reativado depois.
5. **Given** uma variante ativa, **When** o membro confirma "Arquivar variante", **Then** ela
   passa a Arquivada; a confirmação mostra o SKU e explica que a ação não pode ser desfeita no
   painel, que o SKU continua reservado e que o preço é preservado.
6. **Given** a variante é a última ativa de um produto Ativo, **When** o servidor recusa o
   arquivamento por conflito, **Then** o painel explica que é preciso arquivar o produto antes
   e mantém a variante ativa.
7. **Given** uma mudança de estado com resultado incerto, **When** isso ocorre, **Then** o
   painel não repete o envio sozinho, avisa que a mudança pode ter sido aplicada e recarrega os
   dados para conferência.
8. **Given** membro somente leitura, **When** abre produtos ou variantes, **Then** não vê
   ações de ativar, arquivar ou reativar.

---

### User Story 5 - Perfil somente leitura e troca de loja (Priority: P2)

O auditor consulta produtos e variantes sem ver ações de escrita. Ao trocar de loja, nenhum
produto, variante, filtro, página ou formulário da loja anterior permanece visível ou é
enviado.

**Why this priority**: exigência do gate de entrega (perfil sem escrita e duas lojas) e do
isolamento entre lojas.

**Independent Test**: como auditor, verificar ausência de criar, editar, ativar e arquivar;
com a conta de duas lojas, abrir um produto na loja A, trocar para a B (inclusive com resposta
lenta da A pendente) e verificar que só dados da B aparecem.

**Acceptance Scenarios**:

1. **Given** membro só com leitura do catálogo, **When** abre produtos e variantes, **Then** vê
   os dados sem nenhuma ação de escrita.
2. **Given** a interface permitiu uma ação mas o servidor responde acesso negado, **When** isso
   ocorre, **Then** o painel exibe aviso de permissão insuficiente e mantém os dados.
3. **Given** dados de produtos ou variantes da loja A abertos ou carregando, **When** o membro
   troca para a loja B, **Then** tudo da A é descartado, respostas atrasadas da A são ignoradas
   e a área volta à lista de produtos da B na primeira página, sem filtro.
4. **Given** formulário de produto ou variante com alterações não salvas, **When** o membro
   tenta trocar de loja ou sair, **Then** vale a confirmação de descarte da Etapa 3.
5. **Given** a sessão terminou, **When** qualquer operação recebe resposta de não autenticado,
   **Then** vale o fluxo da sessão renovável, sem repetir automaticamente nenhuma mutação.

---

### User Story 6 - Associar categorias ao produto (Priority: P3)

Na página do produto, o membro vê as categorias associadas e, com escrita, escolhe as categorias
da loja que se aplicam ao produto (várias). Como a API substitui a lista inteira, o painel só
oferece a edição depois de conhecer as associações atuais, e envia sempre a lista completa
pretendida.

**Why this priority**: não está no caminho mínimo do gate de entrega, mas está no escopo da
Etapa 5 por decisão do usuário (Clarifications, 2026-12-15).

**Independent Test**: com "Roupas" e "Camisetas" cadastradas, associar ambas a "Camiseta
básica", recarregar a página e conferir as duas; remover "Roupas" e conferir que "Camisetas"
continua associada.

**Acceptance Scenarios**:

1. **Given** um produto com categorias associadas, **When** o membro abre sua página, **Then**
   vê os nomes das categorias associadas, na ordem devolvida pelo servidor (por nome), ou a
   indicação de que não há nenhuma.
2. **Given** permissão de escrita, **When** o membro abre a edição de categorias, **Then** as
   associadas atuais vêm marcadas, e as opções incluem as categorias da loja até o teto de 1.000,
   com filtro por texto (mesmo conjunto da Etapa 4); uma categoria associada fora das opções
   carregadas continua marcada e é preservada no envio.
3. **Given** o membro marca ou desmarca categorias e confirma, **Then** o envio leva a lista
   completa pretendida, e a página mostra as associações confirmadas pelo servidor; desmarcar
   todas e confirmar remove todas as associações.
4. **Given** as associações atuais não puderam ser lidas, **When** isso ocorre, **Then** a edição
   não é oferecida e o painel mostra a falha com opção de tentar novamente; nenhum envio parcial
   ocorre.
5. **Given** uma categoria escolhida deixou de existir, **When** o servidor responde não
   encontrado, **Then** o painel explica que uma das categorias (ou o produto) não está mais
   disponível e que nenhuma associação foi alterada, recarrega o produto, as associações e as
   opções, e mantém o formulário aberto com a seleção restante; se o produto deixou de existir,
   vale a mensagem neutra de produto não disponível.
6. **Given** membro somente leitura, **When** abre a página, **Then** vê as categorias
   associadas sem a ação de editá-las.

---

### User Story 7 - Correção da Etapa 4: página de categorias além do limite do servidor (Priority: P2)

A lista de categorias passa a respeitar o deslocamento máximo de 10.000 itens aceito pelo
servidor. Uma página no endereço que ultrapassaria esse limite é tratada como além do fim, igual
à lista de produtos, e a navegação não avança além dele.

**Why this priority**: corrige uma regressão causada pelo limite novo do backend (ciclo 14) numa
tela já entregue. Hoje a tela mostra erro onde a FR-003a da [spec das
categorias](../002-categorias-catalogo/spec.md) exige o aviso de fim.

**Independent Test**: abrir `/categorias?pagina=402` e `?pagina=999999` e ver o aviso de fim, sem
erro e sem consulta à lista; abrir `?pagina=401` numa loja com poucas categorias e ver o mesmo
aviso, agora com a consulta feita.

**Acceptance Scenarios**:

1. **Given** uma página no endereço cujo deslocamento passaria de 10.000 itens (acima da 401),
   **When** a área de categorias abre, **Then** o painel mostra o aviso de fim com a opção de ir
   à primeira página, sem consultar a lista e sem mensagem de erro.
2. **Given** o membro está na última página permitida (401) e ela veio completa, **When** olha a
   navegação, **Then** o avanço está desabilitado.
3. **Given** páginas dentro do limite, **When** o membro navega, **Then** o comportamento da
   Etapa 4 continua igual (paginação, página inválida, aviso de fim, troca de loja).
4. **Given** a montagem das opções de categoria pai (teto de 1.000), **When** ocorre, **Then** fica
   dentro do limite e não muda.

---

### Edge Cases

- Página do produto aberta pelo endereço ou recarregada: o painel consulta o produto; se o
  servidor responder não encontrado (não existe ou é de outra loja), mostra a mesma mensagem
  neutra de "produto não disponível", com link para a lista, sem revelar se ele existe em outra
  loja.
- Endereço de produto com identificador malformado: mesma mensagem neutra, sem consulta.
- Produto alterado em outra sessão enquanto a página está aberta: após cada mutação, nome,
  estado e variantes são recarregados.
- Contagem de variantes: a lista mostra só variantes **ativas**; um produto com apenas
  variantes arquivadas mostra zero.
- SKU com minúsculas ou espaços: o painel exibe o valor devolvido pelo servidor, não o digitado.
- Opções com espaços nas extremidades: o servidor remove; nomes e valores que diferem só em
  maiúsculas contam como iguais na unicidade da combinação.
- Ordem das opções: o painel exibe as opções na ordem devolvida pelo servidor; não é
  significativa para a unicidade.
- Variante arquivada: exibida com seu estado, sem ação de editar nem de arquivar; não há
  desarquivar.
- Arquivar variante já arquivada (ex.: outra sessão): o servidor aceita sem erro; o painel
  apenas atualiza os dados.
- Ativar produto já ativo ou arquivar já arquivado (outra sessão): o painel atualiza os dados
  e mostra o estado real, sem erro.
- Edição simultânea: vale a última gravação confirmada; após cada mutação os dados são
  recarregados.
- Lista mudou entre páginas: itens podem se repetir ou ser pulados (ordem do servidor, mais
  recentes primeiro); aceitável.
- Endereço com página ou filtro inválidos: primeira página sem filtro, nunca erro.
- Página no endereço tão alta que o deslocamento passaria de 10.000 itens (acima da página 401
  com 25 itens): tratada como além do fim, com o aviso de fim e a opção de ir à primeira página,
  sem consultar o servidor; o avanço não leva além desse limite.
- Código de conflito não reconhecido em variante: tratado como conflito genérico, pelo status.
- Muitas opções numa variante: o formulário continua utilizável; não há limite imposto pelo
  painel além do que o servidor recusar.
- Nomes, SKUs e opções com caracteres especiais ou marcação: exibidos como texto.
- Tela estreita (320 px): listas, formulários e confirmações sem rolagem horizontal.

## Requirements *(mandatory)*

### Functional Requirements

**Listagem de produtos**

- **FR-001**: O painel MUST oferecer a área de produtos apenas a membros cuja loja ativa conceda
  leitura do catálogo; acesso direto sem essa permissão MUST exibir aviso sem dados.
- **FR-002**: O painel MUST listar os produtos da loja ativa em páginas de 25, na ordem do
  servidor, com nome, slug, estado e quantidade de variantes ativas.
- **FR-003**: O painel MUST permitir filtrar por estado (Todos, Rascunho, Ativo, Arquivado);
  mudar o filtro MUST voltar à primeira página.
- **FR-004**: Página e filtro MUST constar no endereço, de modo que recarregar, abrir o link ou
  usar voltar/avançar mostre a mesma página e filtro; valores inválidos MUST levar à primeira
  página sem filtro; página além do fim, inclusive a que excederia o deslocamento máximo de
  10.000 itens aceito pelo servidor, MUST mostrar o aviso de fim com opção de ir à primeira.
- **FR-005**: Lista vazia, carregamento e falha (com tentar novamente) MUST ter estados
  distintos; página seguinte vazia MUST ser tratada como fim da lista.

**Produto**

- **FR-006**: Membros com escrita MUST poder criar produto com nome obrigatório e slug opcional;
  o produto nasce em Rascunho, sem variantes. Sem escrita, nenhuma ação de escrita de produto ou
  variante MUST ser exibida.
- **FR-007**: Membros com escrita MUST poder editar nome e slug de produto em qualquer estado;
  slug em branco MUST manter o atual, e o painel MUST informar que alterar o nome não altera o
  slug.
- **FR-008**: Após criar um produto, o painel MUST levar o membro à página desse produto para
  adicionar variantes, viabilizando o cadastro gradual.
- **FR-009**: Nome vazio ou só com espaços MUST ser bloqueado antes do envio, com mensagem no
  campo.
- **FR-010**: Conflito ao salvar produto MUST ser exibido como "slug já em uso" no campo slug,
  mantendo os dados.

**Página do produto**

- **FR-010a**: Cada produto MUST ter uma página própria, alcançável a partir da lista, cujo
  endereço identifica o produto; recarregar ou abrir o link MUST mostrar o mesmo produto, e a
  página MUST oferecer o retorno à lista preservando página e filtro de origem quando
  conhecidos.
- **FR-010b**: A página MUST obter nome, slug, estado e quantidade de variantes ativas pela
  consulta do produto individual; não encontrado MUST exibir a mensagem neutra de produto não
  disponível. A edição, as mudanças de estado, as variantes e as categorias do produto ficam
  nessa página.

**Variantes**

- **FR-011**: A página do produto MUST listar suas variantes (ativas e arquivadas) com SKU,
  opções e estado, com estados de carregamento, vazio e falha, paginando quando necessário.
- **FR-012**: Membros com escrita MUST poder criar variante com SKU obrigatório e zero ou mais
  opções nome/valor, adicionando e removendo linhas livremente.
- **FR-013**: Antes do envio, o painel MUST bloquear SKU vazio, opção com nome ou valor vazio e
  nomes de opção repetidos na mesma variante (sem diferenciar maiúsculas), com mensagem no
  campo ou na linha correspondente.
- **FR-014**: Membros com escrita MUST poder editar SKU e opções de variantes ativas; o
  formulário MUST vir com todas as opções atuais, e o envio MUST levar o conjunto completo
  pretendido, nunca removendo opções por omissão.
- **FR-015**: Conflitos ao salvar variante MUST ser explicados conforme o motivo informado pelo
  servidor, mantendo os dados: SKU duplicado como "SKU já usado na loja (inclusive em variante
  arquivada)", associado ao campo SKU; combinação duplicada como "outra variante deste produto
  já tem essas opções", associado às opções; demais conflitos ou motivo não reconhecido, com
  mensagem genérica de conflito.
- **FR-016**: Após criar ou editar variante, o painel MUST exibir o SKU e as opções devolvidos
  pelo servidor e atualizar a contagem de variantes ativas do produto.

**Estados e confirmações**

- **FR-017**: Ativar (de Rascunho), reativar (de Arquivado), arquivar produto (de Rascunho ou
  Ativo) e arquivar variante (de Ativa) MUST exigir confirmação explícita com o nome do produto
  ou o SKU da variante; cancelar MUST NOT enviar nada. Só as transições válidas para o estado
  exibido MUST ser oferecidas.
- **FR-018**: Recusa de ativação por falta de variante ativa MUST ser explicada com orientação
  para adicionar variante; quando a contagem conhecida for zero, o painel MUST antecipar a
  orientação junto à ação, deixando a decisão final ao servidor.
- **FR-019**: A confirmação de arquivar variante MUST informar que não há desarquivamento no
  painel, que o SKU continua reservado e que o preço é preservado; a recusa por ser a última
  variante ativa de produto ativo MUST explicar que é preciso arquivar o produto antes.
- **FR-020**: Após qualquer mudança de estado confirmada, o painel MUST exibir confirmação de
  sucesso e recarregar os dados para mostrar o estado real.

**Categorias do produto**

- **FR-020a**: A página do produto MUST exibir as categorias associadas, lidas do servidor na
  ordem devolvida, ou a indicação de que não há nenhuma.
- **FR-020b**: Membros com escrita MUST poder editar as associações com seleção múltipla,
  partindo das associações atuais lidas do servidor; a edição MUST NOT ser oferecida enquanto
  essa leitura não tiver sucesso. O envio MUST levar a lista completa pretendida (lista vazia
  quando o membro desmarcar todas), e associações fora das opções carregadas MUST ser
  preservadas.
- **FR-020c**: Recusa por não encontrado na associação MUST ser explicada sem perda da seleção,
  informando que nenhuma associação foi alterada, com recarga do produto, das associações e
  das opções.

**Erros (o servidor é a autoridade)**

- **FR-021**: Recusas por validação MUST ser exibidas de forma compreensível mantendo os dados;
  acesso negado MUST exibir aviso de permissão insuficiente; indisponibilidade ou falha de rede
  MUST ser explicada mantendo os dados.
- **FR-022**: Produto ou variante não encontrados MUST ser informados como indisponíveis,
  fechando formulário ou confirmação e atualizando os dados, sem revelar dados de outra loja.
- **FR-023**: Nenhuma mutação (criar, editar, ativar, arquivar) com resultado incerto MUST ser
  repetida automaticamente; o painel MUST avisar que ela pode ter sido aplicada, recarregar os
  dados e permitir nova tentativa só por ação explícita.
- **FR-024**: Enquanto um envio estiver em andamento, MUST NOT ser possível disparar outro do
  mesmo formulário ou confirmação.
- **FR-025**: Sessão não autenticada MUST seguir o fluxo da sessão renovável; apenas consultas
  podem ser repetidas automaticamente após renovação.

**Isolamento de loja**

- **FR-026**: Ao trocar de loja ou sair, o painel MUST descartar produtos, variantes, filtro,
  página e formulários da loja anterior e ignorar respostas pendentes dela; formulários com
  alterações MUST seguir a confirmação de descarte da Etapa 3.
- **FR-027**: Durante a troca de loja, operações de produtos e variantes MUST ficar bloqueadas.

**Qualidade**

- **FR-028**: Formulários e confirmações MUST seguir o padrão de diálogo da Etapa 4: foco ao
  abrir e retorno à ação de origem (ou ao título) ao fechar; fechar com alterações não salvas
  MUST pedir confirmação de descarte.
- **FR-029**: Telas, formulários e confirmações MUST ser utilizáveis a 320 px sem rolagem
  horizontal, com campos rotulados e erros associados e anunciados a tecnologias assistivas.
- **FR-030**: Nomes, slugs, SKUs e opções MUST ser exibidos como texto, nunca como marcação.

**Correção da Etapa 4**

- **FR-031**: A lista de categorias MUST tratar a página do endereço cujo deslocamento passaria de
  10.000 itens como além do fim (aviso de fim com opção de ir à primeira página), sem consultar o
  servidor, e MUST NOT oferecer avanço a partir da última página permitida. Os demais
  comportamentos da Etapa 4 MUST permanecer iguais, verificados pelos testes já existentes.

### Key Entities *(include if feature involves data)*

- **Produto**: item comercial da loja. Atributos: identificador, nome (obrigatório), slug (único
  entre produtos da loja; gerado se omitido; estável ao renomear), estado (Rascunho, Ativo,
  Arquivado) e quantidade de variantes ativas.
- **Variante**: unidade comercial de um produto, que receberá preço e estoque nas etapas
  seguintes. Atributos: identificador, produto, SKU (obrigatório, normalizado em maiúsculas,
  único na loja inclusive entre arquivadas), opções e estado (Ativa, Arquivada).
- **Opção de variante**: par nome/valor livre (ex.: Tamanho/M); nomes não se repetem na mesma
  variante e a combinação de opções é única dentro do produto.
- **Associação produto–categoria**: conjunto de categorias da loja aplicadas a um produto
  (várias por produto); substituído por inteiro a cada alteração.
- **Página da lista de produtos**: recorte por tamanho, deslocamento e filtro de estado, na ordem do
  servidor, sem total informado.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um lojista cria um produto em rascunho e sua primeira variante com duas opções em
  menos de 2 minutos, sem ajuda, na sessão de validação com o backend local.
- **SC-002**: Um produto pode ser criado, deixado em rascunho e completado em outra sessão
  (variantes e ativação) sem perda de dados.
- **SC-003**: 100% das recusas de conflito, validação, não encontrado, acesso negado e
  indisponibilidade levam a mensagem compreensível sem perda dos dados digitados, verificado por
  testes automatizados de cada caso.
- **SC-004**: Nenhuma edição de variante remove opções sem remoção explícita pelo membro.
- **SC-005**: Um perfil somente leitura não encontra nenhuma ação de criar, editar, ativar,
  reativar ou arquivar.
- **SC-006**: Em nenhum cenário de troca de loja (inclusive com resposta lenta pendente) um
  produto ou variante da loja anterior aparece na nova loja.
- **SC-007**: O roteiro de validação contra o backend local (criar rascunho, conflito de slug,
  renomear mantendo slug, criar variantes com e sem opções, conflito de SKU e de combinação,
  editar opções, ativar sem e com variante, arquivar última variante de produto ativo, arquivar
  e reativar produto, auditor, troca de loja, abrir a página do produto pelo link, associar e
  desassociar categorias, e abrir `/categorias?pagina=402`) passa por completo.

## Assumptions

- **Contrato atualizado é pré-requisito**: os contratos `openapi-admin-catalog.yaml` (v1.2.0) e
  `openapi-admin-identity.yaml` (v1.2.0) do backend precisam ser copiados para `docs/` deste
  repositório e os tipos regenerados antes da implementação; as mudanças de identidade (limites,
  `413`, remoção de membro) não alteram o comportamento desta etapa.
- **Categorias associadas sem teto**: a leitura devolve todas as associações; as opções para
  marcar continuam limitadas a 1.000 categorias, como na Etapa 4.
- **Correção da Etapa 4 no escopo** (Clarifications, 2026-12-15): a História 7 altera uma tela já
  entregue, por decisão do usuário; a regra do limite de deslocamento deve ficar no domínio e ser
  a mesma para categorias e produtos, sem outras mudanças na tela de categorias.
- **Permissões**: leitura usa `catalog.products.read`; criar, editar, ativar e arquivar usam
  `catalog.products.write` (ADR-003).
- **Fora do escopo**: preço (Etapa 6), estoque (Etapa 7), publicação na vitrine, exclusão de
  produtos ou variantes (a API não oferece), desarquivar variante (a API não oferece), busca
  textual e ordenação no cliente.
- **Opções livres por variante**: a API recebe as opções em cada variante; o painel não mantém
  um cadastro separado de dimensões do produto. Sugerir nomes de opção já usados nas variantes
  do produto é conveniência opcional.
- **Edição de variantes arquivadas não é oferecida**: o servidor a aceitaria, mas a variante
  arquivada não volta a ser usada e seu SKU fica reservado; manter a ação só para ativas reduz
  ambiguidade.
- **Conflitos refinados** (ADR-016 do backend): o motivo do conflito de variante vem no código
  do erro; o painel só depende do código para escolher a mensagem e, sem reconhecê-lo, trata o
  conflito pelo status.
- **Ordem e paginação**: produtos e variantes vêm do mais recente ao mais antigo; páginas de 25
  itens; sem total.
- **Mensagens**: o painel usa textos próprios em português por situação, sem depender do texto
  do servidor.
- **Concorrência**: o contrato não tem controle de versão; vale a última gravação confirmada
  (inclusive nas associações de categorias, que o servidor serializa).
- **Processo**: TDD (constituição, princípios VI e VIII): cada comportamento começa por teste
  que falha, cobrindo permissões, troca de loja, erros da API, carregamento e listas vazias; o
  aceite inclui validação com o backend local.
