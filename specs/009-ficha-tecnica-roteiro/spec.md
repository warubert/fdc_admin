# Feature Specification: Ficha técnica e roteiro por variante, com versões

**Feature Branch**: `feat/ficha-tecnica-roteiro`

**Created**: 2026-12-20

**Status**: Draft

**Input**: User description: "Etapa 11 do plano do Admin (docs/frontend_admin_plano.md, linha
'11. Ficha técnica e roteiro'): na variante, versões da ficha, rascunho vazio, revisão ou cópia de
outra variante; itens (material, quantidade, unidade e perda planejada) e operações (sequência,
centro de trabalho, máquina, preparação e tempo por unidade); aprovação e obsolescência. Aceite do
plano: versão aprovada não é editável; a vigente é destacada; material ou recurso inativo é
recusado com a mensagem da API. Variante sem ficha continua vendável."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (Etapa 11, "Regras
importantes", "Pontos a resolver na preparação" item 4, "Gate de entrega" jornada 2),
[contrato de engenharia do produto](../../docs/openapi-admin-engineering.yaml) v1.0.0
(`GET`/`POST /admin/engineering/variants/{variant_id}/specification-versions`,
`GET .../specification-versions/current`, `GET`/`PUT`/`DELETE
/admin/engineering/specification-versions/{version_id}`, `POST .../{version_id}/approve`,
`POST .../{version_id}/obsolete`; esquemas `SpecificationVersionSummary`,
`SpecificationVersion`, `Item`, `Operation`, `CreateVersionRequest`, `ReplaceContentRequest`,
`RevisionRequest`, `CurrentVersion`),
[ADR-021](../../docs/decisions/ADR-021-engenharia-do-produto.md) (versões, estados, imutabilidade,
itens, roteiro, limites, referências inativas, variante arquivada, concorrência, idempotência,
permissões),
[ADR-003](../../docs/decisions/ADR-003-autorizacao-equipe-auditoria.md) (papéis; Ciclo 23 deu ao
`production_manager` `catalog.products.read`, `materials.read` e `inventory.stock.read`),
[ADR-007](../../docs/decisions/ADR-007-materias-primas-e-unidades.md) (unidades, conversões e seis
casas), [ADR-019](../../docs/decisions/ADR-019-recursos-produtivos.md) (centros e máquinas),
[ADR-004](../../docs/decisions/ADR-004-politicas-catalogo.md) (variante arquivada),
[ADR-013](../../docs/decisions/ADR-013-estado-frontend-redux.md),
[ADR-024](../../docs/decisions/ADR-024-estilos-frontend-tailwind.md),
[constituição](../../.specify/memory/constitution.md) (v1.3.0, Princípios I a VIII),
[spec de estoque por variante](../005-estoque-variantes/spec.md) (página própria da variante a
partir do produto), [spec de matérias-primas](../006-materias-primas/spec.md) (materiais,
unidades e conversões), [spec de estoque de materiais](../007-estoque-materiais/spec.md) (chave
de idempotência por intenção, decimais de seis casas, resultado incerto) e
[spec de recursos produtivos](../008-recursos-produtivos/spec.md) (centros, máquinas, índice de
opções com teto).

## Clarifications

### Session 2026-12-20

- Q: Em que branch a etapa é desenvolvida? → A: `feat/ficha-tecnica-roteiro`, criada a partir da
  `main` (`c86c720`, igual à `origin/main`); sem commit nem push sem pedido do usuário.
- Q: Como o membro edita o rascunho (itens e operações), se o contrato só aceita substituir o
  conteúdo inteiro? → A: Por diálogos que salvam na hora: adicionar, editar ou remover um item ou
  uma operação, ou editar a observação, abre um diálogo (remoção com confirmação) e, ao confirmar,
  o painel envia o conteúdo inteiro atualizado com o número de edição lido. Não há alterações
  pendentes na tela; aprovar usa sempre o conteúdo salvo.
- Q: Como organizar a lista de versões e o conteúdo de uma versão? → A: Rota própria por versão:
  `/produtos/{produtoId}/variantes/{varianteId}/ficha-tecnica` mostra a vigente em destaque e a
  lista de versões; cada versão abre em `.../ficha-tecnica/{versaoId}` com itens, operações e
  ações.
