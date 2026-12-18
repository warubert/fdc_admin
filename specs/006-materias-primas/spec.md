# Feature Specification: Matérias-primas — categorias de material, materiais e conversões de unidade

**Feature Branch**: `feat/materias-primas`

**Created**: 2026-12-18

**Status**: Draft

**Input**: User description: "Etapa 8 do plano do Admin (docs/frontend_admin_plano.md, linha
'8. Matérias-primas'): categorias de material; materiais com unidade-base, ativação e inativação;
conversões de unidade. Aceite do plano: quantidades e fatores com até seis casas decimais chegam à
API como strings exatas; conflitos de conversão em uso são exibidos."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (Etapa 8, "Regras
importantes", "Gate de entrega" jornada 2),
[contrato de matérias-primas](../../docs/openapi-admin-materials.yaml) v1.2.0
(`GET /admin/materials/units`; `GET`/`POST /admin/materials/categories`;
`PUT`/`DELETE /admin/materials/categories/{category_id}`; `GET`/`POST /admin/materials`;
`GET`/`PUT /admin/materials/{material_id}`; `PUT /admin/materials/{material_id}/status`;
`GET`/`POST /admin/materials/{material_id}/conversions`;
`DELETE /admin/materials/{material_id}/conversions/{unit_code}`; esquemas `Unit`, `Category`,
`Material`, `MaterialDetails`, `Conversion`),
[ADR-007](../../docs/decisions/ADR-007-materias-primas-e-unidades.md) (unidades fixas por
dimensão, unidade-base imutável, fator canônico do catálogo, conversão em uso não removível,
material inativo consultável, permissões `materials.read`/`materials.manage`),
[ADR-003](../../docs/decisions/ADR-003-autorizacao-equipe-auditoria.md) (papéis),
[ADR-021](../../docs/decisions/ADR-021-engenharia-do-produto.md) (conversão usada por ficha
técnica responde `409`),
[ADR-013](../../docs/decisions/ADR-013-estado-frontend-redux.md),
[ADR-024](../../docs/decisions/ADR-024-estilos-frontend-tailwind.md),
[constituição](../../.specify/memory/constitution.md) (v1.3.0, Princípios I a VIII),
[spec de categorias](../002-categorias-catalogo/spec.md),
[spec de produtos e variantes](../003-produtos-variantes/spec.md) e
[spec de estoque](../005-estoque-variantes/spec.md) (listas paginadas, diálogos, confirmação,
mensagens, troca de loja, resultado incerto).

## Clarifications

### Session 2026-12-18

- Q: Como organizar a navegação das categorias de material, já que existe a área "Categorias" do
  catálogo de produtos? → A: Área única "Materiais" na navegação: lista em `/materiais`, página do
  material (com as conversões) em `/materiais/[materialId]` e categorias de material em
  `/materiais/categorias`, com links entre elas.
- Q: Como tratar o aceite "quantidades e fatores com até seis casas chegam à API como strings
  exatas", se o contrato não aceita fator do cliente e a etapa não envia quantidades? → A:
  Antecipar o analisador de quantidades de material com até seis casas (função de domínio testada,
  sem uso em tela até a etapa 9); os fatores recebidos são exibidos de forma exata; o plano
  registra esse ajuste do aceite.
- Q: Em que branch a etapa é desenvolvida? → A: `feat/materias-primas`, criada a partir da `main`
  atual; sem commit nem push sem pedido do usuário.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Manter as categorias de material (Priority: P1)

O gestor de materiais organiza os insumos da loja em categorias (por exemplo "Tecidos",
"Aviamentos", "Embalagens"): vê a lista paginada, cria uma categoria, renomeia e exclui as que não
estão em uso. Todo material pertence a uma categoria, então este é o primeiro passo do cadastro.

**Why this priority**: sem categoria não é possível cadastrar material; é a base da jornada de
fabricação do gate de entrega.

**Independent Test**: com uma loja sem categorias de material, criar "Tecidos", renomeá-la para
"Tecidos planos", tentar criar "tecidos planos" (recusa por nome repetido) e excluir uma categoria
sem materiais.