- Q: Quais versões da variante de origem podem ser copiadas em "Copiar de outra variante"? → A:
  Qualquer versão (rascunho, aprovada ou obsoleta): o membro escolhe produto → variante → versão,
  vendo número e estado de cada uma, com a vigente destacada no topo.
- Q: O que a tabela de variantes da página do produto mostra sobre a ficha técnica? → A: Só o link
  "Ficha técnica", sem consulta extra por variante; a vigente é vista na página da ficha.

- Q (20/12/2026, após o roteiro manual): A recusa por referência inativa deve exibir a mensagem
  da API (em inglês)? → A: Não; o painel exibe texto próprio em português:
  "A ficha usa um material, centro de trabalho ou máquina inativo. Troque a referência ou reative o cadastro e tente de novo."

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Consultar as versões da ficha técnica de uma variante (Priority: P1)

Na página do produto, um membro com leitura de engenharia abre a ficha técnica de uma variante e
vê a lista de versões (número, estado, origem, observação, datas de criação, aprovação e
obsolescência), com a versão vigente destacada. Ao abrir uma versão, vê seus itens (material,
tipo, quantidade e unidade, quantidade na unidade-base, perda planejada e necessidade bruta) e
suas operações (sequência, nome, centro de trabalho, máquina, preparação e tempo por unidade).

**Why this priority**: é a base de todas as demais histórias e o requisito "a vigente é
destacada" do aceite; um auditor já obtém valor só com a consulta.

**Independent Test**: com uma variante que tenha uma versão aprovada, uma obsoleta e um rascunho,
abrir a ficha técnica e conferir a lista, o destaque da vigente e o conteúdo de cada versão; com
uma variante sem ficha, conferir a mensagem de ausência.

**Acceptance Scenarios**:

1. **Given** um membro com `catalog.products.read` e `engineering.read`, **When** abre a página do
   produto, **Then** cada variante tem o link "Ficha técnica" que leva à página da ficha técnica
   daquela variante; sem `engineering.read`, o link não aparece.
2. **Given** a página da ficha técnica, **When** carregada, **Then** mostra o produto, o SKU, as
   opções e o estado da variante, a versão vigente destacada (por exemplo "Versão 3 — vigente") e
   a lista de versões em ordem de número, paginada em páginas de 25; cada versão da lista leva à
   página da versão (`.../ficha-tecnica/{versaoId}`).
3. **Given** uma variante sem versão aprovada, **When** a página é carregada, **Then** a área da
   vigente informa "Esta variante não tem ficha técnica vigente. Ela continua podendo ser vendida."
   e nenhuma outra tela do painel passa a exigir ficha.
4. **Given** a página de uma versão, **When** exibida, **Then** os itens aparecem na ordem informada e
   as operações em ordem crescente de sequência, com o nome do material e o código e o nome do
   centro e da máquina (e a indicação "(inativo)" quando a referência estiver inativa), quantidades e tempos
   como texto decimal exato, sem arredondar.
5. **Given** uma lista de versões sem nenhuma versão, **When** exibida, **Then** mostra "Nenhuma
   versão cadastrada." e, para quem pode gerir, a ação de criar a primeira versão.

---

### User Story 2 - Criar e editar um rascunho (Priority: P1)

Um membro com `engineering.manage` cria um rascunho vazio para a variante e o preenche com itens
(material, tipo, quantidade, unidade e perda planejada) e operações (sequência, nome, centro de
trabalho, máquina opcional, preparação e tempo por unidade) por diálogos que salvam na hora: cada
confirmação envia o conteúdo inteiro atualizado. Também pode excluir o rascunho.

**Why this priority**: sem montar o conteúdo não há o que aprovar; é o caminho da jornada de
fabricação do gate de entrega.

**Independent Test**: criar um rascunho vazio, adicionar dois itens e duas operações, salvar,
recarregar e conferir o conteúdo; provocar cada recusa do servidor e conferir a mensagem e a
preservação dos dados digitados.

**Acceptance Scenarios**:

1. **Given** uma variante não arquivada sem rascunho aberto, **When** o membro escolhe "Novo
   rascunho vazio" (com observação opcional), **Then** o painel envia uma única criação com chave
   de idempotência, a nova versão aparece como "Rascunho" com o próximo número e o painel abre a
   página dela.
2. **Given** um rascunho aberto, **When** o membro escolhe "Adicionar item", **Then** um diálogo
   permite escolher um material
   ativo da loja, o tipo ("Material direto" ou "Embalagem de fabricação"), a quantidade por uma
   unidade da variante, a unidade entre a unidade-base do material e suas conversões habilitadas e
   a perda planejada em percentual (padrão 0).