**Acceptance Scenarios**:

1. **Given** um membro com `materials.read`, **When** abre as categorias de material, **Then** vê
   a lista paginada (25 por página) com o nome de cada categoria, ou "Nenhuma categoria de material
   cadastrada." quando não houver nenhuma.
2. **Given** um membro com `materials.manage`, **When** cria a categoria "Tecidos", **Then** o
   servidor recebe o nome sem espaços nas pontas, a categoria aparece na lista e um aviso de sucesso
   é anunciado.
3. **Given** já existe "Tecidos", **When** o membro cria ou renomeia outra para "tecidos", **Then**
   o diálogo informa, junto ao campo, que já existe uma categoria com esse nome e mantém os dados.
4. **Given** nome vazio, só com espaços ou com mais de 100 caracteres, **When** o membro tenta
   salvar, **Then** o envio é bloqueado com mensagem junto ao campo.
5. **Given** uma categoria sem materiais, **When** o membro confirma a exclusão, **Then** ela sai
   da lista e um aviso de sucesso é anunciado.
6. **Given** uma categoria usada por algum material, **When** o membro confirma a exclusão,
   **Then** o painel informa que a categoria não pode ser excluída porque tem materiais e a
   mantém na lista.
7. **Given** um membro sem `materials.manage`, **When** abre as categorias de material, **Then**
   não vê as ações de criar, renomear nem excluir.

---

### User Story 2 - Cadastrar e editar materiais com unidade-base (Priority: P1)

O gestor de materiais cadastra cada insumo com nome, categoria e unidade-base (unidade, grama,
quilograma, centímetro, metro, mililitro ou litro). A unidade-base não muda depois da criação; nome
e categoria podem ser editados. A lista de materiais pode ser filtrada por estado (Todos, Ativos,
Inativos).

**Why this priority**: o material é a identidade usada pelo estoque de materiais (etapa 9) e pela
ficha técnica (etapa 11); é o primeiro passo da jornada de fabricação.

**Independent Test**: cadastrar "Tecido algodão" na categoria "Tecidos" com unidade-base metro,
conferir que ele aparece na lista com categoria, unidade-base e estado "Ativo", abrir sua página e
editar o nome; conferir que a unidade-base não é editável.

**Acceptance Scenarios**:

1. **Given** um membro com `materials.read`, **When** abre os materiais, **Then** vê a lista
   paginada (25 por página) com nome, categoria, unidade-base e estado de cada material, ou
   "Nenhum material cadastrado." quando não houver nenhum.
2. **Given** a lista de materiais, **When** o membro escolhe o filtro "Ativos" ou "Inativos",
   **Then** a lista mostra somente os materiais nesse estado, e o filtro e a página constam no
   endereço (recarregar mantém a mesma visão).
3. **Given** um membro com `materials.manage` e ao menos uma categoria de material, **When** cria
   "Tecido algodão" na categoria "Tecidos" com unidade-base "Metro (m)", **Then** o servidor recebe
   nome, categoria e unidade-base; após a confirmação o painel leva o membro à página do material.
4. **Given** o formulário de criação, **When** o membro escolhe a unidade-base, **Then** o painel
   informa que a unidade-base não poderá ser alterada depois.
5. **Given** a loja não tem categorias de material, **When** o membro tenta criar um material,
   **Then** o painel informa que é preciso criar uma categoria antes e oferece o caminho para as
   categorias de material.
6. **Given** nome vazio, só com espaços ou acima de 200 caracteres, ou categoria ou unidade-base
   não escolhida, **When** o membro tenta salvar, **Then** o envio é bloqueado com mensagem junto
   ao campo.
7. **Given** a página de um material, **When** o membro edita nome ou categoria, **Then** o servidor
   recebe nome e categoria (nunca a unidade-base), e a página mostra os novos dados.
8. **Given** a categoria escolhida deixou de existir (não encontrado), **When** o membro salva,
   **Then** o painel informa que a categoria não está mais disponível, mantém os dados e recarrega
   as opções de categoria.