3. **Given** um rascunho aberto, **When** o membro escolhe "Adicionar operação", **Then** um diálogo
   permite informar a
   sequência (1 a 9.999), o nome, um centro de trabalho ativo, opcionalmente uma máquina ativa
   daquele centro, o tempo de preparação por lote e o tempo por unidade em minutos.
4. **Given** um diálogo de item, operação ou observação com dados válidos (inclusão, edição ou
   remoção confirmada), **When** o membro confirma, **Then** o painel envia observação, itens e
   operações inteiros, com a mudança aplicada e o número de edição lido, fecha o diálogo e passa a
   exibir o conteúdo devolvido pelo servidor (incluindo quantidade na unidade-base e necessidade
   bruta).
5. **Given** um valor inválido no formulário (quantidade zero, negativa, com mais de seis casas ou
   não numérica; perda fora de 0 a menos de 100 ou com mais de quatro casas; sequência fora de 1 a
   9.999 ou repetida; nome vazio ou com mais de 100 caracteres; tempos negativos ou ambos zero;
   material repetido; mais de 200 itens ou 100 operações), **When** o membro tenta salvar, **Then**
   o painel aponta o campo no diálogo, não envia nada e mantém o que foi digitado.
6. **Given** uma recusa do servidor ao salvar (material, centro ou máquina inativo; unidade não
   permitida; máquina de outro centro; precisão da conversão; número de edição desatualizado),
   **When** ela chega, **Then** o painel exibe a mensagem correspondente , mantém o diálogo aberto com o que foi digitado e o conteúdo salvo
   inalterado e, no caso de edição desatualizada, oferece recarregar o rascunho.
7. **Given** um rascunho, **When** o membro confirma "Excluir rascunho", **Then** o rascunho some
   da lista; o número dele não é reaproveitado.
8. **Given** um diálogo com dados digitados, **When** o membro o fecha sem confirmar, **Then** o
   painel pede confirmação antes de descartar o que foi digitado (como nos demais diálogos do
   painel).

---

### User Story 3 - Aprovar o rascunho e tornar uma versão obsoleta (Priority: P1)

Um membro com `engineering.manage` aprova o rascunho, que passa a ser a versão vigente (a vigente
anterior fica obsoleta), e pode tornar obsoleta a vigente, deixando a variante sem ficha.

**Why this priority**: aprovação é o aceite central da etapa ("versão aprovada não é editável";
"material ou recurso inativo é recusado", com mensagem própria em português) e pré-requisito do custo e da
produção.

**Independent Test**: aprovar um rascunho completo e conferir que ele vira a vigente, que a
anterior vira obsoleta e que nenhuma ação de edição aparece nas aprovadas e obsoletas; aprovar com
material inativo e conferir a mensagem em português; tornar obsoleta a vigente.

**Acceptance Scenarios**:

1. **Given** um rascunho, **When** o membro confirma "Aprovar",
   **Then** o painel envia o número de edição atual, a versão passa a "Aprovada — vigente", a
   vigente anterior aparece como "Obsoleta" e a lista é atualizada.
2. **Given** um rascunho, **When** o membro aprova, **Then** aprova exatamente o conteúdo salvo
   exibido (não há alterações pendentes na tela, porque cada diálogo salva na hora).
3. **Given** uma recusa na aprovação (sem itens ou sem operações, variante arquivada, material,
   centro ou máquina inativo, unidade não mais permitida, máquina fora do centro, edição
   desatualizada), **When** ela chega, **Then** o painel exibe a mensagem correspondente e o rascunho continua editável.
4. **Given** uma versão aprovada ou obsoleta, **When** exibida, **Then** não há nenhuma ação de
   edição, exclusão ou aprovação, e o painel informa que versões aprovadas e obsoletas não mudam;
   alterações exigem uma revisão.
5. **Given** a versão vigente, **When** o membro confirma "Tornar obsoleta", **Then** ela passa a
   "Obsoleta", a variante fica sem vigente e a mensagem de variante sem ficha (vendável) aparece.

---

### User Story 4 - Criar revisão ou copiar a versão de outra variante (Priority: P2)

Um membro com `engineering.manage` cria um rascunho a partir de uma versão existente da mesma
variante (revisão) ou de uma versão de outra variante da loja, de qualquer produto (cópia), para
não recomeçar do zero.