9. **Given** a página de um material aberta pelo endereço (recarga ou nova aba), **When** carrega,
   **Then** mostra nome, categoria, unidade-base, estado e conversões; material inexistente, de
   outra loja ou com identificador inválido mostra "Este material não está disponível." sem
   revelar dados.

---

### User Story 3 - Ativar e inativar materiais (Priority: P2)

O gestor de materiais inativa um insumo que não usa mais e o reativa quando volta a usá-lo. O
material inativo continua consultável, mas não aceita novos movimentos de estoque nem entra em
rascunhos de ficha técnica.

**Why this priority**: controla o uso dos insumos sem apagar histórico; depende do cadastro.

**Independent Test**: inativar um material ativo com confirmação, conferir o estado "Inativo" na
página e no filtro "Inativos", e reativá-lo.

**Acceptance Scenarios**:

1. **Given** um material ativo e um membro com `materials.manage`, **When** escolhe "Inativar",
   **Then** o painel pede confirmação explicando que o material continua consultável, mas não
   aceitará novos movimentos de estoque nem novas fichas técnicas; após confirmar e o servidor
   aceitar, o estado passa a "Inativo" e um aviso de sucesso é anunciado.
2. **Given** um material inativo, **When** o membro escolhe "Reativar" e confirma, **Then** o
   estado passa a "Ativo".
3. **Given** a mudança de estado falha (rede, indisponibilidade, resposta inesperada), **When** a
   resposta chega, **Then** o painel informa a falha ou o resultado incerto, não repete sozinho e
   mantém o estado anterior exibido até nova consulta.
4. **Given** um membro sem `materials.manage`, **When** abre a página do material, **Then** vê o
   estado, mas não as ações de inativar ou reativar.

---

### User Story 4 - Habilitar e remover conversões de unidade (Priority: P2)

Na página do material, o gestor de materiais vê as unidades permitidas (a unidade-base sempre, e as
demais habilitadas) com o fator de conversão para a unidade-base, e habilita outra unidade da mesma
dimensão (por exemplo "Centímetro" num material em metros). O fator vem do catálogo fixo do
servidor; o painel nunca pede nem envia fator. Uma conversão já usada por movimento de estoque ou
por ficha técnica não pode ser removida, e o painel explica isso.