**Why this priority**: acelera o cadastro de variantes parecidas e é o caminho para alterar uma
versão aprovada, mas o fluxo principal funciona com rascunho vazio.

**Independent Test**: criar uma revisão da vigente e conferir que itens e operações vieram
copiados; copiar a versão de uma variante de outro produto e conferir a origem "Cópia"; conferir
que referências inativas copiadas são indicadas e só barram a aprovação.

**Acceptance Scenarios**:

1. **Given** uma versão qualquer da variante, **When** o membro escolhe "Criar revisão" nela,
   **Then** o painel cria um rascunho com origem "Revisão" e os mesmos itens e operações.
2. **Given** a ação "Copiar de outra variante", **When** o membro escolhe um produto, uma variante
   desse produto e qualquer versão dela (rascunho, aprovada ou obsoleta, com número e estado à
   vista e a vigente destacada no topo), **Then** o painel cria um rascunho com origem "Cópia" e o
   conteúdo da versão escolhida.
3. **Given** um rascunho criado por revisão ou cópia com material, centro ou máquina inativos,
   **When** exibido, **Then** as referências inativas aparecem indicadas e o membro pode trocá-las
   antes de aprovar.
4. **Given** uma variante arquivada ou com rascunho aberto, **When** o membro tenta criar versão,
   **Then** as ações de criação não são oferecidas com a explicação ("Variante arquivada não recebe
   nova versão." / "Já existe um rascunho aberto."), e a recusa do servidor, se ocorrer, é exibida.

---

### User Story 5 - Perfis, sessão, troca de loja, contrato e documentação (Priority: P2)

O painel respeita as permissões da sessão, descarta dados ao trocar de loja ou encerrar a sessão,
gera os tipos do contrato de engenharia e registra as evidências da etapa no plano.

**Why this priority**: isolamento de tenant e permissões são estruturais (Princípios I, III), e os
tipos gerados são exigidos pelo Princípio II, mas não entregam funcionalidade nova ao lojista.

**Independent Test**: entrar como auditor (somente leitura), como `catalog_manager` (sem
engenharia) e como `production_manager`; trocar de loja com consultas pendentes; rodar a geração
de tipos e os gates.

**Acceptance Scenarios**:

1. **Given** um membro com `engineering.read` sem `engineering.manage` (auditor), **When** abre a
   ficha técnica, **Then** consulta tudo e não vê nenhuma ação de criação, edição, aprovação,
   obsolescência ou exclusão.
2. **Given** um membro sem `engineering.read` (por exemplo `catalog_manager`), **When** acessa o
   endereço da ficha técnica diretamente, **Then** vê a mensagem de permissão e nenhuma consulta de
   engenharia é feita.
3. **Given** um `production_manager`, **When** abre o produto, **Then** chega à ficha técnica,
   escolhe materiais, centros e máquinas e gere as versões (o Ciclo 23 resolveu o item 4 de
   "Pontos a resolver" do plano).
4. **Given** consultas de engenharia pendentes, **When** o membro troca de loja, **Then** o painel
   descarta essas respostas e os dados da loja anterior e volta à lista de produtos; ao sair da
   sessão, os dados de engenharia são descartados.
5. **Given** a geração de tipos, **When** executada, **Then** gera também os tipos do contrato de
   engenharia, e as verificações da CI e das instruções do frontend incluem esse arquivo.
6. **Given** o plano do Admin, **When** a etapa for implementada, **Then** a seção "Evidências da
   etapa 11" registra o que foi entregue e as verificações, o item 4 de "Pontos a resolver" é
   marcado como resolvido pelo Ciclo 23, e a etapa não é marcada como concluída antes do aceite do
   lojista.

---

### Edge Cases

- Variante inexistente, de outra loja ou que não pertence ao produto do endereço: "Esta variante
  não está disponível.", sem revelar a existência de dados de outra loja; identificador fora do
  formato UUID não gera consulta. Versão inexistente, de outra loja ou de outra variante no
  endereço: "Esta versão não está disponível.".
- O contrato não devolve o total de versões: a existência de mais páginas é inferida por uma página
  cheia; o deslocamento máximo é 10.000.
- Índices de opções (materiais, centros de trabalho, máquinas) são carregados em páginas de 100 até
  a última, com teto de 1.000; acima do teto o painel avisa que nem todas as opções foram
  carregadas. Referências da versão ausentes do índice (por exemplo além do teto) são exibidas pelo
  identificador abreviado com "(não carregado)", sem bloquear a consulta.
- A lista de unidades de um item é a unidade-base do material mais suas conversões habilitadas; se
  a conversão for removida ou o material mudar depois, o servidor recusa e o painel exibe a recusa.
- Trocar o material de um item limpa a unidade quando ela não é permitida para o novo material.
- Trocar o centro de trabalho de uma operação limpa a máquina quando ela não pertence ao novo
  centro.
- Quantidades, perdas e tempos são texto decimal exato; exibir "1.500000" como "1,5" só remove
  zeros à direita, nunca arredonda. Valores com vírgula decimal digitados pelo membro são aceitos
  e enviados com ponto.
- A necessidade bruta é sempre a devolvida pelo servidor; o painel não a calcula para envio.
- Criar versão usa chave de idempotência por intenção: nova tentativa da mesma intenção reutiliza a
  mesma chave e o mesmo corpo; resultado incerto (rede, `5xx`, resposta perdida) é informado com
  "Tentar de novo", sem repetição automática nem após `401`. `idempotency_key_reused` é exibido e
  a chave é descartada.
- Salvar e aprovar não têm chave de idempotência, mas o número de edição torna a repetição segura:
  uma repetição já aplicada recebe edição desatualizada, e o painel orienta recarregar. Não há
  repetição automática.
- Aprovar uma versão já aprovada ou tornar obsoleta uma já obsoleta (outra aba) é aceito pelo
  servidor sem mudança; o painel recarrega a lista.
- O rascunho aberto é detectado pela página de versões carregada (o rascunho tem sempre o maior
  número, então fica na última página); se ele não estiver na página carregada, a ação de criar
  aparece e o servidor recusa com `draft_already_exists`, que o painel exibe.
- Duas abas criando rascunho: a segunda recebe "Já existe um rascunho aberto." e o painel recarrega
  a lista.
- Variante arquivada: suas versões continuam consultáveis, o rascunho existente pode ser editado
  ou excluído e a vigente pode ser tornada obsoleta; não há criação nem aprovação.
- Resposta fora do formato (estado desconhecido, decimal inválido, versão de outra variante):
  tratada como falha da consulta, nunca exibida parcialmente.
- Duplo clique ou Enter repetido em salvar, criar, aprovar, obsoletar ou excluir envia uma única
  vez; enquanto envia, o controle fica bloqueado e indica ocupado.
- Autores (`created_by`, `approved_by`, `obsoleted_by`) são identificadores de usuário sem leitura
  de equipe no escopo: o painel não os exibe.
- Instantes (`created_at`, `approved_at`, `obsoleted_at`) são exibidos no fuso da loja
  (America/Sao_Paulo), como nas etapas anteriores.
- Tela de 320 px: página da ficha, lista de versões, itens, operações e diálogos cabem sem rolagem
  horizontal.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: O painel MUST oferecer a ficha técnica somente a membros com `catalog.products.read`
  e `engineering.read` na loja ativa, por um link "Ficha técnica" em cada variante da página do
  produto (sem consulta extra por variante), levando a
  `/produtos/{produtoId}/variantes/{varianteId}/ficha-tecnica`; cada versão tem página própria em
  `.../ficha-tecnica/{versaoId}`. Sem as permissões, o link não aparece, os endereços diretos
  mostram a mensagem de permissão e nenhuma consulta de engenharia é feita.
- **FR-002**: A página da ficha técnica MUST identificar a variante (produto, SKU, opções e estado)
  e destacar a versão vigente (consultada pela rota de versão vigente) ou informar sua ausência com
  a mensagem de variante vendável sem ficha.
- **FR-003**: O painel MUST listar as versões da variante em ordem de número, em páginas de 25, com
  número, estado ("Rascunho", "Aprovada", "Obsoleta"), origem ("Vazia", "Revisão", "Cópia"),
  observação e instantes de criação, aprovação e obsolescência, indicar a vigente e levar cada
  versão à sua página.
- **FR-004**: A página da versão MUST exibir seu conteúdo: itens na ordem de posição com
  material (nome), tipo, quantidade e unidade, quantidade na unidade-base, perda planejada
  e necessidade bruta; operações em ordem de sequência com nome, centro de trabalho (código e nome),
  máquina (código e nome, ou "—"), preparação e tempo por unidade em minutos. Referências inativas
  MUST ser indicadas.
- **FR-005**: Membros com `engineering.manage` MUST poder criar um rascunho vazio, uma revisão de
  qualquer versão da mesma variante ou uma cópia de qualquer versão de outra variante da loja
  (escolhendo produto, variante e qualquer versão dela, com a vigente destacada no topo), com
  observação opcional de até 1.000 caracteres. Cada
  intenção de criação MUST usar uma `Idempotency-Key` (UUID) gerada uma vez e reutilizada só com o
  mesmo corpo numa nova tentativa.
- **FR-006**: As ações de criação MUST NOT ser oferecidas quando a variante estiver arquivada ou
  quando a lista de versões carregada mostrar um rascunho aberto, com a explicação
  correspondente; quando o rascunho não estiver na página carregada, a recusa do servidor
  (`draft_already_exists`) prevalece, é exibida e recarrega a lista.
- **FR-007**: Membros com `engineering.manage` MUST poder incluir, editar e remover itens e
  operações e editar a observação do rascunho por diálogos que salvam na hora: cada confirmação
  envia o conteúdo inteiro (o salvo mais a mudança) com o número de edição lido. Recusa ou falha
  MUST manter o diálogo aberto com o que foi digitado e o conteúdo salvo inalterado. O painel MUST
  NOT enviar edição parcial nem a necessidade bruta, e não mantém alterações pendentes fora do
  diálogo.
- **FR-008**: O formulário de item MUST oferecer somente materiais ativos da loja (mantendo o
  material atual do item, mesmo inativo, indicado), os tipos "Material direto" e "Embalagem de
  fabricação", e como unidades a unidade-base do material e suas conversões habilitadas.
- **FR-009**: O formulário de operação MUST oferecer somente centros de trabalho ativos e, para a
  máquina, opção "Sem máquina" e as máquinas ativas do centro escolhido (mantendo as referências
  atuais, mesmo inativas, indicadas).
- **FR-010**: O painel MUST validar antes de enviar: quantidade > 0 com até 6 casas; perda de 0
  (inclusive) a 100 (exclusive) com até 4 casas; sequência inteira de 1 a 9.999, única na versão;
  nome de 1 a 100 caracteres sem espaços nas pontas nem caracteres de controle; tempos ≥ 0 com até
  6 casas e ao menos um > 0; material não repetido; até 200 itens e 100 operações; observação até
  1.000 caracteres. Valores decimais MUST trafegar como texto exato, sem ponto flutuante.
- **FR-011**: Recusas do servidor MUST ser exibidas com mensagem própria e sem perda do conteúdo
  digitado: `422` `duplicate_material`, `duplicate_sequence`, `quantity_precision`,
  `too_many_entries`; `409` `draft_already_exists`, `invalid_transition`, `stale_revision`,
  `inactive_reference`, `archived_variant`, `unit_not_allowed`,
  `machine_work_center_mismatch`, `incomplete_specification`, `idempotency_key_reused`; além de
  `401` (volta ao login), `403` (permissão), `404` (indisponível sem revelar existência) e `503`;
  status não documentado no contrato (inclusive `429`) é tratado como falha inesperada, como nas
  etapas anteriores.
- **FR-012**: Membros com `engineering.manage` MUST poder aprovar o rascunho, com confirmação e o
  número de edição do conteúdo salvo exibido. Após aprovar, a página da versão, a lista e a vigente
  MUST ser atualizadas.
- **FR-013**: Membros com `engineering.manage` MUST poder tornar obsoleta a versão vigente e excluir
  o rascunho, ambos com confirmação.
- **FR-014**: Versões aprovadas e obsoletas MUST ser exibidas somente para leitura, sem ações de
  edição, exclusão ou aprovação, com a nota de que alterações exigem uma revisão.
- **FR-015**: Fechar um diálogo de item, operação ou observação com dados digitados sem confirmar
  MUST pedir confirmação de descarte, como nos demais diálogos do painel.
- **FR-016**: Nenhum envio MUST ser repetido automaticamente; resultado incerto MUST ser informado
  e oferecer nova tentativa manual (com a mesma chave na criação). Controles de envio MUST ficar
  bloqueados enquanto enviam.
- **FR-017**: Ao trocar de loja, o painel MUST descartar as respostas pendentes e os dados de
  engenharia da loja anterior e voltar à lista de produtos; ao encerrar a sessão, MUST descartar
  os dados de engenharia.
- **FR-018**: Os índices de materiais, centros de trabalho e máquinas usados para exibir e escolher
  referências MUST ser carregados em páginas de 100 até a última, com teto de 1.000 e aviso quando
  o teto for atingido. As conversões são consultadas por material escolhido.
- **FR-019**: Respostas fora do formato do contrato MUST ser tratadas como falha da consulta.
- **FR-020**: Nenhum fluxo existente (cadastro, preço, estoque, ativação de variante) MUST passar a
  exigir ficha técnica.
- **FR-021**: A geração de tipos MUST incluir o contrato de engenharia, e as verificações da CI e
  das instruções do frontend MUST conferir o arquivo gerado.
- **FR-022**: O plano do Admin MUST receber a seção "Evidências da etapa 11" e marcar o item 4 de
  "Pontos a resolver" como resolvido pelo Ciclo 23 do backend, sem marcar a etapa como concluída
  antes do aceite.
- **FR-023**: Toda tela da etapa MUST tratar carregamento, erro, lista vazia e ausência de permissão
  e caber em 320 px sem rolagem horizontal.

### Key Entities

- **Versão da especificação**: pertence a uma variante; número sequencial, estado (rascunho,
  aprovada, obsoleta), número de edição, origem (vazia, revisão, cópia) e versão de origem,
  observação, instantes de criação, aprovação e obsolescência. Contém juntos os itens e as
  operações.
- **Item da ficha**: posição, material, tipo (material direto ou embalagem de fabricação),
  quantidade por uma unidade da variante e unidade, unidade-base e quantidade-base, perda planejada
  (%) e necessidade bruta (derivada pelo servidor).
- **Operação do roteiro**: sequência, nome, centro de trabalho, máquina opcional, preparação por
  lote e tempo por unidade, em minutos.
- **Versão vigente**: a versão aprovada da variante, ou ausência explícita.
- Referências de outros domínios (somente leitura): variante e produto (catálogo), material e
  conversões (materiais), centro de trabalho e máquina (recursos).

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Um lojista monta uma ficha com 3 itens e 2 operações e a aprova em menos de 5
  minutos, sem sair da página da versão.
- **SC-002**: Em 100% das versões aprovadas e obsoletas exibidas não há controle de edição,
  exclusão ou aprovação.
- **SC-003**: Em 100% das recusas por referência inativa, o membro vê a mensagem devolvida pela API
  e o conteúdo digitado permanece.
- **SC-004**: Nenhum valor decimal enviado difere do digitado (exceto troca de vírgula por ponto);
  nenhuma quantidade, perda ou tempo exibido é arredondado.
- **SC-005**: Cada intenção de criação gera exatamente uma versão, mesmo com duplo clique ou nova
  tentativa após resultado incerto.
- **SC-006**: Após trocar de loja, nenhum dado de ficha técnica da loja anterior aparece.
- **SC-007**: Uma variante sem ficha continua podendo ser precificada, estocada e ativada como
  antes.
- **SC-008**: Testes, lint, formatação, geração de tipos e build passam.

## Assumptions

- O backend da `main` (`e6e40c3`, Ciclos 18 e 23) oferece o contrato de engenharia v1.0.0 idêntico
  ao versionado neste repositório; o item 4 de "Pontos a resolver" do plano foi resolvido pelo
  Ciclo 23 (`production_manager` com `catalog.products.read`, `materials.read` e
  `inventory.stock.read`).
- O ponto de entrada é a página do produto (como o estoque da variante), com só o link "Ficha
  técnica" por variante (clarify); não há item próprio na navegação nem lista global de fichas.
- A escolha de material, centro e máquina usa os índices de opções já existentes dos domínios de
  materiais e recursos quando servirem; exibir nomes exige `materials.read` e `resources.read`,
  que todos os papéis com `engineering.read` têm. Se faltarem, o painel exibe o identificador
  abreviado em vez do nome.
- Custos, taxas e valores não aparecem na ficha (o contrato não os devolve); custo estimado é da
  etapa 12.
- Autores das transições não são exibidos (sem leitura de equipe no escopo do Admin).
- Sem commit nem push sem pedido do usuário; a branch `feat/ficha-tecnica-roteiro` foi criada a
  partir da `main` (`c86c720`) a pedido do usuário.