**Why this priority**: conversões permitem registrar movimentos e fichas na unidade de compra ou
de consumo (etapas 9 e 11); fazem parte do aceite da etapa ("conflitos de conversão em uso são
exibidos").

**Independent Test**: num material em metros, habilitar "Centímetro (cm)" e conferir "1 cm =
0,01 m"; tentar remover a unidade-base (ação ausente); remover a conversão não usada; e, com uma
conversão em uso, conferir a mensagem de conflito.

**Acceptance Scenarios**:

1. **Given** a página de um material, **When** carrega, **Then** a seção de conversões lista a
   unidade-base (marcada como tal) e as unidades habilitadas, cada uma com o fator para a
   unidade-base exibido de forma exata a partir do texto recebido (por exemplo "1 cm = 0,01 m",
   "1 kg = 1.000 g"), sem arredondar.
2. **Given** um membro com `materials.manage`, **When** escolhe "Habilitar unidade", **Then** só
   são oferecidas as unidades da mesma dimensão da unidade-base ainda não habilitadas; o servidor
   recebe somente o código da unidade.
3. **Given** todas as unidades da dimensão já estão habilitadas (ou a dimensão só tem a
   unidade-base, como "Unidade"), **When** a página é exibida, **Then** a ação de habilitar não é
   oferecida e o painel informa que não há outras unidades compatíveis.
4. **Given** a conversão foi habilitada, **When** o servidor confirma, **Then** ela aparece na
   lista com o fator devolvido pelo servidor e um aviso de sucesso é anunciado.
5. **Given** o servidor recusa a habilitação com conflito (unidade já habilitada) ou validação
   (dimensão incompatível), **When** a resposta chega, **Then** o painel informa o motivo e
   recarrega as conversões.
6. **Given** uma conversão não usada, **When** o membro confirma a remoção, **Then** ela sai da
   lista e um aviso de sucesso é anunciado.
7. **Given** uma conversão usada por movimento de estoque ou por item de ficha técnica, **When** o
   membro confirma a remoção, **Then** o painel informa que a conversão está em uso (movimentos
   registrados ou ficha técnica) e não pode ser removida, e ela continua na lista.
8. **Given** a unidade-base, **When** a lista é exibida, **Then** ela não tem ação de remover.
9. **Given** um membro sem `materials.manage`, **When** abre a página do material, **Then** vê as
   conversões, sem ações de habilitar ou remover.

---

### User Story 5 - Perfis, navegação, sessão e troca de loja (Priority: P2)

O painel mostra a área de materiais somente a quem tem `materials.read`; quem só lê (gestor de
estoque, auditor, gestor de compras, gestor de produção) consulta tudo sem ações de escrita. Ao
trocar de loja ou encerrar a sessão, categorias, materiais, conversões e consultas pendentes da
loja anterior são descartados.

**Why this priority**: isolamento de loja e permissões são requisitos da constituição.

**Independent Test**: entrar com o auditor e não encontrar ações de escrita; entrar com o gestor
de catálogo (sem `materials.read`) e não ver a área; trocar de loja com uma consulta lenta e
confirmar que nada da loja anterior aparece.

**Acceptance Scenarios**:

1. **Given** um membro sem `materials.read`, **When** usa o painel, **Then** a área de materiais
   não aparece na navegação e, ao abrir o endereço diretamente, vê "Você não tem permissão para
   acessar esta área." sem nenhuma consulta de materiais.
2. **Given** o servidor responde "acesso negado" a uma escrita (permissão revogada), **When** a
   resposta chega, **Then** a mensagem de acesso negado é exibida e os dados do formulário são
   mantidos.
3. **Given** uma consulta de categorias, materiais ou conversões pendente, **When** o membro troca
   de loja, **Then** a resposta atrasada é descartada e a nova loja não mostra dados da anterior; a
   página de um material volta à lista de materiais.
4. **Given** a sessão expirou, **When** uma consulta ou escrita recebe "não autenticado" e a
   renovação é recusada, **Then** o painel volta ao login.
5. **Given** um formulário com dados não salvos, **When** o membro tenta fechá-lo, sair da página
   ou trocar de loja, **Then** o painel pede confirmação de descarte.

---

### User Story 6 - Contrato, tipos gerados e documentação (Priority: P3)

Os tipos gerados do contrato de matérias-primas passam a ser gerados e verificados junto com os
demais, e o plano do Admin registra as evidências da etapa 8.

**Why this priority**: higiene exigida pelo Princípio II e pelo gate de entrega; não muda o
comportamento do painel.

**Independent Test**: rodar a geração de tipos e conferir que o arquivo de materiais existe,
está versionado e não muda; ler a seção de evidências da etapa 8 no plano.

**Acceptance Scenarios**:

1. **Given** a geração de tipos, **When** executada, **Then** gera também os tipos do contrato de
   matérias-primas, e a verificação da CI e das instruções do frontend inclui esse arquivo.
2. **Given** o plano do Admin, **When** a etapa 8 for aceita, **Then** a seção "Evidências da
   etapa 8" registra o que foi entregue, as verificações e o roteiro executado.

---

### Edge Cases

- O contrato não devolve o total de itens: a existência de mais páginas é inferida por uma página
  cheia (tamanho igual ao pedido); uma página seguinte vazia mostra o fim, sem erro. O deslocamento
  máximo aceito é 10.000.
- A lista de categorias usada no formulário de material é carregada em páginas de 100 até a
  última, com teto de 1.000 categorias; acima do teto, o painel avisa que nem todas foram
  carregadas (mesma regra da etapa 4).
- Os nomes e dimensões das unidades vêm de `GET /admin/materials/units`; se essa consulta falhar,
  o painel usa rótulos próprios por código ("Metro (m)") para exibir e não oferece criação nem
  habilitação de conversão até a nova tentativa ter sucesso.
- O fator (`factor_to_base`) é exibido convertendo o texto decimal recebido para o formato
  brasileiro (vírgula decimal, ponto de milhar), sem passar por ponto flutuante e sem remover nem
  acrescentar casas significativas.
- O painel nunca envia quantidade nem fator nesta etapa; a única entrada de conversão é o código
  da unidade. O analisador de quantidades de material (FR-026) fica pronto e testado, mas só é
  usado em tela na etapa 9 (movimentos) e na etapa 11 (ficha).
- Material inativo continua com página, conversões e edição de nome e categoria; o painel não
  impede habilitar ou remover conversão de material inativo (o servidor decide).
- Excluir uma categoria e criar material com ela ao mesmo tempo, em outra aba: o servidor responde
  não encontrado ou conflito, e o painel informa sem perder os dados.
- Renomear categoria não altera materiais já cadastrados além do nome exibido; a lista de
  materiais mostra o nome devolvido pelo servidor (`category_name`).
- Resposta fora do formato (unidade desconhecida, estado desconhecido, fator inválido, material
  diferente do pedido): tratada como falha da consulta, nunca exibida parcialmente.
- Duplo clique ou Enter repetido no salvar envia uma única vez; enquanto salva, o formulário fica
  bloqueado e indica ocupado.
- Criação, edição, mudança de estado, habilitação ou remoção com resultado incerto (rede, resposta
  inesperada, status não documentado como `429`): o painel informa o resultado incerto e não
  repete sozinho; nenhuma dessas rotas usa chave de idempotência no contrato.
- Tela de 320 px: listas, página do material, conversões e diálogos cabem sem rolagem horizontal.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O painel MUST oferecer a área de materiais (materiais e categorias de material)
  somente a membros cuja loja ativa tenha `materials.read`; sem a permissão, a navegação não a
  mostra, o endereço direto mostra a mensagem de permissão e nenhuma consulta de materiais é
  feita.
- **FR-002**: O painel MUST listar as categorias de material da loja ativa em páginas de 25, com
  navegação entre páginas e número da página no endereço; carregamento, lista vazia e falha (com
  nova tentativa) MUST ter estados distintos.
- **FR-003**: Membros com `materials.manage` MUST poder criar e renomear categoria de material
  (nome obrigatório após remover espaços das pontas, até 100 caracteres) e excluir categoria com
  confirmação.
- **FR-004**: Conflito ao salvar categoria MUST ser exibido junto ao campo como nome já existente
  (a comparação do servidor ignora maiúsculas e minúsculas); conflito ao excluir MUST informar que
  a categoria tem materiais e não pode ser excluída.
- **FR-005**: O painel MUST listar os materiais da loja ativa em páginas de 25, com nome, nome da
  categoria, unidade-base e estado, e filtro por estado (Todos, Ativos, Inativos); página e filtro
  MUST constar no endereço.
- **FR-006**: Membros com `materials.manage` MUST poder criar material com nome (obrigatório, até
  200 caracteres), categoria (escolhida entre as categorias de material da loja, até o teto de 1.000 descrito em
  Edge Cases) e
  unidade-base (escolhida entre as unidades do catálogo, agrupadas por dimensão); o painel MUST
  avisar que a unidade-base é imutável e, após a criação, levar à página do material.
- **FR-007**: Sem categorias de material na loja, a criação de material MUST ser substituída por
  uma orientação para criar uma categoria antes, com o caminho para as categorias de material.
- **FR-008**: Cada material MUST ter uma página própria, alcançável pela lista e pelo endereço, que
  obtém o material e suas conversões do servidor e mostra nome, categoria, unidade-base, estado e
  conversões; material inexistente, de outra loja ou com identificador inválido MUST mostrar "Este
  material não está disponível.".
- **FR-009**: Membros com `materials.manage` MUST poder editar nome e categoria na página do
  material; o envio MUST conter nome e categoria pretendidos e MUST NOT conter unidade-base.
- **FR-010**: Categoria não encontrada ao criar ou editar material MUST ser informada como
  categoria indisponível, mantendo os dados e recarregando as opções de categoria; na edição, como
  o contrato não distingue categoria e material no `404`, o painel MUST também consultar o material
  de novo e, se ele não existir mais, mostrar "Este material não está disponível.".
- **FR-011**: Membros com `materials.manage` MUST poder inativar material ativo e reativar material
  inativo, com confirmação que explica as consequências; após a confirmação do servidor, a página e
  a lista refletem o estado devolvido.
- **FR-012**: A página do material MUST listar a unidade-base e as conversões habilitadas, com o
  fator para a unidade-base exibido exatamente a partir do texto decimal recebido, no formato
  brasileiro, sem ponto flutuante nem arredondamento.
- **FR-013**: Membros com `materials.manage` MUST poder habilitar uma unidade da mesma dimensão da
  unidade-base ainda não habilitada; o envio MUST conter somente o código da unidade e o painel
  MUST NOT pedir nem enviar fator.
- **FR-014**: Membros com `materials.manage` MUST poder remover, com confirmação, uma conversão que
  não seja a unidade-base; a unidade-base MUST NOT ter ação de remover.
- **FR-015**: Conflito ao remover conversão MUST ser exibido como conversão em uso (movimentos
  registrados ou ficha técnica) ou unidade-base, que não pode ser removida, mantendo a conversão
  na lista; conflito ao habilitar MUST informar que a unidade já está habilitada, e validação ao
  habilitar MUST informar que a unidade não é compatível com a unidade-base; nos dois casos o
  painel recarrega as conversões.
- **FR-016**: Validação, acesso negado, não encontrado, indisponibilidade, rede e resposta
  inesperada (inclusive status não documentado) MUST ter mensagens próprias em português por
  situação, sem exibir o texto do servidor nem dados de outra loja; formulários MUST manter os
  dados.
- **FR-017**: Toda escrita MUST ocorrer uma única vez por confirmação, sem repetição automática;
  durante o envio, o formulário ou a confirmação fica bloqueado e indica ocupado. Resultados
  incertos MUST ser informados como tal.
- **FR-018**: Formulários com dados alterados MUST participar da proteção de alterações não salvas
  existente (fechar, navegar, trocar de loja).
- **FR-019**: Ao trocar de loja ou encerrar a sessão, o painel MUST descartar categorias,
  materiais, unidades, conversões e respostas pendentes da loja anterior; respostas atrasadas MUST
  NOT alterar a tela; a página de um material MUST voltar à lista de materiais após a troca.
- **FR-020**: Respostas "não autenticado" MUST seguir o fluxo de renovação de sessão existente:
  consultas podem ser repetidas uma vez após a renovação; escritas MUST NOT ser repetidas
  automaticamente; recusa da renovação volta ao login.
- **FR-021**: Respostas do servidor fora do formato do contrato MUST ser tratadas como falha da
  consulta, sem exibição parcial.
- **FR-022**: Matéria-prima MUST permanecer um domínio separado de catálogo e de estoque de
  produtos no estado e na interface; a etapa MUST NOT exibir saldo, movimentos, custo nem ficha
  técnica de materiais.
- **FR-023**: Listas, página do material, conversões e diálogos MUST funcionar em tela de 320 px
  sem rolagem horizontal e ser acessíveis por teclado e leitor de tela (rótulos, estado ocupado,
  erros associados aos campos, avisos de sucesso numa região de status).
- **FR-024**: A geração de tipos MUST incluir o contrato de matérias-primas, e o arquivo gerado
  MUST ser versionado e verificado na CI e nas instruções do frontend junto com os demais.
- **FR-025**: O plano do Admin MUST registrar as evidências da etapa 8 ao final, sem marcá-la como
  concluída antes do aceite do lojista, e registrar que o aceite da etapa 8 se cumpre pela exibição
  exata dos fatores e pelo analisador de quantidades (FR-026), com o envio de quantidades nas
  etapas 9 e 11.
- **FR-026**: O domínio de materiais MUST oferecer um analisador de quantidade de material que
  aceita o formato brasileiro (vírgula decimal, ponto de milhar) com até seis casas decimais e
  produz o texto decimal exato no padrão do contrato (`^-?(?:0|[1-9][0-9]*)(?:\.[0-9]{1,6})?$`),
  sem ponto flutuante nem arredondamento, recusando com motivo próprio entradas vazias, com letras,
  com mais de seis casas ou ambíguas; nesta etapa ele é coberto por testes e não é usado em tela.

### Key Entities *(include if feature involves data)*

- **Unidade de medida**: item do catálogo fixo (`unit`, `g`, `kg`, `cm`, `m`, `ml`, `l`), com nome,
  dimensão (contagem, massa, comprimento, volume) e fator para a unidade de referência; somente
  leitura.
- **Categoria de material**: nome único por loja (sem distinção de caixa); agrupa materiais; não
  pode ser excluída enquanto houver material nela.
- **Material**: insumo da loja com nome, categoria, unidade-base imutável e estado (ativo ou
  inativo).
- **Conversão**: unidade permitida para um material, da mesma dimensão da unidade-base, com fator
  canônico para a unidade-base (texto decimal exato vindo do servidor); a unidade-base é sempre
  permitida e não pode ser removida; conversão em uso não pode ser removida.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um lojista cadastra uma categoria, um material com unidade-base e uma conversão em
  menos de 2 minutos, na sessão de validação com o backend local.
- **SC-002**: Em 100% dos envios testados, a habilitação de conversão envia apenas o código da
  unidade, e nenhuma escrita da etapa envia fator, quantidade ou unidade-base em edição.
- **SC-003**: Em 100% dos fatores testados (inteiros, frações como "0.01" e "0.001", valores com
  seis casas), o fator exibido corresponde exatamente ao texto recebido, no formato brasileiro.
- **SC-004**: 100% das recusas (nome repetido, categoria em uso, conversão em uso, unidade-base,
  dimensão incompatível, categoria indisponível) e falhas levam a mensagem compreensível e
  preservam os dados; nenhuma escrita é repetida automaticamente.
- **SC-005**: 100% das entradas inválidas (nome vazio ou longo demais, categoria ou unidade-base
  não escolhida) são bloqueadas antes do envio, com mensagem junto ao campo.
- **SC-006**: Em nenhum cenário de troca de loja (inclusive com consulta lenta pendente) um dado
  de materiais da loja anterior aparece na nova loja.
- **SC-007**: Perfis somente leitura não encontram ações de escrita de materiais; perfis sem
  `materials.read` não veem a área nem disparam consultas de materiais.
- **SC-008**: O roteiro de validação contra o backend local passa por completo e os gates da CI
  (lint, formatação, testes, geração de tipos sem diferenças e build) passam.
- **SC-009**: Em 100% dos casos testados do analisador de quantidade ("1,5", "0,000001",
  "1.234,567891", "-2,25" quando o sinal é permitido), o texto produzido é exato e segue o padrão
  do contrato; entradas com sete casas, letras ou vazias são recusadas.

## Assumptions

- **Contrato estável**: o contrato de matérias-primas v1.2.0 em `docs/` está em dia com o backend
  (etapa 5.1); a etapa só passa a gerar seus tipos, sem alterar o contrato.
- **Navegação**: conforme o clarify, área única "Materiais" com `/materiais`,
  `/materiais/[materialId]` e `/materiais/categorias`.
- **Aceite**: conforme o clarify, o painel não envia fatores (o contrato não os aceita do cliente)
  nem quantidades nesta etapa; o aceite se cumpre pela exibição exata dos fatores e pelo
  analisador de quantidades testado (FR-026).
- **Sem estoque**: saldo, movimentos, disponibilidade e custo de materiais são da etapa 9 e da 12.
- **Fuso e datas**: a etapa não exibe datas.
- **Papéis**: conforme o ADR-003 e o ADR-007, `owner`, `administrator` e `materials_manager` têm
  `materials.manage`; `inventory_manager`, `auditor`, `procurement_manager` e `production_manager`
  têm só `materials.read`; o painel decide pelas permissões da sessão, não pelo papel.
- **Validação local**: o roteiro usa o backend local e as contas A e B da etapa 3, como nas etapas
  anteriores.
